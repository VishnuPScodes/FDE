import { supabase } from './supabase';
import { MOCK_ACCESS_TOKEN } from './mock-auth';

export interface ProgressRow {
  level_id: string;
  status: 'locked' | 'unlocked' | 'in_progress' | 'passed';
  attempts: number;
  hints_used: number;
  time_spent_sec: number;
  passed_at: string | null;
}

const API_URL = import.meta.env.VITE_API_URL;
const LEGACY_KEY = 'fde-progress:v1';
const keyFor = (who: string | null): string => `fde-progress:v2:${who ?? 'guest'}`;

// ─── Local mirror ────────────────────────────────────────────────────────────
// Every save is mirrored into this browser so progress survives offline use
// and a failed sync never loses a pass. Each account has its own copy, and
// people who are not signed in share the "guest" one.

/** `unsent` marks rows the server has not confirmed yet; it never leaves this module. */
type StoredRow = ProgressRow & { unsent?: boolean };
type StoredRows = Record<string, StoredRow>;

let owner: string | null = null;

function readKey(key: string): StoredRows {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as StoredRows : {};
  } catch {
    return {};
  }
}

const readLocal = (who: string | null): StoredRows => readKey(keyFor(who));

/** Returns false when the browser refused to store the rows. */
function writeLocal(who: string | null, rows: StoredRows): boolean {
  let stored = true;
  try { localStorage.setItem(keyFor(who), JSON.stringify(rows)); } catch { stored = false; /* storage full or blocked */ }
  window.dispatchEvent(new Event(PROGRESS_EVENT));
  return stored;
}

/** Merge rows kept under another key into this user's, to be sent to their account, then delete that key. */
function moveRows(fromKey: string, userId: string): void {
  const incoming = Object.values(readKey(fromKey));
  if (incoming.length) {
    const rows = readLocal(userId);
    for (const row of incoming) rows[row.level_id] = { ...mergeProgressRows(rows[row.level_id], row), unsent: true };
    if (!writeLocal(userId, rows)) return; // keep the original rather than lose it
  }
  try { localStorage.removeItem(fromKey); } catch { /* storage blocked */ }
}

/** Choose whose progress this browser shows. Call before anything renders for a new user. */
export function setProgressOwner(userId: string | null): void {
  // Before v2 the rows had no name on them; they go to the first person who signs in.
  if (userId) moveRows(LEGACY_KEY, userId);
  if (owner === userId) return;
  owner = userId;
  window.dispatchEvent(new Event(PROGRESS_EVENT));
}

/** Move what a guest did in this browser into the account they signed in to. */
export function adoptGuestProgress(userId: string): void {
  moveRows(keyFor(null), userId);
  window.dispatchEvent(new Event(PROGRESS_EVENT));
}

// ─── Live updates ────────────────────────────────────────────────────────────

const PROGRESS_EVENT = 'fde-progress-changed';
const PASSED_EVENT = 'fde-level-passed';

let snapshotRaw: string | null = null;
let snapshotRows: ProgressRow[] = [];

/** Current rows; the same array is returned until the stored progress changes. */
export function getProgressSnapshot(): ProgressRow[] {
  let raw = '';
  try { raw = localStorage.getItem(keyFor(owner)) ?? ''; } catch { /* storage blocked */ }
  if (raw !== snapshotRaw) {
    snapshotRaw = raw;
    snapshotRows = getLocalProgress();
  }
  return snapshotRows;
}

export function subscribeProgress(callback: () => void): () => void {
  window.addEventListener(PROGRESS_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(PROGRESS_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

/** Called once per level, the first time it is passed (never for replays or restored progress). */
export function onLevelFirstPassed(callback: (levelId: string) => void): () => void {
  const listener = (event: Event) => callback((event as CustomEvent<string>).detail);
  window.addEventListener(PASSED_EVENT, listener);
  return () => window.removeEventListener(PASSED_EVENT, listener);
}

/** The first time a level was passed wins, so a late sync never moves a pass to another day. */
function earliest(a: string | null, b: string | null): string | null {
  if (!a || !b) return a ?? b;
  return Date.parse(b) < Date.parse(a) ? b : a;
}

/** Merge two rows for the same level, never downgrading a pass. */
export function mergeProgressRows(a: ProgressRow | undefined, b: ProgressRow): ProgressRow {
  if (!a) return b;
  const passed = a.status === 'passed' || b.status === 'passed';
  return {
    level_id: b.level_id,
    status: passed ? 'passed' : b.status,
    attempts: Math.max(a.attempts, b.attempts),
    hints_used: Math.max(a.hints_used, b.hints_used),
    time_spent_sec: Math.max(a.time_spent_sec, b.time_spent_sec),
    passed_at: earliest(a.passed_at, b.passed_at),
  };
}

/** Returns the row if the browser refused to store it. */
function rememberLocally(who: string | null, update: Omit<ProgressRow, 'passed_at'>, unsent: boolean): ProgressRow | null {
  const rows = readLocal(who);
  const firstPass = update.status === 'passed' && rows[update.level_id]?.status !== 'passed';
  const passedAt = update.status === 'passed' ? new Date().toISOString() : null;
  const row = mergeProgressRows(rows[update.level_id], { ...update, passed_at: passedAt });
  rows[update.level_id] = unsent ? { ...row, unsent } : row;
  const stored = writeLocal(who, rows);
  if (firstPass && who === owner) window.dispatchEvent(new CustomEvent(PASSED_EVENT, { detail: update.level_id }));
  return stored ? null : withoutFlag(row);
}

const withoutFlag = ({ level_id, status, attempts, hints_used, time_spent_sec, passed_at }: StoredRow): ProgressRow =>
  ({ level_id, status, attempts, hints_used, time_spent_sec, passed_at });

/** Progress stored in this browser for the current user or guest. */
export function getLocalProgress(): ProgressRow[] {
  return Object.values(readLocal(owner)).map(withoutFlag);
}

// ─── Remote ──────────────────────────────────────────────────────────────────

const COLUMNS = 'level_id,status,attempts,hints_used,passed_at,time_spent_sec';

/**
 * Whose rows a token belongs to. Reading it from the token keeps a request that
 * finishes after an account switch out of the next user's progress.
 */
function ownerOf(token: string | null): string | null {
  if (!token) return owner;
  try {
    const payload = JSON.parse(atob((token.split('.')[1] ?? '').replace(/-/g, '+').replace(/_/g, '/'))) as { sub?: unknown };
    return typeof payload.sub === 'string' && payload.sub ? payload.sub : owner;
  } catch {
    return owner;
  }
}

/** True when the server already has everything in this row. */
function covers(remote: ProgressRow, local: ProgressRow): boolean {
  return (remote.status === 'passed' || local.status !== 'passed')
    && remote.attempts >= local.attempts && remote.hints_used >= local.hints_used && remote.time_spent_sec >= local.time_spent_sec;
}

export async function getProgress(accessToken: string): Promise<ProgressRow[]> {
  const who = ownerOf(accessToken);
  if (accessToken === MOCK_ACCESS_TOKEN) return Object.values(readLocal(who)).map(withoutFlag);
  let remote: ProgressRow[];
  if (API_URL) {
    const response = await fetch(`${API_URL}/progress`, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!response.ok) throw new Error('Could not load your progress.');
    const body = await response.json() as { progress: ProgressRow[] };
    remote = body.progress;
  } else {
    const { data, error } = await supabase.from('level_progress').select(COLUMNS).eq('user_id', who ?? '');
    if (error) throw error;
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- supabase client is untyped here; data can be null at runtime
    remote = data ?? [];
  }
  // Read the local rows only now: a level may have been passed while the request was running.
  const rows = readLocal(who);
  for (const row of remote) {
    const local = rows[row.level_id];
    const merged = mergeProgressRows(local, withoutFlag(row));
    // Also when it was sent before: two tabs saving at once can leave the server with the older attempt.
    rows[row.level_id] = local && !covers(row, local) ? { ...merged, unsent: true } : merged;
  }
  writeLocal(who, rows);
  return Object.values(rows).map(withoutFlag);
}

/** A server answer that will not change by trying the same row again. */
class RejectedRowError extends Error {}

async function postRow(token: string, who: string | null, row: ProgressRow): Promise<void> {
  const { passed_at: passedAt, ...update } = row;
  const time = passedAt ? Date.parse(passedAt) : NaN;
  const passed = row.status === 'passed' && !Number.isNaN(time) ? { passed_at: new Date(time).toISOString() } : {};
  if (API_URL) {
    const response = await fetch(`${API_URL}/progress`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...update, ...passed }),
    });
    const message = 'Could not save your progress. It is still saved on this device.';
    if (response.status === 400) throw new RejectedRowError(message);
    if (!response.ok) throw new Error(message);
    return;
  }
  // Without the API, merge with the saved row here so a pass and its date are never overwritten.
  const saved = await supabase.from('level_progress').select(COLUMNS).eq('user_id', who ?? '').eq('level_id', row.level_id).maybeSingle<ProgressRow>();
  if (saved.error) throw saved.error;
  const merged = mergeProgressRows(saved.data ?? undefined, row);
  const { error } = await supabase.from('level_progress')
    .upsert({ ...merged, passed_at: saved.data?.passed_at ?? merged.passed_at, user_id: who }, { onConflict: 'user_id,level_id' });
  if (error) throw error;
}

const sameRow = (a: ProgressRow, b: ProgressRow): boolean => JSON.stringify(withoutFlag(a)) === JSON.stringify(withoutFlag(b));
const queues = new Map<string, Promise<void>>();

/** Send one level if it still needs it. Sends for the same level run one after another, so it is sent once and in order. */
function sendRow(token: string, who: string | null, levelId: string): Promise<void> {
  const key = `${who ?? 'guest'}:${levelId}`;
  const task = async () => {
    const row = readLocal(who)[levelId];
    if (!row?.unsent) return;
    await postRow(token, who, withoutFlag(row));
    const rows = readLocal(who);
    const current = rows[levelId];
    // Anything learned while this was being sent still has to go.
    if (current && sameRow(current, row)) {
      rows[levelId] = withoutFlag(current);
      writeLocal(who, rows);
    }
  };
  const next = (queues.get(key) ?? Promise.resolve()).then(task, task);
  queues.set(key, next);
  const done = () => { if (queues.get(key) === next) queues.delete(key); };
  next.then(done, done);
  return next;
}

/** Save an attempt or pass. Without a token (guests) it stays in this browser until they sign in. */
export async function saveProgress(accessToken: string | null, update: Omit<ProgressRow, 'passed_at'>): Promise<void> {
  const who = ownerOf(accessToken);
  const mock = accessToken === MOCK_ACCESS_TOKEN;
  const notStored = rememberLocally(who, update, !mock);
  if (!accessToken || mock) return;
  // Without a browser copy the queue has nothing to read, so the row goes straight to the server.
  await (notStored ? postRow(accessToken, who, notStored) : sendRow(accessToken, who, update.level_id));
}

/** Re-send rows that never reached the server. Rejects if the connection fails; what is left goes next time. */
export async function flushProgress(accessToken: string): Promise<void> {
  if (accessToken === MOCK_ACCESS_TOKEN) return;
  const who = ownerOf(accessToken);
  for (const row of Object.values(readLocal(who))) {
    if (!row.unsent || (row.status !== 'passed' && row.status !== 'in_progress')) continue;
    try {
      await sendRow(accessToken, who, row.level_id);
    } catch (err) {
      if (!(err instanceof RejectedRowError)) throw err; // one bad row must not hold up the rest
    }
  }
}

// ─── Export / import (I16) ───────────────────────────────────────────────────

const EXPORT_FORMAT = 'fde-progress-export';
const STATUSES = new Set<ProgressRow['status']>(['locked', 'unlocked', 'in_progress', 'passed']);

function toCount(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : null;
}

function parseRow(value: unknown): ProgressRow | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  const attempts = toCount(row.attempts ?? 0);
  const hints = toCount(row.hints_used ?? 0);
  const time = toCount(row.time_spent_sec ?? 0);
  if (typeof row.level_id !== 'string' || !row.level_id || row.level_id.length > 200) return null;
  if (typeof row.status !== 'string' || !STATUSES.has(row.status as ProgressRow['status'])) return null;
  if (attempts === null || hints === null || time === null) return null;
  const passedAt = typeof row.passed_at === 'string' && !Number.isNaN(Date.parse(row.passed_at)) ? row.passed_at : null;
  return { level_id: row.level_id, status: row.status as ProgressRow['status'], attempts, hints_used: hints, time_spent_sec: time, passed_at: passedAt };
}

/** Serialise progress rows into a portable JSON document. */
export function serializeProgressExport(rows: ProgressRow[], now: Date = new Date()): string {
  return JSON.stringify({ format: EXPORT_FORMAT, version: 1, exported_at: now.toISOString(), progress: rows }, null, 2);
}

export type ParsedProgressImport =
  | { ok: true; rows: ProgressRow[]; skipped: number }
  | { ok: false; error: string };

/** Validate untrusted import text. Never throws. */
export function parseProgressImport(text: string): ParsedProgressImport {
  let data: unknown;
  try { data = JSON.parse(text); } catch { return { ok: false, error: 'That file is not valid JSON.' }; }
  const list = Array.isArray(data) ? data : (data && typeof data === 'object' ? (data as { progress?: unknown }).progress : undefined);
  if (!Array.isArray(list)) return { ok: false, error: 'This does not look like an FDE progress export.' };
  const rows: ProgressRow[] = [];
  let skipped = 0;
  for (const item of list) {
    const row = parseRow(item);
    if (row) rows.push(row); else skipped += 1;
  }
  if (!rows.length) return { ok: false, error: 'No valid progress entries were found in that file.' };
  return { ok: true, rows, skipped };
}

/** Merge imported rows into this browser's copy, never downgrading a pass. Returns rows applied. */
export function importProgressRows(rows: ProgressRow[]): number {
  const local = readLocal(owner);
  for (const row of rows) local[row.level_id] = { ...mergeProgressRows(local[row.level_id], row), unsent: true };
  writeLocal(owner, local);
  return rows.length;
}
