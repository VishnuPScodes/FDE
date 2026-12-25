import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeDb, fakeClient, makeJwt, rowsOf, TEST_ENV, type FakeDb } from './helpers/fake-supabase';

let db: FakeDb;
vi.mock('../lib/supabase', () => ({ getSupabaseAdmin: () => fakeClient(db) }));

const { app } = await import('../index');

const USER = '11111111-1111-4111-8111-111111111111';
const DAY = 24 * 60 * 60 * 1000;
const base = { level_id: 'p0-w01-py-001', status: 'passed', attempts: 1, hints_used: 0, time_spent_sec: 5 };

async function post(body: Record<string, unknown>): Promise<number> {
  const res = await app.request('/progress', {
    method: 'POST',
    headers: { Authorization: `Bearer ${await makeJwt(USER)}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...base, ...body }),
  }, TEST_ENV);
  return res.status;
}
const savedAt = () => Date.parse(rowsOf(db, 'level_progress')[0]!.passed_at as string);
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();
const near = (days: number) => expect(Math.abs(savedAt() - (Date.now() - days * DAY))).toBeLessThan(5000);

beforeEach(() => { db = createFakeDb(); });

describe('POST /progress passed_at', () => {
  it('works without it, as older web versions send', async () => {
    expect(await post({})).toBe(200);
    near(0);
  });
  it('keeps the day of a late sync', async () => {
    const passedAt = ago(3);
    expect(await post({ passed_at: passedAt })).toBe(200);
    expect(rowsOf(db, 'level_progress')[0]).toMatchObject({ passed_at: passedAt, first_opened_at: passedAt });
  });
  it('never dates a pass in the future', async () => {
    expect(await post({ passed_at: ago(-10) })).toBe(200);
    near(0);
  });
  it('goes back 60 days at most', async () => {
    expect(await post({ passed_at: ago(400) })).toBe(200);
    near(60);
  });
  it('never overwrites a saved date', async () => {
    const first = ago(1);
    await post({ passed_at: first });
    await post({ passed_at: ago(20) });
    await post({ status: 'in_progress', passed_at: ago(30) });
    expect(rowsOf(db, 'level_progress')).toMatchObject([{ status: 'passed', passed_at: first }]);
  });
  it('ignores it for an attempt that did not pass', async () => {
    expect(await post({ status: 'in_progress', passed_at: ago(1) })).toBe(200);
    expect(rowsOf(db, 'level_progress')[0]).toMatchObject({ status: 'in_progress', passed_at: null });
  });
  it('rejects something that is not a date', async () => {
    expect(await post({ passed_at: 'yesterday' })).toBe(400);
  });
});
