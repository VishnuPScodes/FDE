import { useEffect, useMemo, useRef, useState } from 'react';
import { shuffledOptions } from '../../lib/review';
import type { ReviewQuestion } from '../../lib/review';
import LessonRenderer from '../LessonRenderer';
import HelpBar from './HelpBar';
import InlineCode from './InlineCode';
import { useNextKeys } from './useNextKeys';
import styles from './Step.module.css';

interface Props { question: ReviewQuestion; onBack?: () => void; onDone: () => void }

/** One tap question before the task. Every answer can be tried, so nobody gets stuck here. */
export default function CheckStep({ question, onBack, onDone }: Props) {
  const options = useMemo(() => shuffledOptions(question), [question]);
  const [tried, setTried] = useState<number[]>([]);
  const picked = tried.at(-1);
  const solved = picked !== undefined && options[picked]!.correct;
  const stage = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  useNextKeys(solved ? onDone : undefined, onBack);

  useEffect(() => { stage.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { if (solved) next.current?.focus({ preventScroll: true }); }, [solved]);

  const pick = (index: number) => { if (!solved) setTried((current) => [...current.filter((item) => item !== index), index]); };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      // Digits typed in the feedback box are not answers.
      if (event.target instanceof Element && event.target.closest('input, textarea, select, dialog, [contenteditable]')) return;
      const index = Number(event.key) - 1;
      if (options[index]) setTried((current) => current.some((item) => options[item]!.correct) ? current : [...current.filter((item) => item !== index), index]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [options]);

  return (
    <>
      <div ref={stage} className={styles.stage} tabIndex={-1} role="group" aria-labelledby="check-question">
        <div className={styles.slide}>
          <h1 className={styles.kicker}>Quick check</h1>
          <div id="check-question" className={styles.question}><LessonRenderer markdown={question.prompt} /></div>
          <div className={styles.choices}>
            {options.map((option, index) => {
              const mark = !tried.includes(index) ? undefined : option.correct ? 'right' : 'wrong';
              return (
                <button key={option.text} type="button" className={`${styles.choice} ${mark ? styles[mark] : ''}`} aria-disabled={solved || undefined} onClick={() => pick(index)}>
                  <span className={styles.number} aria-hidden="true">{mark === 'right' ? '✓' : mark === 'wrong' ? '×' : index + 1}</span>
                  <span><InlineCode text={option.text} /></span>
                  {mark && <span className="sr-only">{mark === 'right' ? '(right)' : '(not this one)'}</span>}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <HelpBar
        tone={picked === undefined ? 'plain' : solved ? 'good' : 'bad'}
        face={picked === undefined ? undefined : solved ? 'celebrating' : 'thinking'}
        title={picked === undefined ? undefined : solved ? 'That’s it.' : 'Not that one.'}
        messageKey={`check-${tried.join('-')}`}
        actions={<>
          {onBack && !solved && <button type="button" className="btn btn-ghost" onClick={onBack}>Back</button>}
          <button ref={next} type="button" className="btn btn-primary" disabled={!solved} onClick={onDone}>Continue</button>
        </>}
      >
        {picked === undefined ? 'Tap an answer.' : solved ? <InlineCode text={question.why} /> : 'Try another one.'}
      </HelpBar>
    </>
  );
}
