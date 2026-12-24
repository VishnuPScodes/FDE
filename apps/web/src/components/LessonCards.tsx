import { useMemo, useRef, useState } from 'react';
import { toLessonCards } from '../lib/lesson-cards';
import { useZoya } from '../hooks/useZoya';
import LessonRenderer from './LessonRenderer';
import ZoyaAvatar from './ZoyaAvatar';
import styles from './LessonCards.module.css';

interface Props {
  /** Identifies the lesson; several levels share one, so it is only shown open until it has been read. */
  lessonId: string;
  markdown: string;
  /** Keep an unread lesson folded away, for learners who start with the task. */
  startClosed?: boolean;
  /** Show the cards even if the lesson was read before (the learner just asked for it). */
  startOpen?: boolean;
  /** Called from the last card: move on to the exercise. */
  onDone: () => void;
}

const readKey = (lessonId: string) => `fde-lesson-read:${lessonId}`;

function wasRead(lessonId: string): boolean {
  try { return localStorage.getItem(readKey(lessonId)) === '1'; } catch { return false; }
}

/** A lesson as short cards, one idea at a time, with the full text one click away. */
export default function LessonCards({ lessonId, markdown, startClosed = false, startOpen = false, onDone }: Props) {
  const cards = useMemo(() => toLessonCards(markdown), [markdown]);
  const [read, setRead] = useState(() => wasRead(lessonId));
  const [mode, setMode] = useState<'cards' | 'all' | 'closed'>(() => !startOpen && (read || startClosed) ? 'closed' : 'cards');
  const [index, setIndex] = useState(0);
  const cardRef = useRef<HTMLDivElement>(null);
  const card = cards[index];
  const [zoya] = useZoya();
  // Only lessons written in her voice are signed by her.
  const hosted = zoya && /^---[\s\S]*?\nvoice: zoya\s*\n[\s\S]*?---/.test(markdown);
  if (!card) return null;

  const go = (next: number) => {
    setIndex(next);
    cardRef.current?.focus({ preventScroll: true });
    cardRef.current?.scrollIntoView({ block: 'nearest' });
  };
  const finish = () => {
    try { localStorage.setItem(readKey(lessonId), '1'); } catch { /* storage blocked */ }
    setRead(true);
    setMode('closed');
    setIndex(0);
    onDone();
  };

  if (mode === 'closed') {
    return (
      <div className={styles.closed}>
        <span>{read ? '✓ Lesson read. Time to practise.' : `Need a refresher? ${cards.length} short ${cards.length === 1 ? 'card' : 'cards'}.`}</span>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMode('cards')}>{read ? 'Read again' : 'Open lesson'}</button>
      </div>
    );
  }

  const last = index === cards.length - 1;
  return (
    <section aria-label="Lesson">
      <div className={styles.top}>
        <span>{mode === 'cards' ? `Lesson · ${index + 1} of ${cards.length}` : 'Lesson'}</span>
        <button type="button" className={styles.toggle} onClick={() => setMode(mode === 'cards' ? 'all' : 'cards')}>
          {mode === 'cards' ? 'Show all' : 'Show as cards'}
        </button>
      </div>
      {mode === 'all' ? (
        <>
          <LessonRenderer markdown={markdown} />
          <button type="button" className="btn btn-primary" onClick={finish}>Got it, let's practise</button>
        </>
      ) : (
        <>
          <div className={styles.bars} aria-hidden="true">
            {cards.map((_, position) => <i key={position} className={position <= index ? styles.barDone : ''} />)}
          </div>
          <div
            ref={cardRef}
            className={styles.card}
            role="group"
            aria-label={`Card ${index + 1} of ${cards.length}`}
            tabIndex={-1}
            onKeyDown={(event) => {
              if (event.key === 'ArrowRight' && !last) go(index + 1);
              if (event.key === 'ArrowLeft' && index > 0) go(index - 1);
            }}
          >
            <div key={index} className={styles.content}>
              {hosted && <div className={styles.host}><ZoyaAvatar mood={index === 0 || last ? 'hello' : 'thinking'} size={48} /><span>Zoya</span></div>}
              {card.title && <h2 className={styles.title}>{card.title}</h2>}
              <LessonRenderer markdown={card.markdown} />
            </div>
            <div className={styles.actions}>
              <button type="button" className="btn btn-ghost" disabled={index === 0} onClick={() => go(index - 1)}>Back</button>
              {last
                ? <button type="button" className="btn btn-primary" onClick={finish}>Got it, let's practise</button>
                : <button type="button" className="btn btn-primary" onClick={() => go(index + 1)}>Next →</button>}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
