import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { getLocalProgress, getProgress, saveProgress } from '../lib/progress';
import type { ProgressRow } from '../lib/progress';

/** Attempts and time recorded when a level was passed, for the pass banner. */
export interface PassStats { attempts: number; timeSec: number }

/** One graded check, shown in a workspace results panel. */
export interface SubmissionCheckResult {
  kind: string;
  label: string;
  passed: boolean;
  actual: string;
  expected: string;
  feedback?: string;
}

interface Options {
  levelId: string;
  hintsUsed: number;
  onPassed: () => void;
}

/**
 * Shared submit/progress logic for level workspaces.
 *
 * - restores attempts and time spent from saved progress
 * - marks the level passed when it was already passed on another device
 * - records each submission (attempts, hints, time); guests keep it in this browser
 */
export function useLevelSubmission({ levelId, hintsUsed, onPassed }: Options) {
  const { session, user } = useAuth();
  const token = session?.access_token;
  const userId = user?.id;
  const startedAt = useRef(Date.now());
  const timeBase = useRef(0);
  const attemptsRef = useRef(0);
  const [attempts, setAttempts] = useState(0);
  const [status, setStatus] = useState('');
  const [results, setResults] = useState<SubmissionCheckResult[] | null>(null);
  const [passStats, setPassStats] = useState<PassStats | null>(null);

  useEffect(() => {
    startedAt.current = Date.now();
    timeBase.current = 0;
    attemptsRef.current = 0;
    setAttempts(0);
    setResults(null);
    setPassStats(null);
    setStatus('');
  }, [levelId, userId]);

  // Apart from the reset above: a new token arrives every hour and must not clear the results on screen.
  useEffect(() => {
    let active = true;
    const restore = (rows: ProgressRow[]) => {
      const row = rows.find((item) => item.level_id === levelId);
      if (!active || !row) return;
      // Never go backwards: an attempt may have been made while the server was answering.
      attemptsRef.current = Math.max(attemptsRef.current, row.attempts);
      setAttempts(attemptsRef.current);
      // Time from this visit may already be in the saved row; do not count it twice.
      const elapsed = Math.floor((Date.now() - startedAt.current) / 1000);
      if (row.time_spent_sec > timeBase.current + elapsed) timeBase.current = row.time_spent_sec;
      if (row.status === 'passed') onPassed();
    };
    restore(getLocalProgress());
    if (token) void getProgress(token).then(restore).catch(() => undefined);
    return () => {
      active = false;
    };
  }, [levelId, onPassed, token, userId]);

  /** Record graded results. Returns true when every check passed. */
  const submit = useCallback(
    async (checkResults: SubmissionCheckResult[]): Promise<boolean> => {
      const passed = checkResults.length > 0 && checkResults.every((check) => check.passed);
      attemptsRef.current += 1;
      setAttempts(attemptsRef.current);
      setResults(checkResults);
      const timeSpent = timeBase.current + Math.floor((Date.now() - startedAt.current) / 1000);
      setPassStats(passed ? { attempts: attemptsRef.current, timeSec: timeSpent } : null);
      if (passed) onPassed();
      try {
        await saveProgress(token ?? null, {
          level_id: levelId,
          status: passed ? 'passed' : 'in_progress',
          attempts: attemptsRef.current,
          hints_used: hintsUsed,
          time_spent_sec: timeSpent,
        });
        setStatus(token
          ? passed ? 'Level passed. Progress saved.' : 'Some checks need work. Attempt saved.'
          : passed ? 'Level passed. Saved in this browser.' : 'Some checks need work. Your work is saved in this browser.');
      } catch {
        setStatus(passed ? 'Level passed. It is saved on this device and will sync when you reconnect.' : 'Some checks need work. Your attempt will sync when you reconnect.');
      }
      return passed;
    },
    [hintsUsed, levelId, onPassed, token],
  );

  const clearResults = useCallback(() => { setResults(null); setPassStats(null); }, []);

  return { submit, attempts, status, results, passStats, clearResults, setStatus };
}
