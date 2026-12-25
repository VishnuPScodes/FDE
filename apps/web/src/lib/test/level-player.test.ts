import { beforeEach, describe, expect, it } from 'vitest';
import { finishedSteps, isGuidance } from '../checkpoints';
import type { LevelMeta } from '../content-loader';
import { explainResults } from '../explain';
import { EMPTY_LEARNING_STATE } from '../learning-state';
import { levelProgress, openingPlace, readPlace, savePlace, stepAfterStart } from '../level-steps';
import { isBigMoment, momentFor } from '../moments';

const fresh = { saved: null, passed: false, askStart: false, start: 'never' as const, cards: 4, lessonRead: false, hasQuestion: true };

describe('where a level opens', () => {
  beforeEach(() => localStorage.clear());

  it('reads first for beginners, and asks about the topic before that', () => {
    expect(openingPlace(fresh)).toEqual({ step: 'read', card: 0 });
    expect(openingPlace({ ...fresh, start: undefined, askStart: true }).step).toBe('start');
  });
  it('starts with the task when the learner knows the topic, read the lesson or passed the level', () => {
    expect(openingPlace({ ...fresh, start: 'some' }).step).toBe('build');
    expect(openingPlace({ ...fresh, start: 'real' }).step).toBe('build');
    expect(openingPlace({ ...fresh, lessonRead: true }).step).toBe('build');
    expect(openingPlace({ ...fresh, passed: true, saved: { step: 'read', card: 2 } }).step).toBe('build');
  });
  it('skips steps that have nothing to show', () => {
    expect(openingPlace({ ...fresh, cards: 0 }).step).toBe('check');
    expect(openingPlace({ ...fresh, cards: 0, hasQuestion: false }).step).toBe('build');
    expect(openingPlace({ ...fresh, hasQuestion: false, saved: { step: 'check', card: 0 } }).step).toBe('read');
    expect(stepAfterStart({ start: 'some', cards: 4, hasQuestion: true }).step).toBe('build');
  });
  it('comes back to the same card, even if the lesson got shorter', () => {
    savePlace('me', 'p0-w01-py-001', { step: 'read', card: 3 });
    expect(readPlace('someone-else', 'p0-w01-py-001')).toBeNull();
    expect(openingPlace({ ...fresh, saved: readPlace('me', 'p0-w01-py-001') })).toEqual({ step: 'read', card: 3 });
    expect(openingPlace({ ...fresh, cards: 2, saved: { step: 'read', card: 3 } }).card).toBe(1);
  });
  it('ignores a damaged save', () => {
    localStorage.setItem('fde-place:me:x', '{"step":"nowhere"}');
    expect(readPlace('me', 'x')).toBeNull();
  });
  it('fills the bar forwards, and only completely on a pass', () => {
    const at = [levelProgress({ step: 'start', card: 0 }, 3, true, false), ...[0, 1, 2].map((card) => levelProgress({ step: 'read', card }, 3, true, false)), levelProgress({ step: 'check', card: 0 }, 3, true, false), levelProgress({ step: 'build', card: 0 }, 3, true, false)];
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(Math.max(...at)).toBeLessThan(1);
    expect(levelProgress({ step: 'build', card: 0 }, 3, true, true)).toBe(1);
  });
});

describe('checkpoints', () => {
  const steps = [
    { title: 'Read the file', minutes: 5, tests: ['test_read', 'test_empty'] },
    { title: 'Plan it', minutes: 5 },
    { title: 'Whole thing', minutes: 10, checks: [0] },
  ];
  it('ticks a step when its tests pass, and the last only when everything does', () => {
    const tests = { test_read: true, test_empty: true, test_total: false };
    expect(finishedSteps(steps, [{ passed: false, tests }], 1)).toEqual(['Read the file']);
    expect(finishedSteps(steps, [{ passed: true }], 1)).toEqual(['Read the file', 'Whole thing']);
    expect(finishedSteps(steps, [{ passed: true }, { passed: false }], 2)).toEqual([]);
  });
  it('does not tick on a missing test, or when results cannot be matched to checks', () => {
    expect(finishedSteps(steps, [{ passed: false, tests: { test_read: true } }], 1)).toEqual([]);
    const byCheck = [{ title: 'One', minutes: 5, checks: [1] }, { title: 'All', minutes: 5 }];
    expect(finishedSteps(byCheck, [{ passed: false }, { passed: true }], 2)).toEqual(['One']);
    expect(finishedSteps(byCheck, [{ passed: false }, { passed: true }, { passed: true }], 2)).toEqual([]);
  });
  it('does not reward a step the template already passes, until the learner adds to it', () => {
    const outline = [{ title: 'Headings', minutes: 5, checks: [0] }, { title: 'Draft', minutes: 5, checks: [1] }, { title: 'All', minutes: 5 }];
    const given = [{ passed: true }, { passed: false }, { passed: false }];
    expect(finishedSteps(outline, given, 3, given)).toEqual([]);
    expect(finishedSteps(outline, [{ passed: true }, { passed: true }, { passed: false }], 3, given)).toEqual(['Headings', 'Draft']);
  });
  it('treats a step nothing can check as guidance, except the last', () => {
    expect([0, 1, 2].map((index) => isGuidance(steps, index))).toEqual([false, true, false]);
    expect(isGuidance([{ title: 'One', minutes: 5, checks: [0] }, { title: 'All', minutes: 5 }], 1)).toBe(false);
  });
});

describe('what a pass celebrates', () => {
  const level = (id: string, order: number, difficulty = 1) => ({ id, module: 'm', order, difficulty, estimated_minutes: 3 }) as LevelMeta;
  const levels = [level('a', 1), level('b', 2), level('c', 3), level('real', 90)];
  const mission = { id: 'x', module: 'm', title: 'T', customer: 'Meera', problem: 'P', reply: 'Thanks', levels: ['a', 'b'] };
  const phases = [{ id: 0, title: 'Foundations', weeks: [{ week: 1, title: 'W', modules: ['m', 'n'] }] }];
  const base = { level: levels[1]!, levels, phases, passed: new Set(['a', 'b']), missions: [mission], state: EMPTY_LEARNING_STATE, streak: 1, streakSeen: false };

  it('is quiet for an ordinary level', () => {
    expect(momentFor({ ...base, level: levels[0]!, passed: new Set(['a']) })).toBeNull();
  });
  it('gives a finished mission the customer’s reply, without confetti', () => {
    const moment = momentFor(base)!;
    expect(moment.mission?.reply).toBe('Thanks');
    expect(isBigMoment(moment)).toBe(false);
  });
  it('celebrates a finished topic, leaving optional real-world levels out', () => {
    expect(momentFor({ ...base, level: levels[2]!, passed: new Set(['a', 'b', 'c']) })).toMatchObject({ topic: true, mission: undefined });
    expect(momentFor({ ...base, level: levels[3]!, passed: new Set(['a', 'b', 'c', 'real']) })?.topic ?? false).toBe(false);
  });
  it('notices the last core level of a phase, whichever topic it is in', () => {
    const more = [...levels, { ...level('d', 1), module: 'n' }];
    const last = { ...base, level: levels[2]!, levels: more };
    expect(momentFor({ ...last, passed: new Set(['a', 'b', 'c']) })).toMatchObject({ topic: true, phase: undefined });
    expect(momentFor({ ...last, passed: new Set(['a', 'b', 'c', 'd']) })?.phase).toEqual({ id: 0, title: 'Foundations' });
    expect(momentFor({ ...last, level: levels[3]!, passed: new Set(['a', 'b', 'c', 'd', 'real']) })?.phase).toBeUndefined();
  });
  it('celebrates each full week once', () => {
    expect(momentFor({ ...base, missions: [], streak: 7 })?.streak).toBe(7);
    expect(momentFor({ ...base, missions: [], streak: 7, streakSeen: true })).toBeNull();
    expect(momentFor({ ...base, missions: [], streak: 8 })).toBeNull();
  });
  it('notices a new rank, counting steps already paid for', () => {
    const big = { ...level('big', 1, 5), estimated_minutes: 60 };
    const small = { ...level('small', 2), estimated_minutes: 15, checkpoints: [{ title: 'One', minutes: 14 }, { title: 'Two', minutes: 1 }] };
    const state = { ...EMPTY_LEARNING_STATE, checkpoints: { small: ['One'] } };
    const more = level('later', 3);
    expect(momentFor({ ...base, missions: [], level: small, levels: [big, small, more], passed: new Set(['big', 'small']), state })?.rank?.name).toBe('Apprentice');
  });
});

describe('why an answer did not pass', () => {
  const failed = { kind: 'sim_state', label: 'Bucket exists', passed: false, actual: '', expected: 'x' };
  it('uses the level’s own feedback first, then the label', () => {
    expect(explainResults('python', [{ ...failed, feedback: 'Try a big V.' }])).toEqual({ title: 'Not quite yet', body: 'Try a big V.' });
    expect(explainResults('aws', [{ ...failed, passed: true }, failed])).toEqual({ title: '1 of 2 checks pass', body: 'Still to do: Bucket exists.' });
  });
  it('never shows the name of a grader check', () => {
    expect(explainResults('shell', [{ ...failed, label: 'sim state', expected: 'true' }]).body).not.toContain('sim');
    expect(explainResults('docker', [{ ...failed, kind: 'sim_command_used', label: 'sim command used', expected: 'docker build' }]).body).toContain('`docker build`');
  });
  it('reads pytest comparisons and counts tests', () => {
    const reason = explainResults('python', [{ ...failed, kind: 'pytest_passes', expected: '', actual: 'E       assert 10 == 12\nE        +  where 10 = total([1])', tests: { test_a: true, test_b: false } }]);
    expect(reason).toEqual({ title: '1 of 2 tests pass', body: 'The test got `10` and wanted `12`.' });
  });
  it('explains SQL errors and wrong rows', () => {
    const sql = (extra: object) => explainResults('sql', [{ ...failed, kind: 'sql_result_equals', label: 'sql result equals', ...extra }]).body;
    expect(sql({ error: 'relation "order" does not exist' })).toContain('no table called `order`');
    expect(sql({ actual: '[{"a":1},{"a":2}]', expected: '[{"a":1}]' })).toBe('The query runs. It gives 2 rows, and the task needs 1.');
    expect(sql({ actual: '[{"b":1}]', expected: '[{"a":1}]' })).toContain('columns should be `a`');
  });
  it('explains a missing name in JavaScript', () => {
    expect(explainResults('ts', [{ ...failed, kind: 'vitest_passes', error: 'ReferenceError: total is not defined\n at x' }]).body).toContain('`total`');
  });
});
