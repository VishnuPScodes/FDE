import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadAllLevels } from '../content-loader';
import type { Curriculum, LevelMeta } from '../content-loader';
import { MOCK_ACCESS_TOKEN } from '../mock-auth';
import { getProgressSnapshot, onLevelFirstPassed, saveProgress, subscribeProgress } from '../progress';
import type { ProgressRow } from '../progress';
import { DAILY_GOALS, GOAL_MINUTES, activityWeeks, badgesFor, dayStreak, levelXp, longestStreak, minutesToday, orderedCoreLevels, passedToday, rankFor, resumeLevel, streakInfo, totalXp } from '../engagement';
import { EMPTY_LEARNING_STATE, localDay } from '../learning-state';
import type { LearningState } from '../learning-state';

const now = new Date(2026, 11, 24, 12); // a Thursday
const row = (id: string, daysAgo: number, hints = 0): ProgressRow => ({
  level_id: id, status: 'passed', attempts: 1, hints_used: hints, time_spent_sec: 0,
  passed_at: new Date(2026, 11, 24 - daysAgo, 9).toISOString(),
});
const level = (id: string, module: string, order: number, difficulty = 1) => ({ id, module, order, difficulty, estimated_minutes: 5 }) as LevelMeta;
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

/** State with learning on these local days. */
const learned = (...days: string[]): LearningState => ({ ...EMPTY_LEARNING_STATE, days: Object.fromEntries(days.map((day) => [day, 3])) });
/** `count` local days in a row, starting on this one. */
const run = (year: number, month: number, day: number, count: number) => Array.from({ length: count }, (_, i) => localDay(new Date(year, month - 1, day + i, 12)));

describe('streaks with rest days', () => {
  it('counts a pass, a review and a checkpoint day alike, and each day once', () => {
    const info = streakInfo([row('x', 0), row('y', 1)], learned('2026-12-24', '2026-12-22', '2026-12-23'), now);
    expect(info).toMatchObject({ current: 3, longest: 3, totalDays: 3, activeToday: true, restDays: 0 });
  });
  it('is all zeros with no history', () => {
    expect(streakInfo([], EMPTY_LEARNING_STATE, now)).toEqual({ current: 0, longest: 0, restDays: 0, totalDays: 0, activeToday: false, rested: new Set() });
  });
  it('does not treat today as missed before it is over', () => {
    expect(streakInfo([], learned(...run(2026, 12, 19, 5)), now)).toMatchObject({ current: 5, restDays: 1, activeToday: false, rested: new Set() });
  });
  it('ends the streak on a missed day after four active days, but not after five', () => {
    expect(streakInfo([], learned(...run(2026, 12, 19, 4)), now)).toMatchObject({ current: 0, longest: 4, totalDays: 4 });
    expect(streakInfo([], learned(...run(2026, 12, 18, 5)), now)).toMatchObject({ current: 5, restDays: 0, rested: new Set(['2026-12-23']) });
  });
  it('holds at most two rest days, and a longer gap ends the streak', () => {
    const twenty = run(2026, 12, 1, 20);
    expect(streakInfo([], learned(...twenty), new Date(2026, 11, 20, 12)).restDays).toBe(2);
    expect(streakInfo([], learned(...twenty), new Date(2026, 11, 23, 12))).toMatchObject({ current: 20, restDays: 0 });
    expect(streakInfo([], learned(...twenty), now)).toMatchObject({ current: 0, longest: 20, restDays: 0, totalDays: 20 });
  });
  it('earns a new rest day only after five more active days', () => {
    const days = [...run(2026, 12, 1, 5), ...run(2026, 12, 7, 4)];
    expect(streakInfo([], learned(...days), new Date(2026, 11, 10, 12))).toMatchObject({ current: 9, restDays: 0 });
    expect(streakInfo([], learned(...days), new Date(2026, 11, 12, 12))).toMatchObject({ current: 0, longest: 9 });
  });
  it('rests across a month end, a year end and a leap day', () => {
    expect([...streakInfo([], learned(...run(2026, 11, 26, 5), '2026-12-02'), new Date(2026, 11, 2)).rested]).toEqual(['2026-12-01']);
    expect(streakInfo([], learned(...run(2026, 12, 21, 10), '2027-01-02'), new Date(2027, 0, 2))).toMatchObject({ current: 11, rested: new Set(['2026-12-31', '2027-01-01']) });
    expect([...streakInfo([], learned(...run(2028, 2, 24, 5), '2028-03-01'), new Date(2028, 2, 1)).rested]).toEqual(['2028-02-29']);
  });
  it('survives a gap of years and ignores days in the future', () => {
    expect(streakInfo([], learned(...run(2016, 1, 1, 12), '2026-12-24', '2026-12-30'), now)).toMatchObject({ current: 1, longest: 12, totalDays: 13 });
  });
  it('never makes the longest streak shorter than the old rule did, or shorter for learning more', () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      let value = seed;
      const random = () => { value = (value * 48271) % 2147483647; return value / 2147483647; };
      const agos = Array.from({ length: 60 }, (_, i) => i).filter(() => random() < 0.7);
      const rows = agos.map((ago) => row(`l${ago}`, ago));
      const longest = streakInfo(rows, EMPTY_LEARNING_STATE, now).longest;
      expect(longest).toBeGreaterThanOrEqual(longestStreak(rows));
      const extra = localDay(new Date(2026, 11, 24 - Math.floor(random() * 60), 12));
      expect(streakInfo(rows, learned(extra), now).longest).toBeGreaterThanOrEqual(longest);
    }
  });
});

describe('clock changes', () => {
  const zone = process.env.TZ;
  afterEach(() => { if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone; });
  it.each([['America/New_York', 3, 8], ['America/New_York', 11, 1], ['Europe/London', 3, 29], ['America/Santiago', 9, 6], ['Asia/Kolkata', 3, 8]])('keeps streaks whole in %s around %i/%i', (tz, month, day) => {
    process.env.TZ = tz;
    const passes = Array.from({ length: 7 }, (_, i) => ({ ...row(`l${i}`, 0), passed_at: new Date(2026, month - 1, day - 3 + i, i % 2 ? 0 : 23, i % 2 ? 5 : 55).toISOString() }));
    const end = new Date(2026, month - 1, day + 3, 23, 58);
    expect(streakInfo(passes, EMPTY_LEARNING_STATE, end)).toMatchObject({ current: 7, totalDays: 7, activeToday: true });
    const gap = passes.filter((_, i) => i !== 5);
    expect([...streakInfo(gap, EMPTY_LEARNING_STATE, end).rested]).toEqual([localDay(new Date(2026, month - 1, day + 2, 12))]);
  });
});

describe('goals in minutes', () => {
  const long = { ...level('long', 'a', 5), estimated_minutes: 25, checkpoints: [{ title: 'One', minutes: 10 }, { title: 'Two', minutes: 15 }] } as LevelMeta;
  it('has minutes for every stored goal code', () => {
    expect(DAILY_GOALS.map((code) => GOAL_MINUTES[code])).toEqual([5, 10, 20, 30]);
  });
  it('adds today’s passes to review and checkpoint minutes', () => {
    expect(minutesToday([row('a1', 0), row('b1', 1), row('gone', 0)], levels, learned('2026-12-24', '2026-12-23'), now)).toBe(8);
    expect(minutesToday([], levels, EMPTY_LEARNING_STATE, now)).toBe(0);
  });
  it('does not count a checkpoint again when its level passes', () => {
    const state = { ...EMPTY_LEARNING_STATE, checkpoints: { long: ['One'] } };
    expect(minutesToday([row('long', 0)], [long], { ...state, days: { '2026-12-24': 10 } }, now)).toBe(25);
    expect(minutesToday([row('long', 0)], [long], { ...state, days: { '2026-12-23': 10 } }, now)).toBe(15);
  });
  it('pays a checkpoint’s share of XP until the level passes', () => {
    const at = (...titles: string[]) => totalXp([long], new Set(), { ...EMPTY_LEARNING_STATE, checkpoints: { long: titles } });
    expect([at(), at('One'), at('One', 'Two'), at('Renamed')]).toEqual([0, 28, 70, 0]);
    expect(totalXp([long], new Set(['long']), { ...EMPTY_LEARNING_STATE, checkpoints: { long: ['One'] } })).toBe(70);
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
  it('pays for minutes, but never less than difficulty alone', () => {
    expect(levelXp({ difficulty: 1, estimated_minutes: 3 })).toBe(30);
    expect(levelXp({ difficulty: 3, estimated_minutes: 25 })).toBe(70);
  });
  it('demotes nobody: the same passes never rank lower than before', async () => {
    const all = await loadAllLevels();
    const max = all.reduce((sum, item) => sum + 2 + item.difficulty, 0); // old XP, in tens
    // The lowest new total any set of passes with a given old total can have.
    const lowest = new Array<number>(max + 1).fill(Infinity);
    lowest[0] = 0;
    for (const item of all) {
      const old = 2 + item.difficulty;
      for (let total = max; total >= old; total -= 1) lowest[total] = Math.min(lowest[total]!, lowest[total - old]! + levelXp(item));
    }
    [150, 500, 1200, 2500, 5000, 9000, 14000].forEach((threshold, index) => {
      expect(rankFor(Math.min(...lowest.slice(threshold / 10))).number).toBeGreaterThanOrEqual(index + 2);
    });
  });
  it('counts review days for streak badges', () => {
    const streakBadge = (state?: LearningState) => badgesFor([row('b1', 0), row('b2', 1)], levels, curriculum, state).find((item) => item.id === 'streak-3')!.earned;
    expect(streakBadge()).toBe(false);
    expect(streakBadge(learned('2026-12-22'))).toBe(true);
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
