import { useEffect, useMemo, useState } from 'react';
import { dueQuestions, passedLessons, questionsForLessons } from '../lib/review';
import type { ReviewQuestion } from '../lib/review';
import { useCourse } from './useCourse';
import { useLearningState } from './useLearningState';
import { useProgress } from './useProgress';

/**
 * The questions due now. Only the weeks the learner has reached are fetched.
 * `startsTomorrow`: nothing was ever reviewed, and the first questions come tomorrow.
 */
export function useDueQuestions(): { questions: ReviewQuestion[]; ready: boolean; startsTomorrow: boolean } {
  const { levels, loading } = useCourse();
  const { rows, passed } = useProgress();
  const { state } = useLearningState();
  const lessons = useMemo(() => passedLessons(levels, passed), [levels, passed]);
  const key = lessons.join('\n');
  const [loaded, setLoaded] = useState<{ key: string; questions: ReviewQuestion[] }>({ key: '', questions: [] });

  useEffect(() => {
    if (!key) return;
    let active = true;
    void questionsForLessons(key.split('\n')).then((questions) => { if (active) setLoaded({ key, questions }); });
    return () => { active = false; };
  }, [key]);

  const questions = useMemo(() => dueQuestions(loaded.questions, levels, rows, state), [loaded, levels, rows, state]);
  const startsTomorrow = useMemo(() => {
    if (questions.length || Object.keys(state.reviews).length) return false;
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return dueQuestions(loaded.questions, levels, rows, state, tomorrow).length > 0;
  }, [questions, loaded, levels, rows, state]);
  return { questions, ready: !loading && (key === '' || loaded.key === key), startsTomorrow };
}

/** How many questions a review would ask now (0 to 5). `ready` is false until that is known. */
export function useDueReview(): { count: number; ready: boolean; startsTomorrow: boolean } {
  const { questions, ready, startsTomorrow } = useDueQuestions();
  return { count: ready ? questions.length : 0, ready, startsTomorrow };
}
