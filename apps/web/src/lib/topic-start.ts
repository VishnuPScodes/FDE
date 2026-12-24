import type { ProgressRow } from './progress';

/** How much of a topic the learner has already done; decides what a level shows first. */
export type TopicStart = 'never' | 'some' | 'real';

export const TOPIC_STARTS: { value: TopicStart; effect: string }[] = [
  { value: 'never', effect: 'Short lesson first, then the task' },
  { value: 'some', effect: 'Task first, with the lesson one tap away' },
  { value: 'real', effect: 'Just the task. Lesson and hints stay out of the way' },
];

/** Keep only valid answers from stored data. */
export function parseTopicStarts(value: unknown): Record<string, TopicStart> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, TopicStart] => TOPIC_STARTS.some((item) => item.value === entry[1])),
  );
}

export type Nudge = 'hint' | 'lesson' | 'faster';

/** Passing this many levels in a row, first time and without hints, suggests the lessons are too slow. */
const EASY_RUN = 3;

/** The one suggestion worth showing on a level, if any. */
export function nudgeFor({ start, levelId, moduleLevelIds, rows, hintsLeft, hasLesson }: {
  start: TopicStart;
  levelId: string;
  /** The topic's level ids, in order. */
  moduleLevelIds: string[];
  rows: ProgressRow[];
  hintsLeft: boolean;
  hasLesson: boolean;
}): Nudge | null {
  const byId = new Map(rows.map((row) => [row.level_id, row]));
  const current = byId.get(levelId);
  if (current?.status === 'passed') return null;
  const attempts = current?.attempts ?? 0;
  if (attempts > 0) {
    if (start === 'never') return hintsLeft ? 'hint' : null;
    if (attempts < 2) return null;
    if (start === 'real' && hasLesson) return 'lesson';
    return hintsLeft ? 'hint' : null;
  }
  if (start !== 'never') return null;
  const previous = moduleLevelIds.slice(0, Math.max(0, moduleLevelIds.indexOf(levelId))).slice(-EASY_RUN).map((id) => byId.get(id));
  const easy = previous.length === EASY_RUN && previous.every((row) => row?.status === 'passed' && row.attempts <= 1 && row.hints_used === 0);
  return easy ? 'faster' : null;
}
