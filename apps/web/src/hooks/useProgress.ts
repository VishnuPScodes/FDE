import { useMemo, useSyncExternalStore } from 'react';
import { getProgressSnapshot, subscribeProgress } from '../lib/progress';
import type { ProgressRow } from '../lib/progress';

/** Live progress for this browser. AppLayout keeps it in sync with the server. */
export function useProgress(): { rows: ProgressRow[]; passed: ReadonlySet<string> } {
  const rows = useSyncExternalStore(subscribeProgress, getProgressSnapshot);
  const passed = useMemo(() => new Set(rows.filter((row) => row.status === 'passed').map((row) => row.level_id)), [rows]);
  return { rows, passed };
}
