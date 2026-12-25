import { trimTraceback } from '../lib/python-traceback';
const PYODIDE_VERSION = 'v314.0.7';
const PYODIDE_URL = `https://cdn.jsdelivr.net/pyodide/${PYODIDE_VERSION}/full/pyodide.mjs`;

interface PyodideInstance {
  runPythonAsync(code: string): Promise<unknown>;
  loadPackage(name: string, options: { messageCallback: (text: string) => void }): Promise<void>;
  setStdout(options: { batched: (text: string) => void }): void;
  setStderr(options: { batched: (text: string) => void }): void;
  FS: { mkdirTree(path: string): void; writeFile(path: string, content: string): void; chdir(path: string): void };
}
interface PyodideModule { loadPyodide(): Promise<PyodideInstance> }
interface RunRequest { id: number; type: 'run'; files: Record<string, string>; command: string }
/** Load Python ahead of the first run, while the learner is still reading. */
interface WarmRequest { id: number; type: 'warm'; pytest: boolean }

/** What a test command reports back. Read from the test runner itself, so nothing the learner prints can fake it. */
interface TestReport { code: number; tests: Record<string, boolean> }

/** Learners edit and rerun the same files, so Python must never reuse the version it imported last time. */
const FORGET_WORKSPACE_MODULES = `
import sys, importlib
sys.dont_write_bytecode = True
for _fde_name, _fde_module in list(sys.modules.items()):
    if (getattr(_fde_module, '__file__', None) or '').startswith('/home/pyodide/'):
        del sys.modules[_fde_name]
importlib.invalidate_caches()
`;

let pyodidePromise: Promise<PyodideInstance> | undefined;
let loaded = false;
let currentId = 0;
let stdout = '';
let stderr = '';

function send(message: Record<string, unknown>): void {
  self.postMessage(message);
}

async function getPyodide(): Promise<PyodideInstance> {
  if (!loaded) send({ id: currentId, type: 'status', status: 'Getting Python ready (first run only)…' });
  pyodidePromise ??= import(/* @vite-ignore */ PYODIDE_URL)
    .then((module) => (module as PyodideModule).loadPyodide())
    .then((pyodide) => { loaded = true; return pyodide; })
    .catch((error: unknown) => {
      pyodidePromise = undefined; // offline, or the download broke: the next run tries again
      throw error;
    });
  return pyodidePromise;
}

/** Pyodide reports downloads on stdout, where they would land in the learner's own output. */
async function loadPackage(pyodide: PyodideInstance, name: string): Promise<void> {
  pyodide.setStdout({ batched: () => undefined });
  try {
    await pyodide.loadPackage(name, { messageCallback: () => undefined });
  } finally {
    connectOutput(pyodide);
  }
}

// Pyodide's batched callbacks omit the newline that ended each output line.
// Reconstruct it so captured stdout matches normal Python process output.
function connectOutput(pyodide: PyodideInstance): void {
  pyodide.setStdout({ batched: (text) => emit('stdout', `${text}\n`) });
  pyodide.setStderr({ batched: (text) => emit('stderr', `${text}\n`) });
}

function emit(stream: 'stdout' | 'stderr', text: string): void {
  if (stream === 'stdout') stdout += text;
  else stderr += text;
  send({ id: currentId, type: 'output', stream, text });
}

function normalizePath(path: string): string {
  const normalized = path.replaceAll('\\', '/').replace(/^\/+/, '');
  if (!normalized || normalized.split('/').some((part) => part === '..' || part === '')) throw new Error(`Invalid workspace path: ${path}`);
  return `/home/pyodide/${normalized}`;
}

function commandParts(command: string): string[] {
  return command.match(/[^\s"']+|"[^"]*"|'[^']*'/g)?.map((part) => part.replace(/^['"]|['"]$/g, '')) ?? [];
}

async function handleMessage(event: MessageEvent<RunRequest | WarmRequest>): Promise<void> {
  const request = event.data;
  if (request.type === 'warm') {
    await getPyodide().then((pyodide) => request.pytest ? loadPackage(pyodide, 'pytest') : undefined).catch(() => undefined);
    return;
  }
  currentId = request.id;
  stdout = '';
  stderr = '';
  let pyodide: PyodideInstance;
  try {
    pyodide = await getPyodide();
  } catch {
    // Not the learner's mistake, so it must not count as a wrong answer.
    send({ id: request.id, type: 'error', message: 'Python could not load. Check your connection, then run it again.' });
    return;
  }
  send({ id: request.id, type: 'status', status: '' });
  try {
    connectOutput(pyodide);
    pyodide.FS.mkdirTree('/home/pyodide');
    pyodide.FS.chdir('/home/pyodide');
    for (const [name, content] of Object.entries(request.files)) {
      const path = normalizePath(name);
      pyodide.FS.mkdirTree(path.slice(0, path.lastIndexOf('/')));
      pyodide.FS.writeFile(path, content);
    }

    const usesFastApi = Object.values(request.files).some((content) => /(?:from|import)\s+(?:fastapi|starlette|httpx)\b/.test(content));
    if (usesFastApi) {
      send({ id: currentId, type: 'status', status: 'Getting FastAPI ready (first run only)…' });
      await loadPackage(pyodide, 'fastapi');
      await loadPackage(pyodide, 'httpx');
    }

    const importsOpenpyxl = Object.values(request.files).some((content) => /\b(?:from|import)\s+openpyxl\b/.test(content));
    const importsPypdf = Object.values(request.files).some((content) => /\b(?:from|import)\s+pypdf\b/.test(content));
    const pythonPackages = [
      ...(importsOpenpyxl ? ['openpyxl==3.1.5'] : []),
      ...(importsPypdf ? ['pypdf==6.20.1'] : []),
    ];
    if (pythonPackages.length) {
      send({ id: currentId, type: 'status', status: 'Getting the spreadsheet and PDF tools ready (first run only)…' });
      await loadPackage(pyodide, 'micropip');
      await pyodide.runPythonAsync(`import micropip\nawait micropip.install(${JSON.stringify(pythonPackages)})`);
    }

    const [executable, ...args] = commandParts(request.command || 'python main.py');
    let exitCode = 0;
    let tests: Record<string, boolean> | undefined;
    const readReport = (raw: unknown) => {
      const report = JSON.parse(String(raw)) as TestReport;
      exitCode = report.code;
      tests = report.tests;
    };
    await pyodide.runPythonAsync(FORGET_WORKSPACE_MODULES);
    if (executable === 'python' || executable === 'python3') {
      const file = args[0] ?? 'main.py';
      const path = normalizePath(file);
      await pyodide.runPythonAsync(`import runpy\nrunpy.run_path(${JSON.stringify(path)}, run_name="__main__")`);
    } else if (executable === 'pytest') {
      const usesAsyncApiTests = Object.values(request.files).some((content) => /pytest\.mark\.asyncio|pytest_asyncio/.test(content));
      await loadPackage(pyodide, 'pytest');
      if (usesAsyncApiTests) {
        // pytest-asyncio starts threads to manage event loops, which Pyodide
        // cannot do. Pyodide provides asyncio through runPythonAsync instead,
        // so invoke the marked async test functions on its browser event loop.
        const testFiles = JSON.stringify(args.filter((arg) => !arg.startsWith('-') && arg.endsWith('.py')));
        const asyncTestRunner = `
import asyncio, glob, importlib, inspect, json, os, traceback
import pytest
_fde_test_files = ${testFiles}
if not _fde_test_files:
    _fde_test_files = glob.glob('test_*.py')
async def _fde_run_tests():
    _fde_passed = 0
    _fde_failed = 0
    _fde_tests = {}
    for _fde_file in _fde_test_files:
        _fde_module = importlib.import_module(os.path.splitext(os.path.basename(_fde_file))[0])
        for _fde_name in sorted(name for name in vars(_fde_module) if name.startswith('test_')):
            _fde_test = getattr(_fde_module, _fde_name)
            if not callable(_fde_test):
                continue
            try:
                _fde_result = _fde_test()
                if inspect.isawaitable(_fde_result):
                    await _fde_result
                print(f'{_fde_file}::{_fde_name} PASSED')
                _fde_passed += 1
                _fde_tests[_fde_name] = _fde_tests.get(_fde_name, True)
            except Exception:
                traceback.print_exc()
                print(f'{_fde_file}::{_fde_name} FAILED')
                _fde_failed += 1
                _fde_tests[_fde_name] = False
    print(f'{_fde_passed} passed, {_fde_failed} failed')
    return json.dumps({'code': 0 if _fde_failed == 0 and _fde_passed > 0 else 1, 'tests': _fde_tests})
await _fde_run_tests()
`;
        readReport(await pyodide.runPythonAsync(asyncTestRunner));
      } else {
        const pythonArgs = JSON.stringify(args.length ? args : ['-q']);
        readReport(await pyodide.runPythonAsync(`
import json, os
os.environ['PYTEST_DISABLE_PLUGIN_AUTOLOAD'] = '1'
import pytest
class _FdeReport:
    def __init__(self):
        self.tests = {}
    def pytest_runtest_logreport(self, report):
        # Setup and teardown only matter when they go wrong; a test with several cases needs all of them.
        if report.when != 'call' and report.outcome == 'passed':
            return
        name = report.nodeid.split('::')[-1].split('[')[0]
        self.tests[name] = self.tests.get(name, True) and report.outcome == 'passed'
_fde_report = _FdeReport()
_fde_code = pytest.main(${pythonArgs}, plugins=[_fde_report])
json.dumps({'code': int(_fde_code), 'tests': _fde_report.tests})
`));
      }
    } else {
      throw new Error('This workspace supports `python file.py` and `pytest` commands.');
    }
    send({ id: currentId, type: 'result', result: { stdout, stderr, exitCode, ...(tests ? { tests } : {}) } });
  } catch (error) {
    const message = trimTraceback(error instanceof Error ? error.message : String(error));
    const exitMatch = message.match(/SystemExit:\s*(\d+)/);
    const exitCode = exitMatch ? Number(exitMatch[1]) : 1;
    if (exitCode !== 0) emit('stderr', `${message}\n`);
    send({ id: currentId, type: 'result', result: { stdout, stderr, exitCode } });
  }
}

self.addEventListener('message', (event: MessageEvent<RunRequest | WarmRequest>) => {
  void handleMessage(event);
});
