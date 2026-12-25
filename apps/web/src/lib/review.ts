import yaml from 'js-yaml';
import { levelIdToPath } from './content-loader';
import type { LevelMeta } from './content-loader';
import { REVIEW_INTERVALS, REVIEW_SIZE, addDays, isReviewDue, localDay } from './learning-state';
import type { LearningState } from './learning-state';
import type { ProgressRow } from './progress';

export interface ReviewQuestion {
  id: string;
  /** Lesson path under content/. */
  lesson: string;
  prompt: string;
  options: string[];
  /** Index of the right option. */
  answer: number;
  why: string;
}

// ─── Loading ─────────────────────────────────────────────────────────────────

const files = import.meta.glob('../../../../content/review/week-*.yaml', { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>;
const loaded = new Map<string, Promise<ReviewQuestion[]>>();

function isQuestion(value: unknown): value is ReviewQuestion {
  if (!value || typeof value !== 'object') return false;
  const { id, lesson, prompt, options, answer, why } = value as Record<string, unknown>;
  return [id, lesson, prompt, why].every((text) => typeof text === 'string' && text !== '')
    && Array.isArray(options) && options.length > 1 && options.every((option) => typeof option === 'string')
    && Number.isInteger(answer) && (answer as number) >= 0 && (answer as number) < options.length;
}

/** The usable questions in one file; a malformed question is left out instead of breaking the review. */
export function parseReviewQuestions(text: string): ReviewQuestion[] {
  try {
    const data: unknown = yaml.load(text);
    return Array.isArray(data) ? data.filter(isQuestion) : [];
  } catch {
    return [];
  }
}

function loadFile(path: string): Promise<ReviewQuestion[]> {
  const known = loaded.get(path);
  if (known) return known;
  const request = files[path]!().then(parseReviewQuestions).catch(() => {
    loaded.delete(path); // offline: try again next time
    return [];
  });
  loaded.set(path, request);
  return request;
}

/** Every question, in course order. Weeks without a file are skipped. */
export async function loadReviewQuestions(): Promise<ReviewQuestion[]> {
  return (await Promise.all(Object.keys(files).sort().map(loadFile))).flat();
}

/** Questions for these lessons only, fetching only the weeks they belong to. */
export async function questionsForLessons(lessons: string[]): Promise<ReviewQuestion[]> {
  const wanted = new Set(lessons.map((lesson) => lesson.replace(/^\.?\//, '')));
  const weeks = new Set([...wanted].map((lesson) => /\/(week-\d+)\//.exec(lesson)?.[1]));
  const paths = Object.keys(files).filter((path) => weeks.has(/(week-\d+)\.yaml$/.exec(path)?.[1])).sort();
  return (await Promise.all(paths.map(loadFile))).flat().filter((question) => wanted.has(question.lesson));
}

export const questionsForLesson = (lessonPath: string): Promise<ReviewQuestion[]> => questionsForLessons([lessonPath]);

// ─── What is due ─────────────────────────────────────────────────────────────

/** A level's lesson as a path under content/, e.g. phases/phase-0-foundations/week-01/lessons/01-printing.md. */
export function lessonPathOf(level: Pick<LevelMeta, 'id' | 'lesson'>): string | null {
  if (!level.lesson) return null;
  let segments: string[];
  try { segments = levelIdToPath(level.id).split('/'); } catch { return null; }
  for (const segment of level.lesson.split('/')) {
    if (segment === '..') segments.pop();
    else if (segment && segment !== '.') segments.push(segment);
  }
  return segments.join('/');
}

/** Lessons with at least one passed level. */
export function passedLessons(levels: LevelMeta[], passed: ReadonlySet<string>): string[] {
  const lessons = levels.filter((level) => passed.has(level.id)).map(lessonPathOf);
  return [...new Set(lessons.filter((lesson): lesson is string => lesson !== null))].sort();
}

/** Position of a question among its lesson's, so new questions rotate through lessons. */
function turns(questions: ReviewQuestion[]): Map<string, number> {
  const seen = new Map<string, number>();
  return new Map(questions.map((question) => {
    const turn = seen.get(question.lesson) ?? 0;
    seen.set(question.lesson, turn + 1);
    return [question.id, turn];
  }));
}

type PassedRow = Pick<ProgressRow, 'level_id' | 'status' | 'passed_at'>;

/** Lessons whose first level was passed before today. Without a usable date the pass counts as earlier. */
function lessonsBefore(levels: LevelMeta[], rows: PassedRow[], today: string): Set<string> {
  const earlier = rows.filter(({ status, passed_at: at }) => status === 'passed' && (!at || Number.isNaN(Date.parse(at)) || localDay(new Date(at)) < today));
  return new Set(passedLessons(levels, new Set(earlier.map((row) => row.level_id))));
}

/**
 * Questions to ask now, from lessons with a passed level. A lesson's questions
 * start the day after its first level was passed. Scheduled ones come
 * first, longest overdue first. New ones fill the rest, at most `limit` a day,
 * so a long history does not turn into an endless review.
 */
export function dueQuestions(questions: ReviewQuestion[], levels: LevelMeta[], rows: PassedRow[], state: LearningState, now = new Date(), limit = REVIEW_SIZE): ReviewQuestion[] {
  const today = localDay(now);
  const lessons = new Set(passedLessons(levels, new Set(rows.filter((row) => row.status === 'passed').map((row) => row.level_id))));
  const earlier = lessonsBefore(levels, rows, today);
  const open = questions.filter((question) => lessons.has(question.lesson) && isReviewDue(state, question.id, today));
  const dueOn = (question: ReviewQuestion) => state.reviews[question.id]?.due ?? '';
  const scheduled = open.filter(dueOn).sort((a, b) => dueOn(a).localeCompare(dueOn(b)));
  const turn = turns(questions);
  const fresh = open.filter((question) => !dueOn(question) && earlier.has(question.lesson)).sort((a, b) => turn.get(a.id)! - turn.get(b.id)!);
  const answeredToday = Object.values(state.reviews).filter(({ box, due }) => due === addDays(today, REVIEW_INTERVALS[box - 1] ?? 0)).length;
  return [...scheduled, ...fresh.slice(0, Math.max(0, limit - answeredToday))].slice(0, limit);
}

// ─── Showing ─────────────────────────────────────────────────────────────────

function hash(text: string): number {
  let value = 2166136261;
  for (const char of text) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  value = Math.imul(value ^ (value >>> 15), 2246822507);
  return (value ^ (value >>> 13)) >>> 0;
}

/** The options in an order that is steady for one question on one day and changes between days. */
export function shuffledOptions(question: Pick<ReviewQuestion, 'id' | 'options' | 'answer'>, now = new Date()): { text: string; correct: boolean }[] {
  const seed = `${question.id}:${localDay(now)}`;
  return question.options
    .map((text, index) => ({ text, correct: index === question.answer, sort: hash(`${seed}:${index}`) }))
    .sort((a, b) => a.sort - b.sort)
    .map(({ text, correct }) => ({ text, correct }));
}
