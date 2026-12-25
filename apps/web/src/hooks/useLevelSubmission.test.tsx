import { act, renderHook } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { getLocalProgress, onLevelFirstPassed, setProgressOwner } from '../lib/progress';
import { useLevelSubmission } from './useLevelSubmission';

vi.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ session: null }) }));

const check = (passed: boolean) => [{ kind: 'x', label: 'x', passed, actual: '', expected: '' }];

beforeEach(() => { localStorage.clear(); setProgressOwner(null); });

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
