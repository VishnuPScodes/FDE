import { describe, expect, it } from 'vitest';
import { isCoreLevel, orderedCoreLevels } from '../engagement';
import { loadAllLevels, loadCurriculum } from '../content-loader';
import type { LevelMeta } from '../content-loader';
import { finishedMissions, groupByMission, loadMissions, missionFor, parseMissions } from '../missions';
import type { Mission } from '../missions';

const mission = (id: string, levels: string[]): Mission => ({ id, module: 'm', title: id, customer: 'Meera', problem: 'p', reply: 'r', levels });
const level = (id: string) => ({ id, order: 1 }) as LevelMeta;

describe('missions', () => {
  it('drops malformed entries', () => {
    const good = mission('a', ['1']);
    expect(parseMissions([good, null, { id: 'x' }, { ...good, levels: [] }, { ...good, levels: [3] }])).toEqual([good]);
    expect(parseMissions(undefined)).toEqual([]);
  });

  it('groups levels and keeps the ones no mission covers', () => {
    const missions = [mission('a', ['1', '2']), mission('b', ['4'])];
    const groups = groupByMission(['1', '2', '3', '4'].map(level), missions);
    expect(groups.map((group) => [group.mission?.id, group.levels.map((item) => item.id)])).toEqual([['a', ['1', '2']], [undefined, ['3']], ['b', ['4']]]);
    expect(groupByMission([level('1')], [])).toEqual([{ mission: undefined, levels: [level('1')] }]);
    expect(missionFor('4', missions)?.id).toBe('b');
    expect(missionFor('9', missions)).toBeUndefined();
  });

  it('counts a mission as finished only when every level is passed', () => {
    const missions = [mission('a', ['1', '2']), mission('b', ['4'])];
    expect(finishedMissions(missions, new Set(['1', '4'])).map((item) => item.id)).toEqual(['b']);
  });
});

describe('mission content', async () => {
  const [missions, levels, curriculum] = await Promise.all([loadMissions(), loadAllLevels(), loadCurriculum()]);
  const ordered = orderedCoreLevels(levels, curriculum);
  const weekOf = (item: Mission) => Number(/^w(\d+)-/.exec(item.id)?.[1]);
  const weeks = [...new Set(missions.map(weekOf))].sort((a, b) => a - b);

  it('has unique ids', () => {
    expect(new Set(missions.map((item) => item.id)).size).toBe(missions.length);
  });

  // Weeks still being written have no file, so only the published ones are checked.
  it.each(weeks)('week %i covers every core level once, in course order', (week) => {
    const own = missions.filter((item) => weekOf(item) === week);
    expect(own.flatMap((item) => item.levels)).toEqual(ordered.filter((item) => item.week === week).map((item) => item.id));
    for (const item of own) {
      const inTopic = own.filter((other) => other.module === item.module);
      expect(item.levels.every((id) => levels.some((found) => found.id === id && found.module === item.module && isCoreLevel(found))), item.id).toBe(true);
      expect(Boolean(item.finale), `${item.id} finale`).toBe(inTopic[inTopic.length - 1] === item);
    }
  });
});
