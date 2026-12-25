import { useCallback, useSyncExternalStore } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { DAILY_GOALS, DEFAULT_DAILY_GOAL } from '../lib/engagement';

const KEY = 'fde-daily-goal';
const EVENT = 'fde-daily-goal-changed';

function read(): number {
  try {
    const value = Number(localStorage.getItem(KEY));
    return DAILY_GOALS.includes(value) ? value : DEFAULT_DAILY_GOAL;
  } catch {
    return DEFAULT_DAILY_GOAL;
  }
}

function subscribe(callback: () => void): () => void {
  window.addEventListener(EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

function saveLocal(goal: number): void {
  try { localStorage.setItem(KEY, String(goal)); } catch { /* storage blocked */ }
  window.dispatchEvent(new Event(EVENT));
}

/**
 * The learner's daily goal code (GOAL_MINUTES gives its minutes), stored on
 * their profile so it follows them across devices. The browser copy is only used when the profile
 * has no daily_goal field (mock sign-in, or the migration is not applied yet).
 */
export function useDailyGoal(): [number, (goal: number) => Promise<void>] {
  const { profile, saveDailyGoal } = useAuth();
  const local = useSyncExternalStore(subscribe, read);
  const stored = profile?.daily_goal;
  const goal = stored === undefined ? local : stored ?? DEFAULT_DAILY_GOAL;
  const save = useCallback((value: number) => {
    saveLocal(value);
    return saveDailyGoal(value);
  }, [saveDailyGoal]);
  return [goal, save];
}
