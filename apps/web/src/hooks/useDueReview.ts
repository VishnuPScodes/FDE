import { useEffect, useMemo, useState } from 'react';
import { dueQuestions, passedLessons, questionsForLessons } from '../lib/review';
import type { ReviewQuestion } from '../lib/review';
import { useCourse } from './useCourse';
import { useLearningState } from './useLearningState';
import { useProgress } from './useProgress';

/** The questions due now. Only the weeks the learner has reached are fetched. */
export function useDueQuestions(): { questions: ReviewQuestion[]; ready: boolean } {
  const { levels, loading } = useCourse();
  const { passed } = useProgress();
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

  const questions = useMemo(() => dueQuestions(loaded.questions, levels, passed, state), [loaded, levels, passed, state]);
  return { questions, ready: !loading && (key === '' || loaded.key === key) };
}

/** How many questions a review would ask now (0 to 5). `ready` is false until that is known. */
export function useDueReview(): { count: number; ready: boolean } {
  const { questions, ready } = useDueQuestions();
  return { count: ready ? questions.length : 0, ready };
}
