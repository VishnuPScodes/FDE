import type { CurriculumPhase, LevelMeta } from './content-loader';
import { isCoreLevel, rankFor, totalXp } from './engagement';
import type { Rank } from './engagement';
import type { LearningState } from './learning-state';
import { missionFor } from './missions';
import type { Mission } from './missions';

/** What a first pass finished besides the level itself. */
export interface Moment {
  mission?: Mission;
  topic: boolean;
  /** The phase whose last core level this was. */
  phase?: Pick<CurriculumPhase, 'id' | 'title'>;
  rank?: Rank;
  /** Days in a row, when that is a whole number of weeks. */
  streak?: number;
}

interface Situation {
  level: LevelMeta;
  levels: LevelMeta[];
  phases: CurriculumPhase[];
  /** Passed levels, this one included. */
  passed: ReadonlySet<string>;
  missions: Mission[];
  state: LearningState;
  streak: number;
  /** This streak length was celebrated before. */
  streakSeen: boolean;
}

/** The moment to celebrate after a first pass, or null when the green bar is enough. */
export function momentFor({ level, levels, phases, passed, missions, state, streak, streakSeen }: Situation): Moment | null {
  const mission = missionFor(level.id, missions);
  const missionDone = mission?.levels.every((id) => passed.has(id)) ? mission : undefined;
  const core = levels.filter((item) => item.module === level.module && isCoreLevel(item));
  const topic = isCoreLevel(level) && core.length > 0 && core.every((item) => passed.has(item.id));

  const own = topic ? phases.find((item) => item.weeks.some((week) => week.modules.includes(level.module))) : undefined;
  const modules = new Set(own?.weeks.flatMap((week) => week.modules));
  const phaseDone = levels.every((item) => !modules.has(item.module) || !isCoreLevel(item) || passed.has(item.id));

  const before = new Set(passed);
  before.delete(level.id);
  const checkpoints = Object.fromEntries(Object.entries(state.checkpoints).filter(([id]) => id !== level.id));
  const rank = rankFor(totalXp(levels, passed, state));
  const rankedUp = rank.number > rankFor(totalXp(levels, before, { ...state, checkpoints })).number;
  const weeks = streak > 0 && streak % 7 === 0 && !streakSeen;

  if (!missionDone && !topic && !rankedUp && !weeks) return null;
  return { mission: missionDone, topic, phase: own && phaseDone ? { id: own.id, title: own.title } : undefined, rank: rankedUp ? rank : undefined, streak: weeks ? streak : undefined };
}

/** Topics, ranks and full weeks get confetti; a mission alone gets the customer's reply. */
export const isBigMoment = (moment: Moment): boolean => moment.topic || moment.rank !== undefined || moment.streak !== undefined;

const streakKey = (owner: string) => `fde-streak-celebrated:${owner}`;

export function streakWasCelebrated(owner: string, today: string): boolean {
  try { return localStorage.getItem(streakKey(owner)) === today; } catch { return false; }
}

export function rememberStreakCelebrated(owner: string, today: string): void {
  try { localStorage.setItem(streakKey(owner), today); } catch { /* storage blocked */ }
}
