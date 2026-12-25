import { useEffect, useRef, useState } from 'react';
import type { LevelMeta } from '../../lib/content-loader';
import { isGuidance } from '../../lib/checkpoints';
import LessonRenderer from '../LessonRenderer';
import styles from './TaskStrip.module.css';

interface Props {
  level: LevelMeta;
  /** Beside the editor instead of above it. */
  beside: boolean;
  /** Titles of finished checkpoints. */
  finished: ReadonlySet<string>;
}

/** The task, always in view while the learner works. A long one opens and closes in place. */
export default function TaskStrip({ level, beside, finished }: Props) {
  const text = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);

  useEffect(() => {
    const element = text.current;
    if (!element || beside || open) return;
    const measure = () => setLong(element.scrollHeight > element.clientHeight + 4);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [beside, open]);

  const steps = level.checkpoints ?? [];
  const current = steps.findIndex((step, index) => !isGuidance(steps, index) && !finished.has(step.title));
  const cut = long && !open && !beside;
  return (
    <section className={`${styles.strip} ${beside ? styles.beside : ''} ${open ? styles.open : ''}`} aria-label="Your task">
      <div className={styles.head}>
        <h1 className={styles.title}>{level.title}</h1>
        {!beside && (long || open) && <button type="button" className={styles.toggle} aria-expanded={open} aria-controls="level-task" onClick={() => setOpen(!open)}>{open ? 'Show less' : 'Show whole task'}</button>}
      </div>
      <div ref={text} id="level-task" className={`${styles.text} ${cut ? styles.cut : ''}`}><LessonRenderer markdown={level.task} /></div>
      {steps.length > 0 && (
        <ol className={styles.steps} aria-label="Steps">
          {steps.map((step, index) => {
            if (isGuidance(steps, index)) return <li key={step.title} className={styles.advice}>{step.title}<small>{step.minutes} min</small></li>;
            const done = finished.has(step.title);
            return (
              <li key={step.title} className={done ? styles.done : index === current ? styles.current : undefined} aria-current={index === current ? 'step' : undefined}>
                <i aria-hidden="true">{done && '✓'}</i>{step.title}<small>{step.minutes} min</small>
                <span className="sr-only">{done ? ', finished' : ', not finished'}</span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
