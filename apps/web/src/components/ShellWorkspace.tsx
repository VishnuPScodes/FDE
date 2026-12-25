import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { FitAddon } from '@xterm/addon-fit';
import { Terminal } from '@xterm/xterm';
import '@xterm/xterm/css/xterm.css';
import { useAuth } from '../contexts/AuthContext';
import { loadStarterFile } from '../lib/content-loader';
import { gradeShellLevel } from '../lib/shell-grader';
import { createShellState, runShellCommand, type ShellState } from '../lib/shell-runtime';
import { useLevelSubmission } from '../hooks/useLevelSubmission';
import { terminalTheme } from '../lib/editor-theme';
import { loadWorkspaceFiles, saveWorkspaceFiles } from '../lib/virtual-files';
import type { LevelMeta } from '../lib/content-loader';
import styles from './ShellWorkspace.module.css';
import ResettableWorkspace from './ResettableWorkspace';
import { useWorkspaceStage } from './level/stage';

const V86LinuxPanel = lazy(() => import('./V86LinuxPanel'));

interface ShellWorkspaceProps {
  level: LevelMeta;
  hintsUsed: number;
  onPassed: () => void;
}
const META_KEY = '__fde_shell_session__';

function ShellWorkspaceInner({ level, hintsUsed, onPassed }: ShellWorkspaceProps) {
  const { user } = useAuth();
  const { submit, status, results, passStats } = useLevelSubmission({ levelId: level.id, hintsUsed, onPassed });
  const terminalHost = useRef<HTMLDivElement>(null);
  const terminalRef = useRef<Terminal | null>(null);
  const stateRef = useRef<ShellState>(createShellState());
  const lineRef = useRef('');
  const historyOffset = useRef(0);
  const fileKey = `${user?.id ?? 'guest'}:${level.id}:shell`;
  const [ready, setReady] = useState(false);
  const [vmMode, setVmMode] = useState(false);

  const persist = useCallback(async () => {
    const snapshot = stateRef.current;
    await saveWorkspaceFiles(fileKey, {
      ...snapshot.files,
      [META_KEY]: JSON.stringify({
        cwd: snapshot.cwd,
        directories: snapshot.directories,
        env: snapshot.env,
        history: snapshot.history,
      }),
    });
  }, [fileKey]);

  const execute = useCallback(
    (input: string) => {
      const terminal = terminalRef.current;
      const current = stateRef.current;
      const result = runShellCommand(current, input);
      stateRef.current = result.state;
      if (result.stdout) terminal?.write(result.stdout.replace(/\n/g, '\r\n'));
      if (result.stderr) terminal?.write(`\x1b[31m${result.stderr.replace(/\n/g, '\r\n')}\x1b[0m`);
      terminal?.write(result.prompt);
      void persist();
    },
    [persist],
  );

  useEffect(() => {
    let active = true;
    async function hydrate() {
      setReady(false);
      const starter: Record<string, string> = {};
      for (const file of level.starter_files ?? []) {
        const text = file.content ?? (await loadStarterFile(level.id, file.path, file.from));
        starter[`/workspace/${file.path.replace(/^\/+/, '')}`] = text;
      }
      const saved = await loadWorkspaceFiles(fileKey, starter);
      if (!active) return;
      const { [META_KEY]: metaText, ...files } = saved;
      const next = createShellState(files);
      if (metaText) {
        try {
          const meta = JSON.parse(metaText) as Partial<ShellState>;
          if (Array.isArray(meta.directories))
            next.directories = [
              ...new Set([
                ...next.directories,
                ...meta.directories.filter((path): path is string => typeof path === 'string'),
              ]),
            ];
          if (typeof meta.cwd === 'string' && next.directories.includes(meta.cwd))
            next.cwd = meta.cwd;
          if (meta.env && typeof meta.env === 'object') next.env = { ...next.env, ...meta.env };
          if (Array.isArray(meta.history))
            next.history = meta.history.filter((item): item is string => typeof item === 'string');
        } catch {
          /* Ignore corrupt saved terminal metadata and keep the files. */
        }
      }
      stateRef.current = next;
      setReady(true);
    }
    void hydrate();
    return () => {
      active = false;
    };
  }, [fileKey, level]);

  useEffect(() => {
    if (!ready || !terminalHost.current) return;
    const terminal = new Terminal({
      convertEol: true,
      fontFamily: '"JetBrains Mono", "Fira Code", monospace',
      fontSize: 13,
      cursorBlink: true,
      theme: terminalTheme(),
    });
    const fit = new FitAddon();
    terminal.loadAddon(fit);
    terminal.open(terminalHost.current);
    fit.fit();
    terminalRef.current = terminal;
    if (window.matchMedia('(pointer: fine)').matches) terminal.focus();
    terminal.write('Practice shell. Type help for commands.\r\n');
    terminal.write(`learner@fde:${stateRef.current.cwd} $ `);
    const input = terminal.onData((data) => {
      if (data === '\r') {
        const command = lineRef.current;
        lineRef.current = '';
        historyOffset.current = 0;
        terminal.write('\r\n');
        execute(command);
      } else if (data === '\u001b[A' || data === '\u001b[B') {
        const history = stateRef.current.history;
        if (data === '\u001b[A')
          historyOffset.current = Math.min(historyOffset.current + 1, history.length);
        else historyOffset.current = Math.max(historyOffset.current - 1, 0);
        lineRef.current = historyOffset.current
          ? (history[history.length - historyOffset.current] ?? '')
          : '';
        terminal.write(`\r\x1b[2Klearner@fde:${stateRef.current.cwd} $ ${lineRef.current}`);
      } else if (data === '\t') {
        const fragment = lineRef.current.split(/\s/).at(-1) ?? '';
        const candidates = lineRef.current.includes(' ')
          ? [...Object.keys(stateRef.current.files), ...stateRef.current.directories]
              .map((path) => path.split('/').at(-1) ?? '')
              .filter(Boolean)
          : [
              'pwd',
              'ls',
              'cd',
              'mkdir',
              'touch',
              'cat',
              'echo',
              'printf',
              'cp',
              'mv',
              'rm',
              'grep',
              'head',
              'wc',
              'cut',
              'sort',
              'uniq',
              'sed',
              'awk',
              'jq',
              'env',
              'export',
              'whoami',
              'clear',
              'date',
              'ps',
              'top',
              'lsof',
              'crontab',
              'curl',
              'help',
            ];
        const matches = [...new Set(candidates.filter((item) => item.startsWith(fragment)))];
        if (matches.length === 1) {
          const completion =
            matches[0]!.slice(fragment.length) + (lineRef.current.includes(' ') ? '' : ' ');
          lineRef.current += completion;
          terminal.write(completion);
        } else if (matches.length > 1) {
          terminal.write(
            `\r\n${matches.join('  ')}\r\nlearner@fde:${stateRef.current.cwd} $ ${lineRef.current}`,
          );
        }
      } else if (data === '\u007f') {
        if (lineRef.current.length) {
          lineRef.current = lineRef.current.slice(0, -1);
          terminal.write('\b \b');
        }
      } else if (data === '\u0003') {
        lineRef.current = '';
        terminal.write('^C\r\n');
        terminal.write(`learner@fde:${stateRef.current.cwd} $ `);
      } else if (data >= ' ') {
        lineRef.current += data;
        terminal.write(data);
      }
    });
    const observer = new ResizeObserver(() => fit.fit());
    observer.observe(terminalHost.current);
    return () => {
      observer.disconnect();
      input.dispose();
      terminal.dispose();
      terminalRef.current = null;
    };
  }, [execute, ready]);

  useWorkspaceStage({
    run: () => submit(gradeShellLevel(level.checks, stateRef.current)), disabled: !ready || vmMode,
    results, stats: passStats, status, focus: () => terminalRef.current?.focus(),
  });
  if (!ready) return <div className={styles.loading}>Starting practice shell…</div>;

  return (
    <section className={styles.workspace} aria-label="Linux shell workspace">
      <div className={styles.toolbar}>
        <div className={styles.title}>
          <span className={styles.prompt}>bash</span>
        </div>
        <div className={styles.actions}>
          <button className={`btn btn-sm ${vmMode ? 'btn-ghost' : 'btn-secondary'}`} onClick={() => setVmMode(false)} aria-pressed={!vmMode}>Practice shell</button>
          <button className={`btn btn-sm ${vmMode ? 'btn-secondary' : 'btn-ghost'}`} onClick={() => setVmMode(true)} aria-pressed={vmMode}>Linux VM</button>
        </div>
      </div>
      <div className={vmMode ? styles.hidden : styles.modeContent}>
        <div ref={terminalHost} className={styles.terminal} aria-label="Linux terminal" />
      </div>
      {vmMode && <div className={styles.modeContent}>
        <Suspense fallback={<div className={styles.loading}>Loading Linux VM runtime…</div>}>
          <V86LinuxPanel />
        </Suspense>
        <div className={styles.help}>
          This is a separate Buildroot Linux guest. It has no network access and does not share files
          with the practice shell. Go back to the practice shell to finish this level.
        </div>
      </div>}
    </section>
  );
}

export default function ShellWorkspace(props: Parameters<typeof ShellWorkspaceInner>[0]) {
  const { user } = useAuth();
  return (
    <ResettableWorkspace clear={() => saveWorkspaceFiles(`${user?.id ?? 'guest'}:${props.level.id}:shell`, {})}>
      <ShellWorkspaceInner {...props} />
    </ResettableWorkspace>
  );
}
