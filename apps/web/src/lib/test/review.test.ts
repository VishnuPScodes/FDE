import fs from 'fs';
import path from 'path';
import yaml from 'js-yaml';
import { describe, expect, it } from 'vitest';
import type { LevelMeta } from '../content-loader';
import { EMPTY_LEARNING_STATE, withReview } from '../learning-state';
import type { LearningState } from '../learning-state';
import { dueQuestions, lessonPathOf, loadReviewQuestions, parseReviewQuestions, questionsForLesson, shuffledOptions } from '../review';
import type { ReviewQuestion } from '../review';

const now = new Date(2026, 11, 25, 12);
const lesson = (n: number) => `phases/phase-0-foundations/week-01/lessons/0${n}.md`;
const level = (n: number) => ({ id: `p0-w01-py-00${n}`, lesson: `../../lessons/0${n}.md` }) as LevelMeta;
const levels = [level(1), level(2), level(3)];
const questions: ReviewQuestion[] = [1, 2, 3].flatMap((n) => [1, 2, 3].map((q) => ({ id: `l${n}-${q}`, lesson: lesson(n), prompt: 'p', options: ['a', 'b', 'c'], answer: 1, why: 'w' })));
const row = (n: number, passed_at: string | null = null) => ({ level_id: `p0-w01-py-00${n}`, status: 'passed' as const, passed_at });
const ids = (passed: number[], state: LearningState = EMPTY_LEARNING_STATE, at = now) =>
  dueQuestions(questions, levels, passed.map((n) => row(n)), state, at).map((question) => question.id);

describe('dueQuestions', () => {
  it('asks only about lessons with a passed level', () => {
    expect(ids([])).toEqual([]);
    expect(ids([2])).toEqual(['l2-1', 'l2-2', 'l2-3']);
    expect(dueQuestions([], levels, [row(1)], EMPTY_LEARNING_STATE, now)).toEqual([]);
  });
  it('asks about a lesson from the day after its first level was passed', () => {
    const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute);
    const ask = (rows: ReturnType<typeof row>[], when: Date, state = EMPTY_LEARNING_STATE) => dueQuestions(questions, levels, rows, state, when).map((question) => question.id);
    const late = row(1, at(24, 23, 59).toISOString());
    expect(ask([late], at(24, 23, 59))).toEqual([]);
    expect(ask([late], at(25, 0, 1))).toEqual(['l1-1', 'l1-2', 'l1-3']);
    // No usable date: available.
    expect(ask([row(1), row(2, 'oops')], now)).toHaveLength(5);
    // A second level of the same lesson does not hold it back, and only passes count.
    const twin = { ...level(4), lesson: '../../lessons/01.md' };
    expect(dueQuestions(questions, [...levels, twin], [late, row(4, now.toISOString())], EMPTY_LEARNING_STATE, now)).toHaveLength(3);
    expect(dueQuestions(questions, levels, [{ ...late, status: 'in_progress' }], EMPTY_LEARNING_STATE, now)).toEqual([]);
    // A question already in the schedule keeps its own day.
    expect(ask([row(1, now.toISOString())], now, { ...EMPTY_LEARNING_STATE, reviews: { 'l1-2': { box: 1, due: '2026-12-25' } } })).toEqual(['l1-2']);
  });
  it('spreads new questions over lessons and stops at five', () => {
    expect(ids([1, 2, 3])).toEqual(['l1-1', 'l2-1', 'l3-1', 'l1-2', 'l2-2']);
  });
  it('puts the longest overdue first and leaves out the rest', () => {
    const state = { ...EMPTY_LEARNING_STATE, reviews: { 'l1-1': { box: 2, due: '2026-12-25' }, 'l1-2': { box: 1, due: '2026-12-20' }, 'l1-3': { box: 1, due: '2026-12-26' } } };
    expect(ids([1], state)).toEqual(['l1-2', 'l1-1']);
  });
  it('is finished for the day after five new questions, and starts again tomorrow', () => {
    const state = withReview(EMPTY_LEARNING_STATE, ids([1, 2, 3]).map((id, i) => ({ id, correct: i > 0 })), now);
    expect(ids([1, 2, 3], state)).toEqual([]);
    expect(ids([1, 2, 3], state, new Date(2026, 11, 26, 0, 1))).toHaveLength(5);
  });
  it('ignores levels with no lesson or an odd id', () => {
    expect(lessonPathOf({ id: 'p0-w01-py-001' })).toBeNull();
    expect(lessonPathOf({ id: 'odd', lesson: '../../lessons/01.md' })).toBeNull();
  });
});

describe('shuffledOptions', () => {
  const question = questions[0]!;
  it('keeps one order all day and always one right answer', () => {
    const morning = shuffledOptions(question, new Date(2026, 11, 25, 6));
    expect(shuffledOptions(question, new Date(2026, 11, 25, 22))).toEqual(morning);
    expect(morning.filter((option) => option.correct).map((option) => option.text)).toEqual(['b']);
  });
  it('puts the right answer in every position about equally often', () => {
    const counts = [0, 0, 0];
    for (let i = 0; i < 900; i += 1) {
      const place = shuffledOptions({ ...question, id: `w${i % 24}-topic-${i % 3}` }, new Date(2026, 0, i)).findIndex((option) => option.correct);
      counts[place]! += 1;
    }
    counts.forEach((count) => expect(count).toBeGreaterThan(240));
  });
});

describe('review content', () => {
  it('leaves out malformed questions', () => {
    expect(parseReviewQuestions('- {id: a, lesson: l, prompt: p, options: [x, y], answer: 1, why: w}\n- {id: b}\n- {id: c, lesson: l, prompt: p, options: [x, y], answer: 2, why: w}')).toHaveLength(1);
    expect(parseReviewQuestions('a: [')).toEqual([]);
    expect(parseReviewQuestions('')).toEqual([]);
  });
  it('has no questions for an unknown lesson', async () => {
    expect(await questionsForLesson('phases/phase-0-foundations/week-99/lessons/none.md')).toEqual([]);
  });

  const content = path.resolve(__dirname, '../../../../../content');
  const dir = path.join(content, 'review');
  const names = fs.existsSync(dir) ? fs.readdirSync(dir).filter((name) => name.endsWith('.yaml')).sort() : [];
  it('has valid answers, unique ids, real lessons and three different options', () => {
    const seen = new Set<string>();
    for (const name of names) {
      expect(name).toMatch(/^week-\d{2}\.yaml$/);
      const text = fs.readFileSync(path.join(dir, name), 'utf8');
      const raw = yaml.load(text) as ReviewQuestion[];
      for (const question of raw) {
        expect([0, 1, 2], `${question.id}: answer`).toContain(question.answer);
        expect(new Set(question.options).size, `${question.id}: options`).toBe(3);
        expect(question.options, `${question.id}: options`).toHaveLength(3);
        expect(seen.has(question.id), `${question.id} is used twice`).toBe(false);
        seen.add(question.id);
        expect(question.lesson, `${question.id} is in ${name}`).toContain(`/${name.replace('.yaml', '')}/`);
        expect(fs.existsSync(path.join(content, question.lesson)), `${question.id}: ${question.lesson}`).toBe(true);
      }
      const usable = parseReviewQuestions(text).map((question) => question.id);
      expect(raw.map((question) => question.id).filter((id) => !usable.includes(id)), `${name}: malformed`).toEqual([]);
    }
  });
  it('loads every file', async () => {
    const weeks = new Set((await loadReviewQuestions()).map((question) => /week-\d+/.exec(question.lesson)?.[0]));
    expect(weeks.size).toBe(names.length);
  });
});
