import { useEffect, useState } from 'react';
import { loadLesson, loadLevel } from '../lib/content-loader';
import type { LevelMeta } from '../lib/content-loader';
import { toLessonCards } from '../lib/lesson-cards';
import { lessonPathOf, questionsForLesson } from '../lib/review';
import type { ReviewQuestion } from '../lib/review';

export interface LevelContent {
  level: LevelMeta;
  /** Path and text of the lesson, when the level has one. */
  lessonPath: string | null;
  lesson: string | null;
  cards: number;
  /** The tap question before the task. */
  question: ReviewQuestion | undefined;
}

/** Everything one level shows. A lesson or question that fails to load is left out instead of blocking the task. */
export async function loadLevelContent(levelId: string): Promise<LevelContent> {
  const level = await loadLevel(levelId);
  const lessonPath = lessonPathOf(level);
  const [lesson, questions] = await Promise.all([
    lessonPath ? loadLesson(lessonPath).catch(() => null) : null,
    lessonPath ? questionsForLesson(lessonPath).catch(() => []) : [],
  ]);
  return { level, lessonPath, lesson, cards: lesson ? toLessonCards(lesson).length : 0, question: questions[0] };
}

export function useLevelContent(levelId: string | undefined): { content: LevelContent | null; error: string } {
  const [state, setState] = useState<{ id?: string; content: LevelContent | null; error: string }>({ content: null, error: '' });
  useEffect(() => {
    if (!levelId) return;
    let active = true;
    loadLevelContent(levelId)
      .then((content) => { if (active) setState({ id: levelId, content, error: '' }); })
      .catch((error: unknown) => { if (active) setState({ id: levelId, content: null, error: error instanceof Error ? error.message : String(error) }); });
    return () => { active = false; };
  }, [levelId]);
  // Never show the previous level while the next one loads.
  return state.id === levelId ? state : { content: null, error: '' };
}
