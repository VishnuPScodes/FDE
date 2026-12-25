import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { PassStats } from '../../hooks/useLevelSubmission';
import type { GradedCheck } from '../../lib/explain';

/**
 * The link between a workspace and the level player. The workspace says what its
 * main action is and what came of it; the player shows both in its bottom bar, so
 * help always appears in one place whatever the level's tool.
 */
export interface WorkspaceState {
  /** The main button: "Run" where running is also checking, "Submit" where it is not. */
  label: string;
  busy: boolean;
  disabled: boolean;
  /** What is happening, for work that takes more than a moment. */
  busyText: string;
  results: GradedCheck[] | null;
  /** What the starting files pass on their own, so it is not counted as the learner's work. */
  given: GradedCheck[] | null;
  stats: PassStats | null;
  /** News from the workspace that is not a graded result. */
  status: string;
}

export interface WorkspaceActions {
  run: () => unknown;
  /** Stop work that takes too long. */
  stop?: () => void;
  /** Bring the cursor back after a failed try. */
  focus?: () => void;
  /** The reference solution, as text. */
  loadSolution?: () => Promise<string>;
}

interface StageValue {
  state: WorkspaceState | null;
  actions: { current: WorkspaceActions | null };
  resetWorkspace: (() => void) | null;
  publish: (state: WorkspaceState | null, actions: WorkspaceActions | null) => void;
  offerReset: (reset: (() => void) | null) => void;
}

const StageContext = createContext<StageValue | null>(null);

const same = (a: WorkspaceState | null, b: WorkspaceState | null) =>
  a === b || (a !== null && b !== null && (Object.keys(b) as (keyof WorkspaceState)[]).every((key) => a[key] === b[key]));

export function StageProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<WorkspaceState | null>(null);
  const [reset, setReset] = useState<{ run: () => void } | null>(null);
  const actions = useRef<WorkspaceActions | null>(null);
  const publish = useCallback((next: WorkspaceState | null, nextActions: WorkspaceActions | null) => {
    actions.current = nextActions;
    setState((current) => same(current, next) ? current : next);
  }, []);
  const offerReset = useCallback((run: (() => void) | null) => setReset(run && { run }), []);
  const value = useMemo(() => ({ state, actions, resetWorkspace: reset?.run ?? null, publish, offerReset }), [state, reset, publish, offerReset]);
  return <StageContext.Provider value={value}>{children}</StageContext.Provider>;
}

export function useStage(): StageValue {
  const stage = useContext(StageContext);
  if (!stage) throw new Error('Workspaces render inside a StageProvider.');
  return stage;
}

/** Called by every workspace, on every render, with its main action and latest results. */
export function useWorkspaceStage({ label = 'Submit', busy = false, disabled = false, busyText = '', results, given = null, stats = null, status = '', ...actions }: Partial<WorkspaceState> & Pick<WorkspaceState, 'results'> & WorkspaceActions): void {
  const { publish } = useStage();
  useEffect(() => { publish({ label, busy, disabled, busyText, results, given, stats, status }, actions); });
  useEffect(() => () => publish(null, null), [publish]);
}

/** Offer "Reset level" in the player's menu. */
export function useWorkspaceReset(reset: () => unknown): void {
  const { offerReset } = useStage();
  const latest = useRef(reset);
  useEffect(() => { latest.current = reset; });
  useEffect(() => {
    offerReset(() => { void latest.current(); });
    return () => offerReset(null);
  }, [offerReset]);
}
