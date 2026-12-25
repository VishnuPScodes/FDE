import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Progress from '../progress';

vi.mock('../supabase', () => ({ supabase: {} }));

const jwt = (sub: string) => `x.${btoa(JSON.stringify({ sub }))}.y`;
const update = (level_id: string, status: 'passed' | 'in_progress' = 'passed') => ({ level_id, status, attempts: 1, hints_used: 0, time_spent_sec: 5 });

/** Stands in for the API: one set of rows per token. */
let server: Record<string, Record<string, Progress.ProgressRow>> = {};
const posts: { user: string; body: Progress.ProgressRow }[] = [];
let mode: 'up' | 'offline' | 'reject-a' = 'up';

const respond = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status }));
const api = vi.fn((_url: string, init: RequestInit) => {
  if (mode === 'offline') return Promise.reject(new TypeError('Failed to fetch'));
  const token = new Headers(init.headers).get('Authorization')!.replace('Bearer ', '');
  const user = (JSON.parse(atob(token.split('.')[1]!)) as { sub: string }).sub;
  const rows = (server[user] ??= {});
  if (init.method !== 'POST') return respond(200, { progress: Object.values(rows) });
  const body = JSON.parse(init.body as string) as Progress.ProgressRow;
  posts.push({ user, body });
  if (mode === 'reject-a' && body.level_id === 'a') return respond(400, {});
  rows[body.level_id] = { ...body, passed_at: rows[body.level_id]?.passed_at ?? body.passed_at };
  return respond(200, { ok: true });
});

let progress: typeof Progress;
const ids = () => progress.getLocalProgress().map((row) => row.level_id).sort();

beforeEach(async () => {
  localStorage.clear();
  posts.length = 0;
  server = {};
  mode = 'up';
  api.mockClear();
  vi.stubGlobal('fetch', api);
  vi.stubEnv('VITE_API_URL', 'https://api.test');
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-20T09:00:00Z') });
  vi.resetModules();
  progress = await import('../progress');
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe('one browser, several accounts', () => {
  it('never shows one account the rows of another', async () => {
    progress.setProgressOwner('ana');
    await progress.saveProgress(jwt('ana'), update('a'));
    progress.setProgressOwner(null);
    expect(ids()).toEqual([]);
    progress.setProgressOwner('ben');
    progress.adoptGuestProgress('ben');
    expect(ids()).toEqual([]);
    await progress.getProgress(jwt('ben'));
    await progress.flushProgress(jwt('ben'));
    expect(ids()).toEqual([]);
    expect(server.ben).toEqual({});
    progress.setProgressOwner('ana');
    expect(ids()).toEqual(['a']);
  });

  it('files a slow answer under the account that asked, not the one signed in now', async () => {
    server.ana = { a: { ...update('a'), passed_at: '2026-12-01T00:00:00Z' } };
    progress.setProgressOwner('ana');
    const loading = progress.getProgress(jwt('ana'));
    progress.setProgressOwner('ben');
    await loading;
    await progress.saveProgress(jwt('ana'), update('late'));
    expect(ids()).toEqual([]);
    expect(posts.map((post) => post.user)).toEqual(['ana']);
  });

  it('gives rows from before accounts were separated to the first person who signs in, once', async () => {
    localStorage.setItem('fde-progress:v1', JSON.stringify({ a: { ...update('a'), passed_at: '2026-12-01T00:00:00.000Z' } }));
    progress.setProgressOwner(null);
    expect(ids()).toEqual([]);
    progress.setProgressOwner('ana');
    expect(ids()).toEqual(['a']);
    expect(localStorage.getItem('fde-progress:v1')).toBeNull();
    progress.setProgressOwner('ben');
    expect(ids()).toEqual([]);
    await progress.flushProgress(jwt('ana'));
    expect(server.ana!.a!.passed_at).toBe('2026-12-01T00:00:00.000Z');
  });

  it('updates the page when the owner changes', () => {
    const changed = vi.fn();
    const stop = progress.subscribeProgress(changed);
    progress.setProgressOwner('ana');
    stop();
    expect(changed).toHaveBeenCalled();
  });
});

describe('rows that did not reach the server', () => {
  it('sends an offline pass once, with the day it was passed', async () => {
    progress.setProgressOwner('ana');
    mode = 'offline';
    await expect(progress.saveProgress(jwt('ana'), update('a'))).rejects.toThrow();
    await expect(progress.flushProgress(jwt('ana'))).rejects.toThrow();
    mode = 'up';
    vi.setSystemTime(new Date('2026-12-23T09:00:00Z'));
    await Promise.all([progress.flushProgress(jwt('ana')), progress.flushProgress(jwt('ana'))]);
    await progress.getProgress(jwt('ana'));
    await progress.flushProgress(jwt('ana'));
    expect(posts).toHaveLength(1);
    expect(server.ana!.a!.passed_at).toBe('2026-12-20T09:00:00.000Z');
    expect(progress.getLocalProgress()[0]!.passed_at).toBe('2026-12-20T09:00:00.000Z');
  });

  it('keeps a guest pass and hands it to the account that signs in', async () => {
    const passed = vi.fn();
    const stop = progress.onLevelFirstPassed(passed);
    await progress.saveProgress(null, update('a'));
    stop();
    expect(passed).toHaveBeenCalledWith('a');
    expect(api).not.toHaveBeenCalled();
    // The email is confirmed two days later, after a reload.
    vi.setSystemTime(new Date('2026-12-22T09:00:00Z'));
    vi.resetModules();
    progress = await import('../progress');
    progress.setProgressOwner('ana');
    progress.adoptGuestProgress('ana');
    await progress.getProgress(jwt('ana'));
    await progress.flushProgress(jwt('ana'));
    await progress.flushProgress(jwt('ana'));
    expect(posts).toHaveLength(1);
    expect(server.ana!.a).toMatchObject({ status: 'passed', passed_at: '2026-12-20T09:00:00.000Z' });
    progress.setProgressOwner(null);
    expect(ids()).toEqual([]);
  });

  it('does not re-send what the server already has', async () => {
    localStorage.setItem('fde-progress:v1', JSON.stringify({ a: { ...update('a'), passed_at: '2026-12-01T00:00:00.000Z' } }));
    server.ana = { a: { ...update('a'), passed_at: '2026-12-01T00:00:00.000Z' } };
    progress.setProgressOwner('ana');
    await progress.getProgress(jwt('ana'));
    await progress.flushProgress(jwt('ana'));
    expect(posts).toHaveLength(0);
  });

  it('keeps a pass made while the server rows were loading', async () => {
    progress.setProgressOwner('ana');
    const loading = progress.getProgress(jwt('ana'));
    const saving = progress.saveProgress(jwt('ana'), update('a'));
    await Promise.all([loading, saving]);
    expect(ids()).toEqual(['a']);
  });

  it('sends a pass that lands while an earlier attempt is still being sent, in order', async () => {
    progress.setProgressOwner('ana');
    await Promise.all([
      progress.saveProgress(jwt('ana'), update('a', 'in_progress')),
      progress.saveProgress(jwt('ana'), update('a', 'passed')),
    ]);
    await progress.flushProgress(jwt('ana'));
    expect(server.ana!.a!.status).toBe('passed');
    expect(posts.at(-1)!.body.status).toBe('passed');
  });

  it('is not held up by one row the server refuses', async () => {
    await progress.saveProgress(null, update('a'));
    await progress.saveProgress(null, update('b'));
    progress.setProgressOwner('ana');
    progress.adoptGuestProgress('ana');
    mode = 'reject-a';
    await progress.flushProgress(jwt('ana'));
    expect(Object.keys(server.ana!)).toEqual(['b']);
  });

  it('still sends a pass when the browser cannot store it', async () => {
    progress.setProgressOwner('ana');
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
    await progress.saveProgress(jwt('ana'), update('a'));
    full.mockRestore();
    expect(server.ana!.a).toMatchObject({ status: 'passed', passed_at: '2026-12-20T09:00:00.000Z' });
  });

  it('sends a pass again if the server was left with an older attempt', async () => {
    progress.setProgressOwner('ana');
    await progress.saveProgress(jwt('ana'), update('a'));
    server.ana!.a = { ...update('a', 'in_progress'), passed_at: null }; // another tab's save landed last
    await progress.getProgress(jwt('ana'));
    await progress.flushProgress(jwt('ana'));
    expect(server.ana!.a).toMatchObject({ status: 'passed', passed_at: '2026-12-20T09:00:00.000Z' });
    await progress.getProgress(jwt('ana'));
    await progress.flushProgress(jwt('ana'));
    expect(posts).toHaveLength(2);
  });

  it('keeps the guest copy when the browser refuses to store the move', async () => {
    await progress.saveProgress(null, update('a'));
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
    progress.adoptGuestProgress('ana');
    full.mockRestore();
    expect(ids()).toEqual(['a']);
  });
});
