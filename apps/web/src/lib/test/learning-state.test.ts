import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  EMPTY_LEARNING_STATE, addDays, adoptGuestLearningState, getLearningSnapshot, localDay, mergeLearningState, parseLearningState,
  reviewMinutes, saveLearningLocally, serializeLearningState, setLearningOwner, subscribeLearning, withCheckpoint, withReview,
} from '../learning-state';
import type { LearningState } from '../learning-state';

const now = new Date(2026, 11, 31, 23, 30);
const state = (part: Partial<LearningState>): LearningState => ({ ...EMPTY_LEARNING_STATE, ...part });

describe('local days', () => {
  it('uses the learner’s date, not UTC', () => {
    expect(localDay(new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05');
    expect(localDay(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-10-20', 35)).toBe('2026-11-24');
  });
});

describe('parseLearningState', () => {
  it('returns empty state for anything that is not state', () => {
    for (const value of [undefined, null, 'x', 4, [], [1], { days: [], reviews: 'x', checkpoints: null }]) expect(parseLearningState(value)).toEqual(EMPTY_LEARNING_STATE);
  });
  it('keeps the good entries and drops the rest', () => {
    expect(parseLearningState({
      days: { '2026-12-25': 3, '2026-02-30': 3, today: 3, '2026-12-24': -1, '2026-12-23': 'x' },
      reviews: { a: { box: 2, due: '2026-12-25' }, b: { box: 9, due: '2026-12-25' }, c: { box: 0, due: '2026-12-25' }, d: { box: 1, due: 'soon' }, e: null },
      checkpoints: { l: ['One', 'One', 4, ''], m: [], n: 'One' },
    })).toEqual({ days: { '2026-12-25': 3 }, reviews: { a: { box: 2, due: '2026-12-25' }, b: { box: 5, due: '2026-12-25' } }, checkpoints: { l: ['One'] } });
  });
});

describe('merging two devices', () => {
  const a = state({ days: { '2026-12-24': 5, '2026-12-25': 3 }, reviews: { q1: { box: 1, due: '2026-12-26' }, q2: { box: 3, due: '2026-12-20' }, q3: { box: 2, due: '2026-12-26' } }, checkpoints: { l: ['One'], m: ['A'] } });
  const b = state({ days: { '2026-12-25': 10 }, reviews: { q1: { box: 4, due: '2026-12-25' }, q3: { box: 1, due: '2026-12-26' }, q4: { box: 1, due: '2026-12-26' } }, checkpoints: { l: ['Two', 'One'] } });
  it('keeps the most minutes per day, the latest answer and every checkpoint', () => {
    const merged = mergeLearningState(a, b);
    expect(merged.days).toEqual({ '2026-12-24': 5, '2026-12-25': 10 });
    expect(merged.reviews).toEqual({ q1: { box: 1, due: '2026-12-26' }, q2: { box: 3, due: '2026-12-20' }, q3: { box: 1, due: '2026-12-26' }, q4: { box: 1, due: '2026-12-26' } });
    expect(merged.checkpoints).toEqual({ l: ['One', 'Two'], m: ['A'] });
  });
  it('gives the same result in any order, and when repeated', () => {
    const merged = serializeLearningState(mergeLearningState(a, b));
    expect(serializeLearningState(mergeLearningState(b, a))).toBe(merged);
    expect(serializeLearningState(mergeLearningState(mergeLearningState(a, b), b))).toBe(merged);
  });
});

describe('answers and checkpoints', () => {
  it('moves a question through 1, 3, 7, 16 and 35 days, and stays there', () => {
    let current = EMPTY_LEARNING_STATE;
    let day = new Date(2026, 0, 30, 12);
    const gaps = Array.from({ length: 6 }, () => {
      current = withReview(current, [{ id: 'q', correct: true }], day);
      const due = current.reviews.q!.due;
      const gap = Math.round((Date.parse(due) - Date.parse(localDay(day))) / 86_400_000);
      day = new Date(`${due}T12:00:00`);
      return gap;
    });
    expect(gaps).toEqual([1, 3, 7, 16, 35, 35]);
  });
  it('sends a missed question back to one day', () => {
    const next = withReview(state({ reviews: { q: { box: 4, due: '2026-12-31' } } }), [{ id: 'q', correct: false }], now);
    expect(next.reviews.q).toEqual({ box: 1, due: '2027-01-01' });
  });
  it('ignores answers to questions that are not due, so nothing counts twice', () => {
    const once = withReview(EMPTY_LEARNING_STATE, [{ id: 'q', correct: true }], now);
    expect(once.days).toEqual({ '2026-12-31': 1 });
    expect(withReview(once, [{ id: 'q', correct: true }], now)).toBe(once);
    expect(withReview(once, [], now)).toBe(once);
  });
  it('earns up to 3 minutes a review', () => {
    expect([0, 1, 2, 3, 4, 5, 9].map(reviewMinutes)).toEqual([0, 1, 1, 2, 2, 3, 3]);
  });
  it('counts a checkpoint once', () => {
    const once = withCheckpoint(EMPTY_LEARNING_STATE, 'l', 'One', 10, now);
    expect(once).toEqual(state({ days: { '2026-12-31': 10 }, checkpoints: { l: ['One'] } }));
    expect(withCheckpoint(once, 'l', 'One', 10, now)).toBe(once);
  });
});

describe('one copy per learner', () => {
  beforeEach(() => { localStorage.clear(); setLearningOwner(null); });

  it('never shows one account the other’s state', () => {
    setLearningOwner('ann');
    saveLearningLocally(state({ days: { '2026-12-25': 3 } }));
    setLearningOwner('bo');
    expect(getLearningSnapshot()).toEqual(EMPTY_LEARNING_STATE);
    setLearningOwner('ann');
    expect(getLearningSnapshot().days).toEqual({ '2026-12-25': 3 });
  });
  it('moves guest state into the account once, on top of what is there', () => {
    saveLearningLocally(state({ days: { '2026-12-25': 3 }, checkpoints: { l: ['One'] } }));
    setLearningOwner('ann');
    saveLearningLocally(state({ days: { '2026-12-24': 5 } }));
    adoptGuestLearningState('ann');
    expect(getLearningSnapshot()).toEqual(state({ days: { '2026-12-24': 5, '2026-12-25': 3 }, checkpoints: { l: ['One'] } }));
    setLearningOwner('bo');
    adoptGuestLearningState('bo');
    expect(getLearningSnapshot()).toEqual(EMPTY_LEARNING_STATE);
  });
  it('keeps a stable snapshot, reports changes and survives broken storage', () => {
    const changed = vi.fn();
    const stop = subscribeLearning(changed);
    expect(getLearningSnapshot()).toBe(getLearningSnapshot());
    localStorage.setItem('fde-learning:v1:guest', '{oops');
    expect(getLearningSnapshot()).toEqual(EMPTY_LEARNING_STATE);
    saveLearningLocally(state({ days: { '2026-12-25': 1 } }));
    expect(changed).toHaveBeenCalledTimes(1);
    stop();
  });
});
