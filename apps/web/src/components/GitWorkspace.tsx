import { useTerminalInput } from '../hooks/useTerminalInput';
import { GIT_COMMANDS } from '../lib/terminal-vocab';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { gradeGitLevel, type GitRemoteState } from '../lib/git-grader';
import { getGitSnapshot, initializeGitWorkspace, mergeGitBranches, resetGitWorkspace, runGitCommand, writeGitFile, type GitSnapshot } from '../lib/git-runtime';
import { useLevelSubmission } from '../hooks/useLevelSubmission';
import { lastOpenFile, rememberFile } from '../lib/editor-place';
import { loadWorkspaceFiles, saveWorkspaceFiles } from '../lib/virtual-files';
import type { LevelMeta } from '../lib/content-loader';
import styles from './GitWorkspace.module.css';
import ResettableWorkspace from './ResettableWorkspace';
import { useWorkspaceStage } from './level/stage';

interface GitWorkspaceProps { level: LevelMeta; hintsUsed: number; onPassed: () => void }
const REMOTE_KEY_PREFIX = 'fde-git-remote:';
const emptyRemote: GitRemoteState = { pullRequests: [] };

function GitWorkspaceInner({ level, hintsUsed, onPassed }: GitWorkspaceProps) {
  const { user } = useAuth();
  const { submit: record, status, results, passStats } = useLevelSubmission({ levelId: level.id, hintsUsed, onPassed });
  const workspaceKey = `${user?.id ?? 'guest'}:${level.id}`;
  const remoteKey = `${REMOTE_KEY_PREFIX}${workspaceKey}`;
  const [snapshot, setSnapshot] = useState<GitSnapshot | null>(null);
  const [remote, setRemote] = useState<GitRemoteState>(emptyRemote);
  const [selectedFile, setSelectedFile] = useState('README.md');
  const [draft, setDraft] = useState('');
  const [command, setCommand] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const { onKeyDown, reset: resetHistory } = useTerminalInput({ value: command, setValue: setCommand, phrases: GIT_COMMANDS, files: snapshot?.files.map((file) => file.path), history });
  const outputRef = useRef<HTMLPreElement>(null);
  const [output, setOutput] = useState('Welcome to the Git practice workspace. Type `git help` to see commands.\n');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const refresh = useCallback(async () => {
    setSnapshot(await getGitSnapshot(workspaceKey));
  }, [workspaceKey]);

  useEffect(() => {
    let active = true;
    const starter: Record<string, string> = {};
    for (const file of level.starter_files ?? []) starter[file.path] = file.content ?? '';
    void initializeGitWorkspace(workspaceKey, starter, level.order >= 3).then(async (next) => {
      const saved = await loadWorkspaceFiles(remoteKey, { 'remote.json': JSON.stringify(emptyRemote) });
      let nextRemote = emptyRemote;
      try { nextRemote = JSON.parse(saved['remote.json'] ?? '') as GitRemoteState; } catch { /* Use an empty simulated remote. */ }
      if (!active) return;
      setRemote(nextRemote);
      setSnapshot(next);
      setSelectedFile(lastOpenFile(workspaceKey, next.files.map((file) => file.path)) ?? next.files[0]?.path ?? '');
    }).catch((error: unknown) => setMessage(error instanceof Error ? error.message : String(error)));
    return () => { active = false; };
  }, [level, remoteKey, workspaceKey]);

  useEffect(() => {
    setDraft(snapshot?.files.find((file) => file.path === selectedFile)?.content ?? '');
  }, [selectedFile, snapshot]);

  const persistRemote = useCallback(async (next: GitRemoteState) => {
    setRemote(next);
    await saveWorkspaceFiles(remoteKey, { 'remote.json': JSON.stringify(next) });
  }, [remoteKey]);

  /** Keeps what is typed in the editor. True when there was something to keep. */
  const saveDraft = useCallback(async () => {
    const file = snapshot?.files.find((item) => item.path === selectedFile);
    if (!file || draft === file.content) return false;
    await writeGitFile(workspaceKey, selectedFile, draft);
    return true;
  }, [draft, selectedFile, snapshot, workspaceKey]);

  const execute = useCallback(async (raw: string) => {
    const input = raw.trim();
    if (!input) return;
    setOutput((current) => `${current}\n$ ${input}\n`);
    setCommand('');
    setHistory((h) => [...h, input].slice(-100));
    resetHistory();
    setBusy(true);
    try {
      // The refresh below reloads the editor, which would throw away unsaved typing.
      await saveDraft();
      const result = await runGitCommand(workspaceKey, input);
      setOutput((current) => `${current}${result}\n`);
      setMessage('');
      await refresh();
    } catch (error) {
      setOutput((current) => `${current}${(error as Error).message}\n`);
      await refresh();
    } finally { setBusy(false); }
  }, [refresh, resetHistory, saveDraft, workspaceKey]);

  const openFile = (path: string) => {
    rememberFile(workspaceKey, path);
    void saveDraft().then((saved) => saved ? refresh() : undefined).catch((error: unknown) => setMessage((error as Error).message));
    setSelectedFile(path);
  };

  const saveFile = useCallback(async () => {
    if (!selectedFile) return;
    await writeGitFile(workspaceKey, selectedFile, draft);
    await refresh();
    setOutput((current) => `${current}\nSaved ${selectedFile}. Stage and commit it when you’re ready.\n`);
  }, [draft, refresh, selectedFile, workspaceKey]);

  const createPullRequest = useCallback(async () => {
    if (!snapshot || snapshot.branch === 'main') return;
    await execute('git push origin');
    const existing = remote.pullRequests.find((pr) => pr.head === snapshot.branch);
    const pr = existing ?? { id: Date.now(), title: `Merge ${snapshot.branch} into main`, head: snapshot.branch, base: 'main', approved: false, merged: false };
    await persistRemote({ pullRequests: [...remote.pullRequests.filter((item) => item.head !== pr.head), pr] });
    setOutput((current) => `${current}\nOpened pull request #${pr.id}: ${pr.title}\n`);
  }, [execute, persistRemote, remote.pullRequests, snapshot]);

  const approvePullRequest = useCallback(async (id: number) => {
    await persistRemote({ pullRequests: remote.pullRequests.map((pr) => pr.id === id ? { ...pr, approved: true } : pr) });
  }, [persistRemote, remote.pullRequests]);

  const mergePullRequest = useCallback(async (id: number) => {
    const pr = remote.pullRequests.find((item) => item.id === id);
    if (!pr) return;
    setBusy(true);
    try {
      await mergeGitBranches(workspaceKey, pr.base, pr.head);
      await persistRemote({ pullRequests: remote.pullRequests.map((item) => item.id === id ? { ...item, merged: true } : item) });
      setOutput((current) => `${current}\nPull request #${id} merged into ${pr.base}.\n`);
      await refresh();
    } catch (error) { setMessage((error as Error).message); }
    finally { setBusy(false); }
  }, [persistRemote, refresh, remote.pullRequests, workspaceKey]);

  const submit = async () => {
    setBusy(true);
    try {
      // Saving is easy to forget, and the draft is what the learner sees.
      await saveDraft();
      const current = await getGitSnapshot(workspaceKey);
      setSnapshot(current);
      await record(gradeGitLevel(level.checks, current, remote).map((result) => ({ kind: 'git_state', ...result })));
    } catch (error) { setMessage((error as Error).message); }
    finally { setBusy(false); }
  };

  useEffect(() => { if (outputRef.current) outputRef.current.scrollTop = outputRef.current.scrollHeight; }, [output]);

  const activeFile = useMemo(() => snapshot?.files.find((file) => file.path === selectedFile), [selectedFile, snapshot]);

  useWorkspaceStage({ run: submit, disabled: busy || !snapshot, results, stats: passStats, status: message || status });

  return (
    <section className={styles.workspace} aria-label="Git practice workspace">
      <div className={styles.toolbar}>
        <div><strong>Branch</strong><span className={styles.branch}>{snapshot?.branch ?? 'Starting…'}</span></div>
        <div className={styles.actions}><button className="btn btn-ghost btn-sm" onClick={() => void refresh()}>Refresh</button></div>
      </div>
      {snapshot?.conflicts && <div className={styles.conflictNotice} role="status">Merge conflict detected. Edit the file to remove conflict markers, save it, then stage and commit the resolution.</div>}
      <div className={styles.main}>
        <div className={styles.editorPane}>
          <div className={styles.fileTabs}>{snapshot?.files.map((file) => <button key={file.path} className={file.path === selectedFile ? styles.activeFile : ''} onClick={() => openFile(file.path)}>{file.path}</button>)}</div>
          {activeFile ? <><textarea aria-label={`Edit ${selectedFile}`} className={styles.editor} value={draft} onChange={(event) => setDraft(event.target.value)} spellCheck={false} /><div className={styles.fileFooter}><span>{selectedFile}</span><button className="btn btn-secondary" onClick={() => void saveFile()}>Save file</button></div></> : <div className={styles.empty}>No files in this repository yet.</div>}
        </div>
        <div className={styles.terminalPane}>
          <div className={styles.terminalHeader}>Terminal. Git runs in this browser.</div>
          <pre ref={outputRef} className={styles.output} aria-live="polite">{output}</pre>
          <form className={styles.commandForm} onSubmit={(event) => { event.preventDefault(); void execute(command); }}>
            <label htmlFor="git-command">learner@fde:{snapshot?.branch ?? 'repo'} $</label>
            <input id="git-command" value={command} onChange={(event) => setCommand(event.target.value)} onKeyDown={onKeyDown} placeholder="git status" disabled={busy} autoComplete="off" />
            <button className="btn btn-secondary" disabled={busy || !command.trim()}>Run</button>
          </form>
        </div>
      </div>
      <div className={styles.remote}>
        <div><h3>Pull requests on a practice remote</h3><p>Push and review branches here. No GitHub account or network access is used.</p></div>
        {snapshot?.branch && snapshot.branch !== 'main' && <button className="btn btn-secondary" disabled={busy} onClick={() => void createPullRequest()}>Push &amp; open pull request</button>}
        {remote.pullRequests.map((pr) => <article key={pr.id} className={styles.prCard}><div><strong>#{pr.id} {pr.title}</strong><small>{pr.merged ? 'Merged' : pr.approved ? 'Approved' : 'Awaiting review'}</small></div><div className={styles.actions}>{!pr.approved && !pr.merged && <button className="btn btn-secondary" onClick={() => void approvePullRequest(pr.id)}>Approve</button>}{pr.approved && !pr.merged && <button className="btn btn-primary" disabled={busy} onClick={() => void mergePullRequest(pr.id)}>Merge</button>}</div></article>)}
      </div>
      {snapshot && <details className={styles.statusDetails}><summary>Repository: {snapshot.commits.length} {snapshot.commits.length === 1 ? 'commit' : 'commits'}, {snapshot.branches.length} {snapshot.branches.length === 1 ? 'branch' : 'branches'}</summary><p>{snapshot.status.length ? snapshot.status.map((row) => row.path).join(', ') : 'No changed files.'}</p><ol>{snapshot.commits.slice(0, 8).map((commit) => <li key={commit.oid}><code>{commit.oid.slice(0, 7)}</code> {commit.message}</li>)}</ol></details>}
    </section>
  );
}

export default function GitWorkspace(props: Parameters<typeof GitWorkspaceInner>[0]) {
  const { user } = useAuth();
  return (
    <ResettableWorkspace clear={async () => { const k = `${user?.id ?? 'guest'}:${props.level.id}`; await resetGitWorkspace(k); await saveWorkspaceFiles(`${REMOTE_KEY_PREFIX}${k}`, { 'remote.json': JSON.stringify(emptyRemote) }); }}>
      <GitWorkspaceInner {...props} />
    </ResettableWorkspace>
  );
}
