import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { getLocalProgress, onLevelFirstPassed, setProgressOwner } from '../lib/progress';
import { useLevelSubmission } from './useLevelSubmission';

const auth = vi.hoisted((): { session: { access_token: string } | null; user: { id: string } | null } => ({ session: null, user: null }));
vi.mock('../contexts/AuthContext', () => ({ useAuth: () => auth }));

const check = (passed: boolean) => [{ kind: 'x', label: 'x', passed, actual: '', expected: '' }];

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
beforeEach(() => { auth.session = null; auth.user = null; localStorage.clear(); setProgressOwner(null); });

it('records guest attempts and passes in this browser and restores them', async () => {
  const onPassed = vi.fn();
  const celebrated = vi.fn();
  const stop = onLevelFirstPassed(celebrated);
  const options = { levelId: 'a', hintsUsed: 1, onPassed };
  const first = renderHook(() => useLevelSubmission(options));
  await act(() => first.result.current.submit(check(false)));
  await act(() => first.result.current.submit(check(true)));
  stop();
  expect(first.result.current.status).toBe('Level passed. Saved in this browser.');
  expect(getLocalProgress()).toMatchObject([{ level_id: 'a', status: 'passed', attempts: 2, hints_used: 1 }]);
  expect(celebrated).toHaveBeenCalledTimes(1);
  first.unmount();
  onPassed.mockClear();
  const again = renderHook(() => useLevelSubmission(options));
  expect(again.result.current.attempts).toBe(2);
  expect(onPassed).toHaveBeenCalled();
});

it('keeps the results and the time when the hourly token arrives', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-20T09:00:00Z') });
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));
  const token = (n: number) => ({ access_token: `x${n}.${btoa(JSON.stringify({ sub: 'ana' }))}.y` });
  setProgressOwner('ana');
  auth.user = { id: 'ana' };
  auth.session = token(1);
  const options = { levelId: 'a', hintsUsed: 0, onPassed: vi.fn() };
  const view = renderHook(() => useLevelSubmission(options));
  vi.setSystemTime(new Date('2026-12-20T09:10:00Z'));
  await act(() => view.result.current.submit(check(false)));
  vi.setSystemTime(new Date('2026-12-20T09:20:00Z'));
  auth.session = token(2);
  view.rerender();
  expect(view.result.current.results).toHaveLength(1);
  await act(() => view.result.current.submit(check(false)));
  expect(getLocalProgress()).toMatchObject([{ attempts: 2, time_spent_sec: 1200 }]);
});
