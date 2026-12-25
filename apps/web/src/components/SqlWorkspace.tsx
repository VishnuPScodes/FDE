import { plainString } from '../lib/plain-string';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FitAddon } from '@xterm/addon-fit';
import { Terminal } from '@xterm/xterm';
import * as monaco from '../../node_modules/monaco-editor/esm/vs/editor/editor.api.js';
import '../../node_modules/monaco-editor/esm/vs/languages/definitions/sql/register.js';
import EditorWorker from '../../node_modules/monaco-editor/esm/vs/editor/editor.worker.js?worker';
import type { editor as MonacoEditor } from 'monaco-editor';
import '@xterm/xterm/css/xterm.css';
import { useAuth } from '../contexts/AuthContext';
import { loadSolutionFiles, loadStarterFile } from '../lib/content-loader';
import { gradeSqlLevel } from '../lib/sql-grader';
import { createSqlRuntime, type SqlQueryResult, type SqlRuntime, type SqlTable } from '../lib/sql-runtime';
import { followCursor } from '../lib/editor-place';
import { editorTheme, terminalTheme } from '../lib/editor-theme';
import { loadWorkspaceFiles, saveWorkspaceFiles } from '../lib/virtual-files';
import type { LevelMeta } from '../lib/content-loader';
import type { GradedCheck } from '../lib/explain';
import styles from './SqlWorkspace.module.css';
import { useLevelSubmission } from '../hooks/useLevelSubmission';
import { useWorkspaceStage } from './level/stage';
import ResettableWorkspace from './ResettableWorkspace';

interface SqlWorkspaceProps { level: LevelMeta; hintsUsed: number; onPassed: () => void }
type MonacoGlobal = typeof globalThis & { MonacoEnvironment?: { getWorker: () => Worker } };

(self as MonacoGlobal).MonacoEnvironment = { getWorker: () => new EditorWorker() };

/** Queries are for looking around, so running one and submitting an answer stay separate. */
function SqlWorkspaceInner({ level, hintsUsed, onPassed }: SqlWorkspaceProps) {
  const { user } = useAuth();
  const { submit: record, status: submitStatus, results, passStats, clearResults, setStatus: setSubmitStatus } = useLevelSubmission({ levelId: level.id, hintsUsed, onPassed });
  const editorHost = useRef<HTMLDivElement>(null);
  const outputHost = useRef<HTMLDivElement>(null);
  const editorRef = useRef<MonacoEditor.IStandaloneCodeEditor | null>(null);
  const terminalRef = useRef<Terminal | null>(null);
  const runtimeRef = useRef<SqlRuntime | null>(null);
  const fileKey = `${user?.id ?? 'guest'}:${level.id}:sql`;
  const [query, setQuery] = useState('');
  // Always the text on screen: Submit can come before React has caught up with the last key.
  const queryRef = useRef('');
  const [setupSql, setSetupSql] = useState('');
  const [ready, setReady] = useState(false);
  const [databaseReady, setDatabaseReady] = useState(false);
  const [status, setStatus] = useState('Preparing your SQL workspace…');
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<SqlQueryResult | null>(null);
  const [tables, setTables] = useState<SqlTable[]>([]);
  const [selectedTable, setSelectedTable] = useState<string | null>(null);

  const writeOutput = useCallback((text: string) => {
    terminalRef.current?.write(text.replace(/\n/g, '\r\n'));
  }, []);

  useEffect(() => {
    let active = true;
    async function hydrate(): Promise<void> {
      setReady(false);
      setDatabaseReady(false);
      setResult(null);
      const starter: Record<string, string> = {};
      for (const file of level.starter_files ?? []) {
        starter[file.path] = file.content ?? await loadStarterFile(level.id, file.path, file.from);
      }
      const loaded = await loadWorkspaceFiles(fileKey, starter);
      if (!active) return;
      const initialQuery = loaded['main.sql'] ?? '-- Write a SQL query here\n';
      const initialSetup = starter['setup.sql'] ?? '';
      queryRef.current = initialQuery;
      setQuery(initialQuery);
      setSetupSql(initialSetup);
      setReady(true);
    }
    void hydrate();
    return () => { active = false; };
  }, [fileKey, level]);

  useEffect(() => {
    if (!ready || !editorHost.current) return;
    const editor = monaco.editor.create(editorHost.current, {
      value: query,
      language: 'sql',
      theme: editorTheme(),
      automaticLayout: true,
      minimap: { enabled: false },
      fontSize: 14,
      tabSize: 2,
      scrollBeyondLastLine: false,
      ariaLabel: 'SQL query editor',
    });
    editorRef.current = editor;
    followCursor(editor, fileKey, 'main.sql');
    const subscription = editor.onDidChangeModelContent(() => { queryRef.current = editor.getValue(); setQuery(queryRef.current); });
    return () => { subscription.dispose(); editor.dispose(); editorRef.current = null; };
  }, [ready]);

  useEffect(() => {
    if (!ready || !outputHost.current) return;
    const terminal = new Terminal({
      convertEol: true,
      disableStdin: true,
      fontFamily: '"JetBrains Mono", "Fira Code", monospace',
      fontSize: 12,
      theme: terminalTheme(),
    });
    const fit = new FitAddon();
    terminal.loadAddon(fit);
    terminal.open(outputHost.current);
    fit.fit();
    terminal.write('Messages from Postgres show up here.\r\n');
    terminalRef.current = terminal;
    const resize = new ResizeObserver(() => fit.fit());
    resize.observe(outputHost.current);
    return () => { resize.disconnect(); terminal.dispose(); terminalRef.current = null; };
  }, [ready]);

  const startDatabase = useCallback(async () => {
    runtimeRef.current?.terminate();
    setDatabaseReady(false);
    setStatus('Starting PostgreSQL in your browser…');
    const runtime = createSqlRuntime(setStatus);
    runtimeRef.current = runtime;
    try {
      await runtime.initialize(setupSql);
      const schema = await runtime.inspect();
      setTables(schema);
      setSelectedTable((current) => current && schema.some((table) => table.name === current) ? current : schema[0]?.name ?? null);
      setDatabaseReady(true);
      setStatus('PostgreSQL is ready.');
    } catch (error) {
      setStatus((error as Error).message);
    }
  }, [setupSql]);

  useEffect(() => {
    if (!ready) return;
    void startDatabase();
    return () => { runtimeRef.current?.terminate(); runtimeRef.current = null; };
  }, [ready, startDatabase]);

  useEffect(() => {
    if (!ready) return;
    const timeout = window.setTimeout(() => { void saveWorkspaceFiles(fileKey, { 'main.sql': query }); }, 500);
    return () => window.clearTimeout(timeout);
  }, [fileKey, query, ready]);

  useEffect(() => {
    if (!ready) return;
    const save = () => { void saveWorkspaceFiles(fileKey, { 'main.sql': queryRef.current }); };
    window.addEventListener('pagehide', save);
    return () => { window.removeEventListener('pagehide', save); save(); };
  }, [fileKey, ready]);

  const execute = useCallback(async (sql: string): Promise<SqlQueryResult> => {
    if (!runtimeRef.current || !databaseReady) throw new Error('The SQL database is starting. Try again in a moment.');
    setRunning(true);
    setStatus('Running query…');
    terminalRef.current?.clear();
    writeOutput('fde=# query submitted\n');
    try {
      const response = await runtimeRef.current.run(sql);
      setResult(response);
      const schema = await runtimeRef.current.inspect();
      setTables(schema);
      setStatus(`${response.rowCount} row${response.rowCount === 1 ? '' : 's'} returned.`);
      if (response.rows.length === 0) writeOutput(`Query complete. ${response.rowCount} row${response.rowCount === 1 ? '' : 's'} affected.\n`);
      return response;
    } catch (error) {
      const message = (error as Error).message;
      writeOutput(`ERROR: ${message}\n`);
      setStatus('Query failed.');
      throw error;
    } finally {
      setRunning(false);
    }
  }, [databaseReady, writeOutput]);

  const runQuery = useCallback(async () => {
    try { await execute(queryRef.current); }
    catch { /* The editor status and terminal show the database error. */ }
  }, [execute]);

  const submit = async () => {
    let evaluated;
    try {
      evaluated = await gradeSqlLevel(level.checks, queryRef.current, execute);
    } catch (error) {
      if (!databaseReady) { clearResults(); setSubmitStatus((error as Error).message); return; }
      // Postgres refused the query: a wrong answer with a reason.
      await record([{ kind: 'sql_error', label: 'The query runs', passed: false, expected: 'rows back', actual: (error as Error).message, error: (error as Error).message } as GradedCheck]);
      return;
    }
    await record(evaluated);
    // A check with its own SQL leaves its rows on screen; show the learner's again.
    if (level.checks.some((check) => typeof check.query === 'string' || typeof check.run === 'string')) await runQuery();
  };

  const loadSolution = async () => (await loadSolutionFiles(level.id, ['main.sql']))['main.sql'] ?? '';
  useWorkspaceStage({
    run: submit, busy: running, disabled: !databaseReady, busyText: 'Running your query on the practice database.',
    results, stats: passStats, status: submitStatus, loadSolution, focus: () => editorRef.current?.focus(),
  });

  if (!ready) return <div className={styles.loading}>Loading your SQL workspace…</div>;
  const activeTable = tables.find((table) => table.name === selectedTable);

  return (
    <section className={styles.workspace} aria-label="SQL workspace">
      <div className={styles.toolbar}>
        <div className={styles.title}><span className={styles.prompt}>SQL</span><span>{status}</span></div>
        <div className={styles.actions}>
          <button className="btn btn-secondary" disabled={running || !databaseReady} onClick={() => void runQuery()}>Run query</button>
          <button className="btn btn-ghost" disabled={running} onClick={() => void startDatabase()}>Reset database</button>
        </div>
      </div>
      <div ref={editorHost} className={styles.editor} aria-label="SQL query editor" />
      <div className={styles.lowerPane}>
        <aside className={styles.schema} aria-label="Database schema">
          <div className={styles.panelTitle}>Schema</div>
          {tables.length === 0 ? <p className={styles.empty}>No tables yet.</p> : tables.map((table) => (
            <div key={table.name}>
              <button className={table.name === selectedTable ? styles.selectedTable : styles.tableButton} onClick={() => setSelectedTable(table.name)}>{table.name}</button>
              {table.name === selectedTable && <ul className={styles.columns}>{table.columns.map((column) => <li key={column.name}><code>{column.name}</code><span>{column.dataType}{column.nullable ? '' : ' · required'}</span></li>)}</ul>}
            </div>
          ))}
        </aside>
        <div className={styles.outputArea}>
          <div className={styles.panelTitle}>Results</div>
          {result && result.columns.length > 0 ? (
            <div className={styles.tableWrap}>
              <table><thead><tr>{result.columns.map((column) => <th key={column}>{column}</th>)}</tr></thead>
                <tbody>{result.rows.map((row, index) => <tr key={index}>{result.columns.map((column) => <td key={column}>{displayValue(row[column])}</td>)}</tr>)}</tbody>
              </table>
              {result.rows.length === 0 && <p className={styles.empty}>No rows returned.</p>}
            </div>
          ) : <p className={styles.empty}>Run a query to see its results.</p>}
          <div className={styles.messages} ref={outputHost} aria-label="SQL messages" />
        </div>
      </div>
      {activeTable && <span className={styles.srOnly}>Selected table {activeTable.name}</span>}
    </section>
  );
}

export default function SqlWorkspace(props: SqlWorkspaceProps) {
  const { user } = useAuth();
  return (
    <ResettableWorkspace clear={() => saveWorkspaceFiles(`${user?.id ?? 'guest'}:${props.level.id}:sql`, {})}>
      <SqlWorkspaceInner {...props} />
    </ResettableWorkspace>
  );
}

function displayValue(value: unknown): string {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'object') return JSON.stringify(value);
  return plainString(value);
}
