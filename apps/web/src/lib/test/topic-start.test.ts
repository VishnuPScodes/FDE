import { describe, expect, it } from 'vitest';
import type { ProgressRow } from '../progress';
import { nudgeFor, parseTopicStarts } from '../topic-start';
import type { TopicStart } from '../topic-start';

const row = (id: string, status: ProgressRow['status'], attempts = 1, hints = 0): ProgressRow => ({ level_id: id, status, attempts, hints_used: hints, time_spent_sec: 0, passed_at: null });
const nudge = (start: TopicStart, rows: ProgressRow[], extra = {}) => nudgeFor({ start, levelId: 'd', moduleLevelIds: ['a', 'b', 'c', 'd'], rows, hintsLeft: true, hasLesson: true, ...extra });

describe('nudgeFor', () => {
  it('offers beginners a hint after one failed attempt', () => {
    expect(nudge('never', [row('d', 'in_progress', 1)])).toBe('hint');
    expect(nudge('never', [row('d', 'in_progress', 1)], { hintsLeft: false })).toBeNull();
  });
  it('waits for two failed attempts otherwise, and points experienced learners to the lesson', () => {
    expect(nudge('some', [row('d', 'in_progress', 1)])).toBeNull();
    expect(nudge('some', [row('d', 'in_progress', 2)])).toBe('hint');
    expect(nudge('real', [row('d', 'in_progress', 2)])).toBe('lesson');
    expect(nudge('real', [row('d', 'in_progress', 2)], { hasLesson: false })).toBe('hint');
  });
  it('offers a faster start after an easy run, but not once the level is started or passed', () => {
    const easy = ['a', 'b', 'c'].map((id) => row(id, 'passed'));
    expect(nudge('never', easy)).toBe('faster');
    expect(nudge('some', easy)).toBeNull();
    expect(nudge('never', [...easy.slice(0, 2), row('c', 'passed', 1, 1)])).toBeNull();
    expect(nudge('never', [...easy, row('d', 'passed')])).toBeNull();
  });
});

describe('parseTopicStarts', () => {
  it('keeps valid answers only', () => {
    expect(parseTopicStarts({ a: 'never', b: 'expert', c: 3 })).toEqual({ a: 'never' });
    expect(parseTopicStarts(null)).toEqual({});
    expect(parseTopicStarts(['never'])).toEqual({});
  });
});
