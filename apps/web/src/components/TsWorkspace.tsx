import { useCallback, useEffect, useRef, useState } from 'react';
import * as monaco from '../../node_modules/monaco-editor/esm/vs/editor/editor.api.js';
import EditorWorker from '../../node_modules/monaco-editor/esm/vs/editor/editor.worker.js?worker';
import type { editor as MonacoEditor } from 'monaco-editor';
import { useAuth } from '../contexts/AuthContext';
import { gradeTypeScriptLevel } from '../lib/typescript-grader';
import { createTypeScriptCompiler, type TypeScriptCompiler } from '../lib/typescript-runtime';
import { useLevelSubmission } from '../hooks/useLevelSubmission';
import { followCursor, lastOpenFile, rememberFile } from '../lib/editor-place';
import { editorTheme } from '../lib/editor-theme';
import type { GradedCheck } from '../lib/explain';
import { loadWorkspaceFiles, saveWorkspaceFiles, type WorkspaceFiles } from '../lib/virtual-files';
import type { LevelMeta } from '../lib/content-loader';
import styles from './TsWorkspace.module.css';
import ResettableWorkspace from './ResettableWorkspace';
import { useWorkspaceStage } from './level/stage';

interface TsWorkspaceProps { level: LevelMeta; hintsUsed: number; onPassed: () => void }
type MonacoGlobal = typeof globalThis & { MonacoEnvironment?: { getWorker: () => Worker } };
(self as MonacoGlobal).MonacoEnvironment = { getWorker: () => new EditorWorker() };

interface SandboxResult { id: number; source: string; type: 'result'; stdout: string; stderr: string; passed: number; failed: number; preview: string }
interface PendingRun { resolve: (result: SandboxResult) => void; timeout: number }

const SANDBOX_DOCUMENT = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; object-src 'none'; base-uri 'none'"><style>body{font:15px system-ui,sans-serif;color:#202435;margin:16px}#root{min-height:24px}</style></head><body><div id="root"></div><script>
(() => {
  const tests = [];
  let activeRun = 0;
  const printable = (value) => typeof value === 'string' ? value : JSON.stringify(value);
  const send = (data) => parent.postMessage({ source: 'fde-ts-sandbox', id: activeRun, type: 'result', ...data }, '*');
  function h(type, props, ...children) { return { type, props: props || {}, children: children.flat(Infinity) }; }
  function append(value, parentNode) {
    if (value === null || value === undefined || typeof value === 'boolean') return;
    if (Array.isArray(value)) { value.forEach((child) => append(child, parentNode)); return; }
    if (typeof value === 'string' || typeof value === 'number') { parentNode.append(document.createTextNode(String(value))); return; }
    if (typeof value.type === 'function') { append(value.type({ ...value.props, children: value.children }), parentNode); return; }
    if (value.type === React.Fragment) { append(value.children, parentNode); return; }
    if (typeof value.type !== 'string' || /^(script|iframe|object|embed|link|meta|style)$/.test(value.type)) throw new Error('The preview only renders safe text and basic UI elements.');
    const element = document.createElement(value.type);
    for (const [key, prop] of Object.entries(value.props)) {
      if (key === 'className') element.setAttribute('class', String(prop));
      else if (key === 'title' || key === 'role' || key === 'type' || key === 'value' || key.startsWith('aria-') || key.startsWith('data-')) element.setAttribute(key, String(prop));
    }
    append(value.children, element);
    parentNode.append(element);
  }
  const React = { createElement: h, Fragment: Symbol('Fragment') };
  const ReactDOM = { createRoot: (target) => ({ render: (view) => { target.replaceChildren(); append(view, target); } }) };
  const expect = (actual) => ({
    toBe: (expected) => { if (!Object.is(actual, expected)) throw new Error('Expected ' + printable(actual) + ' to be ' + printable(expected)); },
    toEqual: (expected) => { if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error('Expected ' + printable(actual) + ' to equal ' + printable(expected)); },
    toContain: (expected) => { if (!actual?.includes?.(expected)) throw new Error('Expected ' + printable(actual) + ' to contain ' + printable(expected)); },
    toBeTruthy: () => { if (!actual) throw new Error('Expected a truthy value, got ' + printable(actual)); },
  });
  window.addEventListener('message', async (event) => {
    if (event.source !== parent || event.data?.type !== 'run') return;
    activeRun = event.data.id;
    const logs = [];
    const console = { log: (...values) => logs.push(values.map(printable).join(' ')), info: (...values) => logs.push(values.map(printable).join(' ')) };
    const test = (name, fn) => tests.push({ name, fn });
    try {
      const execute = new Function('console', 'test', 'expect', 'React', 'ReactDOM', 'document', event.data.code);
      const settle = async () => { for (let i = 0; i < 3; i += 1) await new Promise((resolve) => setTimeout(resolve, 0)); };
      await execute(console, test, expect, React, ReactDOM, document);
      await settle();
      let passed = 0;
      let failed = 0;
      for (const item of tests.splice(0)) {
        try { await item.fn(); logs.push('✓ ' + item.name); passed += 1; }
        catch (error) { logs.push('× ' + item.name + ': ' + (error?.message || String(error))); failed += 1; }
      }
      await settle();
      send({ stdout: logs.join('\\n'), stderr: '', passed, failed, preview: document.getElementById('root')?.innerText || '' });
    } catch (error) {
      send({ stdout: logs.join('\\n'), stderr: error?.stack || String(error), passed: 0, failed: 1, preview: '' });
    }
  });
})();
<\/script></body></html>`;

function TsWorkspaceInner({ level, hintsUsed, onPassed }: TsWorkspaceProps) {
  const { user } = useAuth();
  const { submit, status, results, passStats } = useLevelSubmission({ levelId: level.id, hintsUsed, onPassed });
  const editorHost = useRef<HTMLDivElement>(null);
  const editorRef = useRef<MonacoEditor.IStandaloneCodeEditor | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const compilerRef = useRef<TypeScriptCompiler | null>(null);
  const pendingRef = useRef<PendingRun | null>(null);
  const requestId = useRef(0);
  const fileKey = `${user?.id ?? 'guest'}:${level.id}`;
  const [files, setFiles] = useState<WorkspaceFiles>({});
  const [activeFile, setActiveFile] = useState('main.ts');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SandboxResult | null>(null);
  // Always the text on screen: Run can come before React has caught up with the last key.
  const filesRef = useRef(files);

  useEffect(() => {
    let active = true;
    async function hydrate(): Promise<void> {
      setReady(false); setResult(null);
      const starter: WorkspaceFiles = {};
      for (const file of level.starter_files ?? []) starter[file.path] = file.content ?? '';
      if (!Object.keys(starter).length) starter['main.ts'] = '// Write TypeScript here.\n';
      const saved = await loadWorkspaceFiles(fileKey, starter);
      if (!active) return;
      const names = Object.keys(saved);
      filesRef.current = saved; setFiles(saved); setActiveFile(lastOpenFile(fileKey, names) ?? names[0] ?? 'main.ts'); setReady(true);
    }
    void hydrate();
    return () => { active = false; };
  }, [fileKey, level]);

  useEffect(() => {
    if (!ready || !editorHost.current) return;
    const editor = monaco.editor.create(editorHost.current, {
      value: filesRef.current[activeFile] ?? '', language: activeFile.endsWith('x') ? 'typescript' : activeFile.endsWith('.js') ? 'javascript' : 'typescript',
      theme: editorTheme(), automaticLayout: true, minimap: { enabled: false }, fontSize: 14, tabSize: 2,
      scrollBeyondLastLine: false, ariaLabel: `Code editor: ${activeFile}`,
    });
    editorRef.current = editor;
    followCursor(editor, fileKey, activeFile);
    const observer = new MutationObserver(() => monaco.editor.setTheme(editorTheme()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    const subscription = editor.onDidChangeModelContent(() => {
      filesRef.current = { ...filesRef.current, [activeFile]: editor.getValue() };
      setFiles(filesRef.current);
    });
    return () => { observer.disconnect(); subscription.dispose(); editor.dispose(); editorRef.current = null; };
  }, [activeFile, fileKey, ready]);

  useEffect(() => {
    if (!ready) return;
    const timeout = window.setTimeout(() => { void saveWorkspaceFiles(fileKey, files); }, 400);
    return () => window.clearTimeout(timeout);
  }, [fileKey, files, ready]);

  useEffect(() => {
    compilerRef.current = createTypeScriptCompiler();
    return () => { compilerRef.current?.terminate(); compilerRef.current = null; };
  }, []);

  useEffect(() => {
    const handleMessage = (event: MessageEvent<SandboxResult>) => {
      if (event.source !== iframeRef.current?.contentWindow || event.data.source !== 'fde-ts-sandbox') return;
      if (pendingRef.current?.timeout) window.clearTimeout(pendingRef.current.timeout);
      pendingRef.current?.resolve(event.data);
      pendingRef.current = null;
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const execute = useCallback(async (): Promise<SandboxResult> => {
    const source = filesRef.current[activeFile] ?? '';
    const loader = activeFile.endsWith('.tsx') ? 'tsx' : activeFile.endsWith('.jsx') ? 'jsx' : activeFile.endsWith('.js') ? 'js' : 'ts';
    setBusy(true);
    try {
      const compiled = await compilerRef.current?.compile(source, loader);
      if (!compiled?.ok) {
        const failure = { id: 0, source, type: 'result' as const, stdout: '', stderr: compiled?.error ?? 'Compiler is starting.', passed: 0, failed: 1, preview: '' };
        setResult(failure);
        return failure;
      }
      const frame = iframeRef.current;
      if (!frame?.contentWindow) throw new Error('The isolated preview is not ready yet.');
      const id = ++requestId.current;
      const sandboxResult = await new Promise<SandboxResult>((resolve) => {
        const timeout = window.setTimeout(() => {
          pendingRef.current = null;
          frame.srcdoc = SANDBOX_DOCUMENT;
          resolve({ id, source, type: 'result', stdout: '', stderr: 'The program took too long and was stopped.', passed: 0, failed: 1, preview: '' });
        }, 5000);
        pendingRef.current = { resolve, timeout };
        frame.contentWindow!.postMessage({ type: 'run', id, code: compiled.code }, '*');
      });
      const finalResult = { ...sandboxResult, source };
      setResult(finalResult);
      return finalResult;
    } catch (error) {
      const failed = { id: 0, source, type: 'result' as const, stdout: '', stderr: (error as Error).message, passed: 0, failed: 1, preview: '' };
      setResult(failed);
      return failed;
    } finally { setBusy(false); }
  }, [activeFile]);

  // Compiling and testing take a moment and cost nothing, so one Run does both.
  const runAndCheck = async () => {
    const output = await execute();
    await submit(gradeTypeScriptLevel(level.checks, filesRef.current, output).map((check): GradedCheck => ({ ...check, output: output.stdout, error: output.stderr })));
  };

  useEffect(() => {
    if (!ready) return;
    const save = () => { void saveWorkspaceFiles(fileKey, filesRef.current); };
    window.addEventListener('pagehide', save);
    return () => { window.removeEventListener('pagehide', save); save(); };
  }, [fileKey, ready]);

  useWorkspaceStage({
    label: 'Run', run: runAndCheck, busy, disabled: !ready, busyText: 'Compiling your code and checking it.',
    results, stats: passStats, status, focus: () => editorRef.current?.focus(),
  });
  if (!ready) return <div className={styles.loading}>Opening your files…</div>;
  const names = Object.keys(files);
  // The sandbox always runs the code, but most levels have nothing to look at in it.
  const showsPreview = level.checks.some((check) => check.kind === 'preview_contains') || names.some((name) => name.endsWith("x"));
  const openFile = (name: string) => { rememberFile(fileKey, name); setActiveFile(name); };

  return (
    <section className={styles.workspace} aria-label="Code workspace">
      {names.length > 1 && <div className={styles.files} role="group" aria-label="Files">{names.map((name) => <button key={name} type="button" aria-pressed={name === activeFile} onClick={() => openFile(name)}>{name}</button>)}</div>}
      <div ref={editorHost} className={styles.editor} />
      <div className={`${styles.lower} ${showsPreview ? '' : styles.textOnly}`}>
        <div className={styles.output} aria-label="Program output">
          <strong>Output</strong>
          {result?.stdout && <pre>{result.stdout}</pre>}
          {result?.stderr && <pre className={styles.error}>{result.stderr}</pre>}
          {!result && <p>What your program prints shows up here.</p>}
          {result && !result.stdout && !result.stderr && <p>It finished without printing anything.</p>}
        </div>
        <div className={styles.output}>
          <strong>Preview</strong>
          <iframe ref={iframeRef} className={styles.preview} title="Sandboxed preview" sandbox="allow-scripts" srcDoc={SANDBOX_DOCUMENT} />
        </div>
      </div>
    </section>
  );
}

export default function TsWorkspace(props: Parameters<typeof TsWorkspaceInner>[0]) {
  const { user } = useAuth();
  return (
    <ResettableWorkspace clear={() => saveWorkspaceFiles(`${user?.id ?? 'guest'}:${props.level.id}`, {})}>
      <TsWorkspaceInner {...props} />
    </ResettableWorkspace>
  );
}
