export interface PythonRunResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  /** For pytest commands: each test function by name, and whether every case of it passed. */
  tests?: Record<string, boolean>;
}
export interface PythonRuntime {
  run(files: Record<string, string>, command: string): Promise<PythonRunResult>;
  /** Load Python now, so the first run does not have to wait for it. */
  warm(pytest: boolean): void;
  terminate(): void;
}

type WorkerMessage =
  | { id: number; type: 'output'; stream: 'stdout' | 'stderr'; text: string }
  | { id: number; type: 'status'; status: string }
  | { id: number; type: 'result'; result: PythonRunResult }
  | { id: number; type: 'error'; message: string };

function createWorker(): Worker {
  return new Worker(new URL('../workers/python.worker.ts', import.meta.url), { type: 'module' });
}

let warmWorker: Worker | null = null;

/** The learner asked their browser to use less data, so nothing is fetched before it is needed. */
export function savesData(): boolean {
  return (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
}

/** Start loading Python before it is needed; the next runtime takes over the warmed worker. */
export function warmPython(pytest: boolean): void {
  if (warmWorker || typeof Worker === 'undefined' || savesData()) return;
  warmWorker = createWorker();
  warmWorker.postMessage({ id: 0, type: 'warm', pytest });
}

/** Free a warmed worker that nobody used. */
export function dropWarmPython(): void {
  warmWorker?.terminate();
  warmWorker = null;
}

export function createPythonRuntime(onOutput: (stream: 'stdout' | 'stderr', text: string) => void, onStatus: (status: string) => void): PythonRuntime {
  const worker = warmWorker ?? createWorker();
  warmWorker = null;
  let nextId = 0;
  const pending = new Map<number, { resolve: (result: PythonRunResult) => void; reject: (error: Error) => void }>();
  worker.addEventListener('message', (event: MessageEvent<WorkerMessage>) => {
    const message = event.data;
    if (message.type === 'status') { onStatus(message.status); return; }
    if (message.type === 'output') { onOutput(message.stream, message.text); return; }
    const request = pending.get(message.id);
    if (!request) return;
    pending.delete(message.id);
    if (message.type === 'result') request.resolve(message.result);
    if (message.type === 'error') request.reject(new Error(message.message));
  });
  worker.addEventListener('error', (event) => {
    for (const request of pending.values()) request.reject(new Error(event.message || 'Python worker failed.'));
    pending.clear();
  });

  return {
    run(files, command) {
      const id = ++nextId;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        worker.postMessage({ id, type: 'run', files, command });
      });
    },
    warm(pytest) {
      worker.postMessage({ id: 0, type: 'warm', pytest });
    },
    terminate() {
      worker.terminate();
      for (const request of pending.values()) request.reject(new Error('Stopped. Look for a loop that never ends.'));
      pending.clear();
    },
  };
}
