import type { LevelMeta } from './content-loader';

/** A few levels in a row that solve one customer's problem. Content: content/missions/week-NN.yaml. */
export interface Mission {
  id: string;
  module: string;
  title: string;
  customer: string;
  problem: string;
  /** What the customer says once every level is passed. */
  reply: string;
  levels: string[];
  /** The last mission of a topic, which uses everything in it. */
  finale?: boolean;
}

function isMission(value: unknown): value is Mission {
  if (!value || typeof value !== 'object') return false;
  const mission = value as Record<string, unknown>;
  return ['id', 'module', 'title', 'customer', 'problem', 'reply'].every((key) => typeof mission[key] === 'string')
    && Array.isArray(mission.levels) && mission.levels.length > 0 && mission.levels.every((id) => typeof id === 'string');
}

/** Drops anything malformed, so one bad entry never takes a page down. */
export function parseMissions(raw: unknown): Mission[] {
  return Array.isArray(raw) ? raw.filter(isMission) : [];
}

let cache: Promise<Mission[]> | null = null;

export function loadMissions(): Promise<Mission[]> {
  cache ??= import('virtual:missions').then((module) => parseMissions(module.default)).catch(() => {
    cache = null; // try again on the next page
    return [];
  });
  return cache;
}

export function missionFor(levelId: string, missions: Mission[]): Mission | undefined {
  return missions.find((mission) => mission.levels.includes(levelId));
}

export interface MissionGroup {
  /** Missing for levels that no mission covers yet. */
  mission?: Mission;
  levels: LevelMeta[];
}

/** One topic's levels, in the order given, split into its missions. No level is ever left out. */
export function groupByMission(levels: LevelMeta[], missions: Mission[]): MissionGroup[] {
  const groups: MissionGroup[] = [];
  for (const level of levels) {
    const mission = missionFor(level.id, missions);
    const last = groups[groups.length - 1];
    if (last && last.mission === mission) last.levels.push(level);
    else groups.push({ mission, levels: [level] });
  }
  return groups;
}

/** Missions with every level passed. */
export function finishedMissions(missions: Mission[], passed: ReadonlySet<string>): Mission[] {
  return missions.filter((mission) => mission.levels.every((id) => passed.has(id)));
}
