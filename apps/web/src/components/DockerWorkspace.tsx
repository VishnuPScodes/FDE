import { useTerminalInput } from '../hooks/useTerminalInput';
import CodeEditor from './CodeEditor';
import { DOCKER_COMMANDS } from '../lib/terminal-vocab';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { createDockerState, runDockerCommand, type DockerState } from '../lib/docker-runtime';
import { gradeDockerLevel } from '../lib/docker-grader';
import { useLevelSubmission } from '../hooks/useLevelSubmission';
import { lastOpenFile, rememberFile } from '../lib/editor-place';
import { loadWorkspaceFiles, saveWorkspaceFiles } from '../lib/virtual-files';
import type { LevelMeta } from '../lib/content-loader';
import styles from './DockerWorkspace.module.css';
import ResettableWorkspace from './ResettableWorkspace';
import { useWorkspaceStage } from './level/stage';

interface Props { level: LevelMeta; hintsUsed: number; onPassed: () => void }
const META_KEY = '__fde_docker_state__';

function DockerWorkspaceInner({ level, hintsUsed, onPassed }: Props) {
  const { user } = useAuth();
  const { submit, status, results, passStats } = useLevelSubmission({ levelId: level.id, hintsUsed, onPassed });
  const fileKey = (user?.id ?? 'guest') + ':' + level.id + ':docker';
  const stateRef = useRef<DockerState>(createDockerState());
  const [ready, setReady] = useState(false);
  const [activeFile, setActiveFile] = useState('Dockerfile');
  const [command, setCommand] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const { onKeyDown, reset: resetHistory } = useTerminalInput({ value: command, setValue: setCommand, phrases: DOCKER_COMMANDS, history });
  const [transcript, setTranscript] = useState('Docker simulator ready. Type docker --help to see supported commands.\n');
  const transcriptRef = useRef<HTMLPreElement>(null);
  const [, setFileRevision] = useState(0);

  const persist = useCallback(async (snapshot: DockerState) => {
    await saveWorkspaceFiles(fileKey, { ...snapshot.files, [META_KEY]: JSON.stringify(snapshot) });
  }, [fileKey]);

  useEffect(() => {
    let active = true;
    async function hydrate() {
      setReady(false);
      const initial: Record<string, string> = {};
      for (const file of level.starter_files ?? []) initial[file.path] = file.content ?? '';
      const stored = await loadWorkspaceFiles(fileKey, initial);
      if (!active) return;
      const { [META_KEY]: metadata, ...files } = stored;
      const next = createDockerState(files);
      if (metadata) {
        try {
          const saved = JSON.parse(metadata) as DockerState;
          Object.assign(next, saved, { files });
          setTranscript(saved.history.map((line, index) => '$ docker ' + line.replace(/^docker\s+/, '') + '\n' + (index === saved.history.length - 1 ? saved.stdout : '')).join('\n'));
        } catch { /* Keep the checked-in starter files when saved state is invalid. */ }
      }
      stateRef.current = next;
      setFileRevision((version) => version + 1);
      const firstFile = lastOpenFile(fileKey, Object.keys(files)) ?? Object.keys(files).find((path) => path.toLowerCase().includes('dockerfile')) ?? Object.keys(files)[0];
      if (firstFile) setActiveFile(firstFile);
      setReady(true);
    }
    void hydrate();
    return () => { active = false; };
  }, [fileKey, level]);

  // Keep the newest output in view.
  useEffect(() => { if (transcriptRef.current) transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight; }, [ready, transcript]);

  const editFile = (value: string) => {
    const next = { ...stateRef.current, files: { ...stateRef.current.files, [activeFile]: value } };
    stateRef.current = next;
    setFileRevision((version) => version + 1);
    void persist(next);
  };

  const execute = () => {
    const line = command.trim();
    if (!line) return;
    const result = runDockerCommand(stateRef.current, line);
    stateRef.current = result.state;
    const printed = '$ ' + line + '\n' + (result.stdout || result.stderr || (result.exitCode === 0 ? '' : 'command failed')) + (result.stdout || result.stderr ? '' : '\n');
    setTranscript((previous) => (previous + printed).split('\n').slice(-240).join('\n'));
    setCommand('');
    setHistory((h) => [...h, line].slice(-100));
    resetHistory();
    void persist(result.state);
  };

  useWorkspaceStage({ run: () => submit(gradeDockerLevel(level.checks, stateRef.current)), disabled: !ready, results, stats: passStats, status });
  if (!ready) return <div className={styles.loading}>Starting Docker simulator…</div>;
  const files = Object.keys(stateRef.current.files);
  return (
    <section className={styles.workspace} aria-label="Docker simulator workspace">
      <div className={styles.editorToolbar}>
        <label htmlFor="docker-file">File</label>
        <select id="docker-file" value={activeFile} onChange={(event) => { rememberFile(fileKey, event.target.value); setActiveFile(event.target.value); }}>
          {files.map((file) => <option key={file} value={file}>{file}</option>)}
        </select>
        <span>Simulated: nothing runs on your computer.</span>
      </div>
      <CodeEditor className={styles.editor} ariaLabel={'Edit ' + activeFile} path={activeFile} value={stateRef.current.files[activeFile] ?? ''} onChange={editFile} placeKey={fileKey} fill />
      <pre ref={transcriptRef} className={styles.transcript} aria-label="Docker terminal output" aria-live="polite">{transcript}</pre>
      <form className={styles.commandRow} onSubmit={(event) => { event.preventDefault(); execute(); }}>
        <label htmlFor="docker-command">$</label>
        <input id="docker-command" aria-label="Docker command" value={command} onChange={(event) => setCommand(event.target.value)} onKeyDown={onKeyDown} placeholder="docker build -t app:local ." autoComplete="off" />
        <button className="btn btn-secondary" type="submit">Run</button>
      </form>
    </section>
  );
}

export default function DockerWorkspace(props: Parameters<typeof DockerWorkspaceInner>[0]) {
  const { user } = useAuth();
  return (
    <ResettableWorkspace clear={() => saveWorkspaceFiles(`${user?.id ?? 'guest'}:${props.level.id}:docker`, {})}>
      <DockerWorkspaceInner {...props} />
    </ResettableWorkspace>
  );
}
