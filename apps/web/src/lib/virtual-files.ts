export type WorkspaceFiles = Record<string, string>;
interface StoredFiles { key: string; files: WorkspaceFiles }

const DB_NAME = 'fde-learner-workspace';
const STORE_NAME = 'files';
let databasePromise: Promise<IDBDatabase> | undefined;

function openDatabase(): Promise<IDBDatabase> {
  if (!('indexedDB' in window)) return Promise.reject(new Error('IndexedDB is unavailable.'));
  databasePromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME, { keyPath: 'key' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open workspace storage.'));
  });
  return databasePromise;
}

export async function loadWorkspaceFiles(key: string, initialFiles: WorkspaceFiles): Promise<WorkspaceFiles> {
  try {
    const db = await openDatabase();
    const stored = await new Promise<StoredFiles | undefined>((resolve, reject) => {
      const request = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(key);
      request.onsuccess = () => resolve(request.result as StoredFiles | undefined);
      request.onerror = () => reject(request.error ?? new Error('Could not read workspace files.'));
    });
    return { ...initialFiles, ...stored?.files };
  } catch {
    try { return { ...initialFiles, ...JSON.parse(localStorage.getItem(`fde-files:${key}`) ?? '{}') as WorkspaceFiles }; }
    catch { return initialFiles; }
  }
}

export async function saveWorkspaceFiles(key: string, files: WorkspaceFiles): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      transaction.objectStore(STORE_NAME).put({ key, files } satisfies StoredFiles);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error('Could not save workspace files.'));
    });
  } catch {
    try { localStorage.setItem(`fde-files:${key}`, JSON.stringify(files)); } catch { /* storage blocked */ }
  }
}

const GUEST = 'guest:';

/** Moves what a guest wrote in this browser into the account they signed in to. Files the account already has are kept. */
export async function adoptGuestFiles(userId: string): Promise<void> {
  const newKey = (key: string) => `${userId}:${key.slice(GUEST.length)}`;
  try {
    // Copies that saveWorkspaceFiles kept here because IndexedDB was not available.
    const prefix = `fde-files:${GUEST}`;
    for (const key of Object.keys(localStorage).filter((name) => name.startsWith(prefix))) {
      const target = `fde-files:${newKey(key.slice('fde-files:'.length))}`;
      if (localStorage.getItem(target) === null) localStorage.setItem(target, localStorage.getItem(key)!);
      localStorage.removeItem(key);
    }
  } catch { /* storage full or blocked: keep the guest copy */ }
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const cursor = store.openCursor(IDBKeyRange.bound(GUEST, `${GUEST}\uffff`));
      cursor.onsuccess = () => {
        const entry = cursor.result;
        if (!entry) return;
        const { key, files } = entry.value as StoredFiles;
        const existing = store.getKey(newKey(key));
        existing.onsuccess = () => {
          if (existing.result === undefined) store.put({ key: newKey(key), files } satisfies StoredFiles);
          store.delete(key);
        };
        entry.continue();
      };
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error('Could not move workspace files.'));
    });
  } catch { /* IndexedDB is not available */ }
}
