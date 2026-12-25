import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import { useDueQuestions } from '../hooks/useDueReview';
import { useLearningState } from '../hooks/useLearningState';
import { useProgress } from '../hooks/useProgress';
import { streakInfo } from '../lib/engagement';
import { getLearningOwner, reviewMinutes, subscribeLearning } from '../lib/learning-state';
import { shuffledOptions } from '../lib/review';
import type { ReviewQuestion } from '../lib/review';
import styles from './ReviewPage.module.css';

interface Answer { id: string; correct: boolean }

export default function ReviewPage() {
  const { questions, ready, startsTomorrow } = useDueQuestions();
  const owner = useSyncExternalStore(subscribeLearning, getLearningOwner);
  const { passed } = useProgress();
  // Answers change what is due, so the questions are fixed when a review starts.
  const [session, setSession] = useState<{ questions: ReviewQuestion[]; startedAt: Date; owner: string | null } | null>(null);
  if (!session && ready && questions.length) setSession({ questions, startedAt: new Date(), owner });
  // Someone else is signed in now: their review is not this one.
  if (session && session.owner !== owner) setSession(null);

  if (session) return <Review key={session.startedAt.getTime()} {...session} more={questions.length > 0} onRestart={() => setSession(null)} />;
  if (!ready) return <div className={`skeleton ${styles.loading}`} role="status" aria-label="Loading your review" />;
  const started = passed.size > 0;
  return (
    <div className={styles.page}>
      <div className={`${styles.stage} ${styles.end}`}>
        <h1>{startsTomorrow ? 'Your first review is ready tomorrow' : started ? 'Nothing to review right now' : 'Your review starts after level one'}</h1>
        <p>{startsTomorrow
          ? 'Ideas come back the day after you learn them, so today’s are here as a few quick questions tomorrow.'
          : started
          ? 'Ideas come back here after 1, 3, 7, 16 and 35 days, so you see them again before they fade.'
          : 'Pass your first level and its ideas come back here as quick questions. It takes about 3 minutes, and a phone is enough.'}</p>
        <Link className="btn btn-primary btn-lg" to={started ? '/dashboard' : '/learn'}>{started ? 'Back to Today' : 'See the levels'}</Link>
      </div>
    </div>
  );
}

function Review({ questions, startedAt, owner, more, onRestart }: { questions: ReviewQuestion[]; startedAt: Date; owner: string | null; more: boolean; onRestart: () => void }) {
  const { state, recordReview } = useLearningState();
  const { rows } = useProgress();
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const next = useRef<HTMLButtonElement>(null);

  const question = questions[index];
  const options = useMemo(() => question ? shuffledOptions(question, startedAt) : [], [question, startedAt]);
  const done = !question;

  // Saved at the end, or on leaving early so answered questions still count.
  const unsaved = useRef<Answer[]>([]);
  const save = useRef(recordReview);
  useEffect(() => { save.current = recordReview; }, [recordReview]);
  const flush = useCallback(() => {
    // A guest's answers go to the account they sign in to; an account's never go to anyone else.
    if (unsaved.current.length && (owner === null || owner === getLearningOwner())) save.current(unsaved.current);
    unsaved.current = [];
  }, [owner]);
  useEffect(() => {
    window.addEventListener('pagehide', flush); // closing the tab does not unmount anything
    return () => { window.removeEventListener('pagehide', flush); flush(); };
  }, [flush]);

  const choose = useCallback((choice: number) => {
    const option = options[choice];
    if (!question || !option || picked !== null) return;
    const answer = { id: question.id, correct: option.correct };
    unsaved.current = [...unsaved.current, answer];
    setAnswers((current) => [...current, answer]);
    setPicked(choice);
  }, [options, picked, question]);

  const advance = useCallback(() => {
    if (picked === null) return;
    if (index + 1 === questions.length) flush();
    setPicked(null);
    setIndex(index + 1);
  }, [flush, index, picked, questions.length]);

  useEffect(() => { if (picked !== null) next.current?.focus({ preventScroll: true }); }, [picked]);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [index]);

  useEffect(() => {
    if (done) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'Enter') {
        // Holding the key down must not run through the questions.
        if (event.repeat) { event.preventDefault(); return; }
        // Buttons and links handle Enter themselves.
        if (picked !== null && !(event.target instanceof Element && event.target.closest('a, button:not([aria-disabled="true"])'))) {
          event.preventDefault();
          advance();
        }
      } else if (/^[1-9]$/.test(event.key)) {
        choose(Number(event.key) - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [advance, choose, done, picked]);

  if (done) {
    const right = answers.filter((answer) => answer.correct).length;
    const minutes = reviewMinutes(answers.length);
    const streak = streakInfo(rows, state).current;
    return (
      <div className={styles.page}>
        <div className={`${styles.stage} ${styles.end}`}>
          <h1 ref={heading} tabIndex={-1}>Review done</h1>
          <p>{right === answers.length
            ? 'Every answer was right, so these ideas can wait longer before they come back.'
            : `You got ${right} of ${answers.length} right. The ${answers.length - right === 1 ? 'one' : 'ones'} you missed will be back tomorrow.`}</p>
          <dl className={styles.stats}>
            <div><dt>{minutes === 1 ? 'minute' : 'minutes'} earned</dt><dd>{minutes}</dd></div>
            <div><dt>day streak</dt><dd>{streak}</dd></div>
          </dl>
          <div className={styles.endActions}>
            <Link className="btn btn-primary btn-lg" to="/dashboard">Back to Today</Link>
            {more && <button type="button" className="btn btn-ghost btn-lg" onClick={onRestart}>Review more</button>}
          </div>
        </div>
      </div>
    );
  }

  const chosen = picked === null ? undefined : options[picked];
  return (
    <div className={styles.page}>
      <div className={styles.top}>
        <Link to="/dashboard" className={styles.leave} aria-label="Leave the review"><Icon name="left" /></Link>
        <div className={styles.track} aria-hidden="true"><i style={{ width: `${((index + (chosen ? 1 : 0)) / questions.length) * 100}%` }} /></div>
        <span>{index + 1} of {questions.length}</span>
      </div>
      <div className={styles.stage}>
        <div key={question.id} className={styles.question}>
          <h1 className="sr-only" ref={heading} tabIndex={-1}>Review question {index + 1} of {questions.length}</h1>
          <div id="review-prompt" className={styles.prompt}><Prompt text={question.prompt} /></div>
          <div role="group" aria-labelledby="review-prompt" className={styles.options}>
            {options.map((option, choice) => {
              const mark = !chosen ? null : option.correct ? 'right' : choice === picked ? 'wrong' : null;
              return (
                <button key={choice} type="button" aria-disabled={chosen ? true : undefined} onClick={() => choose(choice)}
                  className={`${styles.option} ${mark ? styles[mark] : ''}`}>
                  <span className={styles.number} aria-hidden="true">{mark === 'right' ? <Icon name="check" size={18} /> : mark === 'wrong' ? '×' : choice + 1}</span>
                  <span className={styles.optionText}><Inline text={option.text} /></span>
                  {mark && <span className="sr-only">{mark === 'right' ? '(right answer)' : '(your answer)'}</span>}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div className={`${styles.foot} ${chosen ? (chosen.correct ? styles.footRight : styles.footWrong) : ''}`}>
        <div role="status" className={styles.message}>
          {chosen
            ? <><strong>{chosen.correct ? 'That’s it.' : 'Not that one.'}</strong><p><Inline text={question.why} /></p></>
            : <p>Tap an answer.<span className={styles.keys}> Or press 1 to {options.length}.</span></p>}
        </div>
        {chosen && <button ref={next} type="button" className="btn btn-primary btn-lg" onClick={advance}>Continue</button>}
      </div>
    </div>
  );
}

/** Text with `code`. Content is ours, but it is still rendered as text, never as HTML. */
function Inline({ text }: { text: string }): ReactNode {
  return text.split(/`([^`]+)`/).map((part, i) => i % 2 ? <code key={i}>{part}</code> : part);
}

/** Paragraphs and fenced code blocks: all a question prompt needs. */
function Prompt({ text }: { text: string }): ReactNode {
  return text.split(/```[^\n]*\n([\s\S]*?)\n?```/).map((part, i) => {
    if (i % 2) return <pre key={i}><code>{part}</code></pre>;
    return part.split(/\n{2,}/).filter((paragraph) => paragraph.trim()).map((paragraph, j) => <p key={`${i}-${j}`}><Inline text={paragraph.trim()} /></p>);
  });
}
