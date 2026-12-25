import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { getLearningOwner, getLearningSnapshot, mergeLearningState, parseLearningState, saveLearningLocally, serializeLearningState, subscribeLearning, withCheckpoint, withReview } from '../lib/learning-state';
import type { LearningState } from '../lib/learning-state';

/** The last state sent, so several mounted hooks send a change once. */
let lastSent = '';

/**
 * Reviews, checkpoints and their minutes: this browser's copy merged with the
 * one on the profile. It is only sent to the profile when the profile has the
 * learning_state field (not for guests, or before the migration is applied).
 */
export function useLearningState(): {
  state: LearningState;
  recordCheckpoint: (levelId: string, title: string, minutes: number) => void;
  recordReview: (answers: { id: string; correct: boolean }[]) => void;
} {
  const { profile, saveLearningState } = useAuth();
  const local = useSyncExternalStore(subscribeLearning, getLearningSnapshot);
  const owner = useSyncExternalStore(subscribeLearning, getLearningOwner);
  // During a change of account the profile can still be the previous person's.
  const stored = profile?.id === owner ? profile.learning_state : undefined;
  const remote = useMemo(() => stored === undefined ? null : parseLearningState(stored), [stored]);
  const state = useMemo(() => remote ? mergeLearningState(remote, local) : local, [remote, local]);

  const send = useCallback((next: LearningState) => {
    if (!remote) return;
    const text = serializeLearningState(next);
    const sent = `${owner}\n${text}`;
    if (sent === lastSent || text === serializeLearningState(remote)) return;
    lastSent = sent;
    // The browser copy is kept. It is tried again with the next change, page or profile refresh, never in a loop.
    saveLearningState(next).catch(() => { if (lastSent === sent) lastSent = ''; });
  }, [owner, remote, saveLearningState]);

  useEffect(() => { send(state); }, [send, state]);

  const update = useCallback((change: (current: LearningState) => LearningState) => {
    const latest = getLearningSnapshot();
    const current = remote ? mergeLearningState(remote, latest) : latest;
    const next = change(current);
    if (next === current) return;
    saveLearningLocally(next);
    send(next);
  }, [remote, send]);

  const recordCheckpoint = useCallback((levelId: string, title: string, minutes: number) => update((current) => withCheckpoint(current, levelId, title, minutes)), [update]);
  const recordReview = useCallback((answers: { id: string; correct: boolean }[]) => update((current) => withReview(current, answers)), [update]);
  return { state, recordCheckpoint, recordReview };
}
