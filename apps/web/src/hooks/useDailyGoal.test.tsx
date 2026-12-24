import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useDailyGoal } from './useDailyGoal';

const auth = vi.hoisted(() => ({ profile: {}, saveDailyGoal: vi.fn(() => Promise.resolve()) }));
vi.mock('../contexts/AuthContext', () => ({ useAuth: () => auth }));

describe('useDailyGoal', () => {
  beforeEach(() => { localStorage.clear(); auth.saveDailyGoal.mockClear(); });

  it('uses the goal saved on the profile, not another value left in this browser', () => {
    localStorage.setItem('fde-daily-goal', '1');
    auth.profile = { daily_goal: 5 };
    expect(renderHook(() => useDailyGoal()).result.current[0]).toBe(5);
    auth.profile = { daily_goal: null };
    expect(renderHook(() => useDailyGoal()).result.current[0]).toBe(2);
  });

  it('saves to the profile, and falls back to the browser when the column is missing', async () => {
    auth.profile = {};
    const { result } = renderHook(() => useDailyGoal());
    await act(() => result.current[1](3));
    expect(auth.saveDailyGoal).toHaveBeenCalledWith(3);
    expect(result.current[0]).toBe(3);
  });
});
