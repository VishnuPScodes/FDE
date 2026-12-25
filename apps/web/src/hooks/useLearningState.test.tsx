import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getLearningSnapshot, localDay, setLearningOwner } from '../lib/learning-state';
import { useLearningState } from './useLearningState';

const auth = vi.hoisted((): { profile: { id: string; learning_state?: unknown } | null; saveLearningState: ReturnType<typeof vi.fn> } => ({ profile: null, saveLearningState: vi.fn(() => Promise.resolve()) }));
vi.mock('../contexts/AuthContext', () => ({ useAuth: () => auth }));

const today = localDay(new Date());

describe('useLearningState', () => {
  beforeEach(() => { localStorage.clear(); setLearningOwner(null); auth.profile = null; auth.saveLearningState.mockReset().mockResolvedValue(undefined); });

  it('works in the browser alone for guests and before the migration', () => {
    const { result, rerender } = renderHook(() => useLearningState());
    act(() => result.current.recordCheckpoint('l', 'One', 10));
    expect(result.current.state).toMatchObject({ days: { [today]: 10 }, checkpoints: { l: ['One'] } });
    auth.profile = { id: 'ann' };
    act(() => setLearningOwner('ann'));
    rerender();
    act(() => result.current.recordReview([{ id: 'q', correct: true }]));
    expect(result.current.state.days).toEqual({ [today]: 1 });
    expect(auth.saveLearningState).not.toHaveBeenCalled();
  });

  it('merges the profile with this browser and saves each change once', () => {
    setLearningOwner('cat');
    auth.profile = { id: 'cat', learning_state: { days: { '2026-01-01': 4 } } };
    renderHook(() => useLearningState());
    const { result } = renderHook(() => useLearningState());
    expect(result.current.state.days).toEqual({ '2026-01-01': 4 });
    expect(auth.saveLearningState).not.toHaveBeenCalled();
    act(() => {
      result.current.recordCheckpoint('l', 'One', 5);
      result.current.recordCheckpoint('l', 'Two', 5);
    });
    expect(result.current.state).toMatchObject({ days: { '2026-01-01': 4, [today]: 10 }, checkpoints: { l: ['One', 'Two'] } });
    expect(auth.saveLearningState).toHaveBeenCalledTimes(2);
    expect(auth.saveLearningState).toHaveBeenLastCalledWith(result.current.state);
  });

  it('sends what never reached the profile, and keeps it when saving fails', async () => {
    auth.saveLearningState.mockRejectedValue(new Error('offline'));
    setLearningOwner('dev');
    localStorage.setItem('fde-learning:v1:dev', JSON.stringify({ days: { [today]: 3 } }));
    auth.profile = { id: 'dev', learning_state: {} };
    const { result, rerender } = renderHook(() => useLearningState());
    await act(async () => { await Promise.resolve(); });
    rerender();
    expect(auth.saveLearningState).toHaveBeenCalledTimes(1);
    expect(result.current.state.days).toEqual({ [today]: 3 });
  });

  it('tries a failed save again when the profile is loaded again, once', async () => {
    auth.saveLearningState.mockRejectedValue(new Error('offline'));
    setLearningOwner('fay');
    localStorage.setItem('fde-learning:v1:fay', JSON.stringify({ days: { [today]: 3 } }));
    auth.profile = { id: 'fay', learning_state: {} };
    const { rerender } = renderHook(() => useLearningState());
    await act(async () => { await Promise.resolve(); });
    auth.profile = { id: 'fay', learning_state: {} };
    rerender();
    await act(async () => { await Promise.resolve(); });
    rerender();
    expect(auth.saveLearningState).toHaveBeenCalledTimes(2);
  });

  it('ignores a profile that belongs to someone else during a change of account', () => {
    setLearningOwner('eve');
    auth.profile = { id: 'ann', learning_state: { days: { '2026-01-01': 4 } } };
    const { result } = renderHook(() => useLearningState());
    expect(result.current.state.days).toEqual({});
    act(() => result.current.recordCheckpoint('l', 'One', 5));
    expect(auth.saveLearningState).not.toHaveBeenCalled();
    expect(getLearningSnapshot().days).toEqual({ [today]: 5 });
  });
});
