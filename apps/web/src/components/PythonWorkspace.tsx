import { useCallback, useEffect, useRef, useState } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import * as monaco from '../../node_modules/monaco-editor/esm/vs/editor/editor.api.js';
import '../../node_modules/monaco-editor/esm/vs/languages/definitions/python/register.js';
import EditorWorker from '../../node_modules/monaco-editor/esm/vs/editor/editor.worker.js?worker';
import type { editor as MonacoEditor } from 'monaco-editor';
import '@xterm/xterm/css/xterm.css';
import { useAuth } from '../contexts/AuthContext';
import { useLevelSubmission } from '../hooks/useLevelSubmission';
import { loadSolutionFiles, loadStarterFile } from '../lib/content-loader';
import { followCursor, lastOpenFile, rememberFile } from '../lib/editor-place';
import { editorTheme, terminalTheme } from '../lib/editor-theme';
import { gradePythonLevel } from '../lib/grader';
import { createPythonRuntime, savesData, type PythonRunResult, type PythonRuntime } from '../lib/python-runtime';
import { loadWorkspaceFiles, saveWorkspaceFiles, type WorkspaceFiles } from '../lib/virtual-files';
import type { LevelMeta } from '../lib/content-loader';
import { useWorkspaceStage } from './level/stage';
import styles from './PythonWorkspace.module.css';
import ResettableWorkspace from './ResettableWorkspace';

interface PythonWorkspaceProps { level: LevelMeta; hintsUsed: number; onPassed: () => void }
type MonacoGlobal = typeof globalThis & { MonacoEnvironment?: { getWorker: () => Worker } };

(self as MonacoGlobal).MonacoEnvironment = { getWorker: () => new EditorWorker() };

const RUN_MAIN = 'python main.py';
const crlf = (text: string) => text.replace(/\n/g, '\r\n');

/** Editor and output. One Run both runs the program and checks it, so there is nothing to forget. */
function PythonWorkspaceInner({ level, hintsUsed, onPassed }: PythonWorkspaceProps) {
  const { user } = useAuth();
  const { submit, status, results, passStats, clearResults, setStatus } = useLevelSubmission({ levelId: level.id, hintsUsed, onPassed });
  const editorHost = useRef<HTMLDivElement>(null);
  const terminalHost = useRef<HTMLDivElement>(null);
  const editorRef = useRef<MonacoEditor.IStandaloneCodeEditor | null>(null);
  const terminalRef = useRef<Terminal | null>(null);
  const runtimeRef = useRef<PythonRuntime | null>(null);
  const [files, setFiles] = useState<WorkspaceFiles>({});
  const [activeFile, setActiveFile] = useState('main.py');
  const [ready, setReady] = useState(false);
  const [running, setRunning] = useState(false);
  const [runtimeStatus, setRuntimeStatus] = useState('');
  const fileKey = `${user?.id ?? 'guest'}:${level.id}`;
  // Always the text on screen: Run can come before React has caught up with the last key.
  const filesRef = useRef(files);

  useEffect(() => {
    if (!ready || !terminalHost.current) return;
    const terminal = new Terminal({ convertEol: true, disableStdin: true, fontFamily: '"JetBrains Mono", "Fira Code", monospace', fontSize: 13, theme: terminalTheme() });
    const fit = new FitAddon();
    terminal.loadAddon(fit);
    terminal.open(terminalHost.current);
    fit.fit();
    terminal.write('What your program prints shows up here.\r\n');
    terminalRef.current = terminal;
    const resize = new ResizeObserver(() => fit.fit());
    resize.observe(terminalHost.current);
    return () => { resize.disconnect(); terminal.dispose(); terminalRef.current = null; };
  }, [ready]);

  useEffect(() => {
    let active = true;
    async function hydrateFiles(): Promise<void> {
      setReady(false);
      const starter: WorkspaceFiles = {};
      for (const file of level.starter_files ?? []) {
        starter[file.path] = file.content ?? await loadStarterFile(level.id, file.path, file.from);
      }
      if (!Object.keys(starter).length) starter['main.py'] = '# Write your Python code here\n';
      const saved = await loadWorkspaceFiles(fileKey, starter);
      if (!active) return;
      const names = Object.keys(saved);
      filesRef.current = saved;
      setFiles(saved);
      setActiveFile(lastOpenFile(fileKey, names) ?? names[0] ?? 'main.py');
      setReady(true);
    }
    void hydrateFiles();
    return () => { active = false; };
  }, [fileKey, level]);

  useEffect(() => {
    if (!ready || !editorHost.current) return;
    const editor = monaco.editor.create(editorHost.current, {
      value: filesRef.current[activeFile] ?? '', language: 'python', theme: editorTheme(), automaticLayout: true,
      minimap: { enabled: false }, fontSize: 14, tabSize: 4, scrollBeyondLastLine: false, padding: { top: 10 },
      ariaLabel: `Python editor: ${activeFile}`,
    });
    editorRef.current = editor;
    followCursor(editor, fileKey, activeFile);
    editor.onDidChangeModelContent(() => {
      filesRef.current = { ...filesRef.current, [activeFile]: editor.getValue() };
      setFiles(filesRef.current);
    });
    return () => { editor.dispose(); editorRef.current = null; };
  }, [ready, activeFile, fileKey]);

  useEffect(() => {
    if (!ready) return;
    const timeout = window.setTimeout(() => { void saveWorkspaceFiles(fileKey, files); }, 500);
    return () => window.clearTimeout(timeout);
  }, [ready, fileKey, files]);

  // Leaving within the half second above must not lose the last edit.
  useEffect(() => {
    if (!ready) return;
    const save = () => { void saveWorkspaceFiles(fileKey, filesRef.current); };
    window.addEventListener('pagehide', save);
    return () => { window.removeEventListener('pagehide', save); save(); };
  }, [ready, fileKey]);

  const startRuntime = useCallback(() => {
    runtimeRef.current = createPythonRuntime((stream, text) => {
      terminalRef.current?.write(stream === 'stdout' ? crlf(text) : `\x1b[38;2;214;84;60m${crlf(text)}\x1b[0m`);
    }, setRuntimeStatus);
    if (!savesData()) runtimeRef.current.warm(level.checks.some((check) => check.kind === 'pytest_passes'));
  }, [level.checks]);
  useEffect(() => {
    startRuntime();
    return () => { runtimeRef.current?.terminate(); runtimeRef.current = null; };
  }, [startRuntime]);

  const runAndCheck = async () => {
    const terminal = terminalRef.current;
    const current = filesRef.current;
    setRunning(true);
    setRuntimeStatus('');
    terminal?.reset();
    // Each command runs once per try, even when several checks look at its output.
    const done = new Map<string, Promise<PythonRunResult>>();
    const run = (command: string) => {
      const known = done.get(command);
      if (known) return known;
      const result = (async () => {
        const runtime = runtimeRef.current;
        if (!runtime) throw new Error('Python is starting. Try again in a moment.');
        terminal?.write(crlf(`$ ${command}\n`));
        return runtime.run(current, command);
      })();
      done.set(command, result);
      return result;
    };
    try {
      // Tests hide what the program prints, so show that first.
      const testsOnly = level.checks.every((check) => check.kind === 'pytest_passes' || check.kind.startsWith('file_'));
      if (testsOnly && current['main.py'] !== undefined) await run(RUN_MAIN);
      const checks = await gradePythonLevel(level, current, run);
      const shown = await done.get(RUN_MAIN);
      if (!testsOnly && shown && !shown.stdout && !shown.stderr) terminal?.write('(It finished without printing anything.)\r\n');
      // The result is known; saving it must not hold it back on a slow connection.
      void submit(checks);
    } catch (error) {
      // Not a wrong answer: nothing was graded.
      clearResults();
      setStatus((error as Error).message);
    } finally {
      setRunning(false);
    }
  };

  /** An endless loop never comes back on its own, so start a new Python. */
  const stop = () => {
    runtimeRef.current?.terminate();
    startRuntime();
    terminalRef.current?.write('\r\nStopped.\r\n');
  };

  const loadSolution = async () => {
    const sources = await loadSolutionFiles(level.id, ['main.py']).catch(() => loadSolutionFiles(level.id, Object.keys(filesRef.current)));
    return Object.entries(sources).map(([path, source]) => `# ${path}\n${source}`).join('\n');
  };

  useWorkspaceStage({
    label: 'Run', run: runAndCheck, stop, busy: running, disabled: !ready, busyText: runtimeStatus || 'Running your code and checking it.',
    results, stats: passStats, status, loadSolution, focus: () => editorRef.current?.focus(),
  });

  if (!ready) return <div className={styles.loading}>Opening your files…</div>;
  const names = Object.keys(files);
  const openFile = (name: string) => { rememberFile(fileKey, name); setActiveFile(name); };

  return (
    <section className={styles.workspace} aria-label="Python workspace">
      {names.length > 1 && (
        <div className={styles.fileTabs} role="group" aria-label="Files">
          {names.map((name) => <button key={name} type="button" aria-pressed={name === activeFile} className={name === activeFile ? styles.activeTab : styles.tab} onClick={() => openFile(name)}>{name}</button>)}
        </div>
      )}
      <div ref={editorHost} className={styles.editor} />
      <div className={styles.output}>
        <strong className={styles.outputTitle}>Output</strong>
        <div ref={terminalHost} className={styles.terminal} aria-label="Program output" />
      </div>
    </section>
  );
}

export default function PythonWorkspace(props: PythonWorkspaceProps) {
  const { user } = useAuth();
  return (
    <ResettableWorkspace clear={() => saveWorkspaceFiles(`${user?.id ?? 'guest'}:${props.level.id}`, {})}>
      <PythonWorkspaceInner {...props} />
    </ResettableWorkspace>
  );
}
