import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Curriculum, LevelMeta } from '../content-loader';
import { MOCK_ACCESS_TOKEN } from '../mock-auth';
import { getProgressSnapshot, onLevelFirstPassed, saveProgress, subscribeProgress } from '../progress';
import type { ProgressRow } from '../progress';
import { activityWeeks, badgesFor, dayStreak, longestStreak, orderedCoreLevels, passedToday, rankFor, resumeLevel, totalXp } from '../engagement';

const now = new Date(2026, 11, 24, 12); // a Thursday
const row = (id: string, daysAgo: number, hints = 0): ProgressRow => ({
  level_id: id, status: 'passed', attempts: 1, hints_used: hints, time_spent_sec: 0,
  passed_at: new Date(2026, 11, 24 - daysAgo, 9).toISOString(),
});
const level = (id: string, module: string, order: number, difficulty = 1) => ({ id, module, order, difficulty }) as LevelMeta;
const curriculum: Curriculum = { version: '1', phases: [{ id: 0, title: 'P', weeks: [{ week: 1, title: 'W', modules: ['b', 'a'] }] }] };
const levels = [level('a1', 'a', 1), level('b2', 'b', 2), level('b1', 'b', 1), level('b99', 'b', 99, 3)];

describe('streaks and daily activity', () => {
  it('keeps a streak alive until the end of the next day', () => {
    expect(dayStreak([row('x', 1), row('y', 2)], now)).toBe(2);
    expect(dayStreak([row('x', 0), row('y', 1), row('z', 3)], now)).toBe(2);
    expect(dayStreak([row('x', 2)], now)).toBe(0);
  });
  it('finds the longest past run', () => {
    expect(longestStreak([row('a', 20), row('b', 21), row('c', 22), row('d', 0)])).toBe(3);
    expect(longestStreak([])).toBe(0);
  });
  it('counts today and lays out Monday-first weeks', () => {
    const rows = [row('x', 0), row('y', 0), row('z', 1)];
    expect(passedToday(rows, now)).toBe(2);
    const weeks = activityWeeks(rows, 3, now);
    expect(weeks).toHaveLength(3);
    expect(weeks[2]![0]!.date.getDay()).toBe(1);
    expect(weeks[2]![3]!.count).toBe(2);
    expect(weeks[2]!.map((day) => day.future)).toEqual([false, false, false, false, true, true, true]);
  });
});

describe('course order and resume', () => {
  const ordered = orderedCoreLevels(levels, curriculum);
  it('follows curriculum order and leaves out optional levels', () => {
    expect(ordered.map((item) => item.id)).toEqual(['b1', 'b2', 'a1']);
  });
  it('resumes the unfinished level, then moves forward, then wraps', () => {
    expect(resumeLevel(ordered, levels, new Set(), 'b2')?.id).toBe('b2');
    expect(resumeLevel(ordered, levels, new Set(['b2']), 'b2')?.id).toBe('a1');
    expect(resumeLevel(ordered, levels, new Set(['a1']), 'a1')?.id).toBe('b1');
    expect(resumeLevel(ordered, levels, new Set(['a1', 'b1', 'b2']), null)).toBeUndefined();
  });
});

describe('XP, ranks and badges', () => {
  it('adds XP by difficulty', () => {
    expect(totalXp(levels, new Set(['b1', 'b99']))).toBe(80);
  });
  it('reports the distance to the next rank', () => {
    expect(rankFor(0)).toMatchObject({ number: 1, toNext: 150, percent: 0 });
    expect(rankFor(150)).toMatchObject({ name: 'Apprentice', percent: 0 });
    expect(rankFor(99999)).toMatchObject({ next: null, percent: 100 });
  });
  it('awards badges from progress', () => {
    const earned = badgesFor([row('b1', 0), row('b2', 1)], levels, curriculum).filter((item) => item.earned).map((item) => item.id);
    expect(earned).toEqual(['first', 'topic']);
  });
});

describe('live progress', () => {
  beforeEach(() => localStorage.clear());
  const update = (status: 'passed' | 'in_progress') => saveProgress(MOCK_ACCESS_TOKEN, { level_id: 'b1', status, attempts: 1, hints_used: 0, time_spent_sec: 1 });

  it('announces a first pass once, and never for replays', async () => {
    const passed = vi.fn();
    const stop = onLevelFirstPassed(passed);
    await update('in_progress');
    expect(passed).not.toHaveBeenCalled();
    await update('passed');
    await update('passed');
    stop();
    expect(passed.mock.calls).toEqual([['b1']]);
  });
  it('notifies subscribers and keeps a stable snapshot between changes', async () => {
    const changed = vi.fn();
    const stop = subscribeProgress(changed);
    const before = getProgressSnapshot();
    expect(getProgressSnapshot()).toBe(before);
    await update('passed');
    stop();
    expect(changed).toHaveBeenCalled();
    expect(getProgressSnapshot()).toHaveLength(1);
  });
});
