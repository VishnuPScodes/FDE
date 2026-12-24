import type { Curriculum, LevelMeta } from './content-loader';
import type { ProgressRow } from './progress';

/** Real-world levels (order ≥ 90) are optional extras, outside course completion. */
export const isCoreLevel = (level: Pick<LevelMeta, 'order'>): boolean => level.order < 90;

// ─── Course order ────────────────────────────────────────────────────────────

export function moduleOrderOf(curriculum: Curriculum | null): string[] {
  return curriculum?.phases.flatMap((phase) => phase.weeks.flatMap((week) => week.modules)) ?? [];
}

export function orderedCoreLevels(levels: LevelMeta[], curriculum: Curriculum | null): LevelMeta[] {
  const position = new Map(moduleOrderOf(curriculum).map((id, index) => [id, index]));
  const rank = (level: LevelMeta) => position.get(level.module) ?? Number.MAX_SAFE_INTEGER;
  return levels.filter(isCoreLevel).sort((a, b) => rank(a) - rank(b) || a.order - b.order);
}

/** The level to continue with: the last one opened if unfinished, else the first unfinished one after it. */
export function resumeLevel(ordered: LevelMeta[], levels: LevelMeta[], passed: ReadonlySet<string>, lastLevelId: string | null): LevelMeta | undefined {
  const last = lastLevelId ? levels.find((level) => level.id === lastLevelId) : undefined;
  if (last && !passed.has(last.id)) return last;
  const start = last ? ordered.findIndex((level) => level.id === last.id) + 1 : 0;
  return ordered.slice(start).find((level) => !passed.has(level.id)) ?? ordered.find((level) => !passed.has(level.id));
}

export function readLastLevelId(): string | null {
  try { return localStorage.getItem('fde-last-level'); } catch { return null; }
}

// ─── XP and ranks ────────────────────────────────────────────────────────────
// XP depends only on difficulty, so replaying a level never changes the total.

export function levelXp(level: Pick<LevelMeta, 'difficulty'>): number {
  return 20 + level.difficulty * 10;
}

export function totalXp(levels: LevelMeta[], passed: ReadonlySet<string>): number {
  return levels.reduce((sum, level) => passed.has(level.id) ? sum + levelXp(level) : sum, 0);
}

const RANKS = [
  { name: 'Newcomer', at: 0 },
  { name: 'Apprentice', at: 150 },
  { name: 'Builder', at: 500 },
  { name: 'Integrator', at: 1200 },
  { name: 'Engineer', at: 2500 },
  { name: 'Deployer', at: 5000 },
  { name: 'Field Lead', at: 9000 },
  { name: 'Forward Deployed Engineer', at: 14000 },
];

export interface Rank { name: string; number: number; next: string | null; toNext: number; percent: number }

export function rankFor(xp: number): Rank {
  let index = 0;
  RANKS.forEach((rank, i) => { if (xp >= rank.at) index = i; });
  const current = RANKS[index]!;
  const next = RANKS[index + 1];
  if (!next) return { name: current.name, number: index + 1, next: null, toNext: 0, percent: 100 };
  return {
    name: current.name,
    number: index + 1,
    next: next.name,
    toNext: next.at - xp,
    percent: Math.round(((xp - current.at) / (next.at - current.at)) * 100),
  };
}

// ─── Daily activity ──────────────────────────────────────────────────────────

export const DAILY_GOALS = [1, 2, 3, 5];
export const DEFAULT_DAILY_GOAL = 2;

/** Levels first passed on each local calendar day, keyed by Date#toDateString. */
export function passesByDay(rows: ProgressRow[]): Map<string, number> {
  const days = new Map<string, number>();
  for (const row of rows) {
    if (!row.passed_at) continue;
    const key = new Date(row.passed_at).toDateString();
    days.set(key, (days.get(key) ?? 0) + 1);
  }
  return days;
}

export function passedToday(rows: ProgressRow[], now = new Date()): number {
  return passesByDay(rows).get(now.toDateString()) ?? 0;
}

/** Consecutive days (ending today or yesterday) with at least one pass. */
export function dayStreak(rows: ProgressRow[], now = new Date()): number {
  const days = passesByDay(rows);
  const cursor = new Date(now);
  if (!days.has(cursor.toDateString())) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(cursor.toDateString())) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

/** Longest run of active days ever, so streak badges are never taken away. */
export function longestStreak(rows: ProgressRow[]): number {
  const days = passesByDay(rows);
  let best = 0;
  for (const key of days.keys()) {
    const cursor = new Date(key);
    cursor.setDate(cursor.getDate() - 1);
    if (days.has(cursor.toDateString())) continue; // not the start of a run
    let length = 0;
    cursor.setDate(cursor.getDate() + 1);
    while (days.has(cursor.toDateString())) {
      length += 1;
      cursor.setDate(cursor.getDate() + 1);
    }
    best = Math.max(best, length);
  }
  return best;
}

export interface ActivityDay { date: Date; count: number; future: boolean }

/** Whole weeks (Monday first) ending with the current week, oldest first. */
export function activityWeeks(rows: ProgressRow[], weeks: number, now = new Date()): ActivityDay[][] {
  const days = passesByDay(rows);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const start = new Date(today);
  start.setDate(start.getDate() - ((today.getDay() + 6) % 7) - (weeks - 1) * 7);
  return Array.from({ length: weeks }, (_, week) => Array.from({ length: 7 }, (__, day) => {
    const date = new Date(start);
    date.setDate(start.getDate() + week * 7 + day);
    return { date, count: days.get(date.toDateString()) ?? 0, future: date > today };
  }));
}

// ─── Badges ──────────────────────────────────────────────────────────────────

export interface Badge { id: string; icon: string; name: string; description: string; value: number; target: number; earned: boolean }

export function badgesFor(rows: ProgressRow[], levels: LevelMeta[], curriculum: Curriculum | null): Badge[] {
  const passedRows = rows.filter((row) => row.status === 'passed');
  const passed = new Set(passedRows.map((row) => row.level_id));
  const core = levels.filter(isCoreLevel);
  const complete = (modules: string[]) => {
    const own = core.filter((level) => modules.includes(level.module));
    return own.length > 0 && own.every((level) => passed.has(level.id));
  };
  const topics = moduleOrderOf(curriculum).filter((id) => complete([id])).length;
  const phases = (curriculum?.phases ?? []).filter((phase) => complete(phase.weeks.flatMap((week) => week.modules))).length;
  const streak = longestStreak(rows);
  const noHints = passedRows.filter((row) => row.hints_used === 0).length;
  const badge = (id: string, icon: string, name: string, description: string, value: number, target: number): Badge =>
    ({ id, icon, name, description, value: Math.min(value, target), target, earned: value >= target });
  return [
    badge('first', '🌱', 'First step', 'Pass your first level', passed.size, 1),
    badge('streak-3', '🔥', 'Warming up', 'Learn 3 days in a row', streak, 3),
    badge('levels-10', '🧱', 'Solid start', 'Pass 10 levels', passed.size, 10),
    badge('no-hints-10', '🧠', 'On your own', 'Pass 10 levels without hints', noHints, 10),
    badge('topic', '🎓', 'Topic complete', 'Finish every level in a topic', topics, 1),
    badge('streak-7', '⚡', 'Full week', 'Learn 7 days in a row', streak, 7),
    badge('levels-50', '🛠️', 'Craftsperson', 'Pass 50 levels', passed.size, 50),
    badge('phase', '🏔️', 'Phase complete', 'Finish a whole phase', phases, 1),
    badge('levels-150', '🚀', 'In orbit', 'Pass 150 levels', passed.size, 150),
    badge('streak-30', '💎', 'Unstoppable', 'Learn 30 days in a row', streak, 30),
  ];
}
