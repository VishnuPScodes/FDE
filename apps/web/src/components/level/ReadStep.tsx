import { useMemo, useRef, useEffect } from 'react';
import { toLessonCards } from '../../lib/lesson-cards';
import LessonCard from '../LessonCards';
import { useNextKeys } from './useNextKeys';
import HelpBar from './HelpBar';
import styles from './Step.module.css';

interface Props {
  title: string;
  markdown: string;
  card: number;
  onCard: (card: number) => void;
  onDone: () => void;
  /** Shown instead of the usual hint line, for learners who find this too slow. */
  offer?: { text: string; accept: string; onAccept: () => void; onDecline: () => void };
}

/** The lesson, one card at a time. */
export default function ReadStep({ title, markdown, card, onCard, onDone, offer }: Props) {
  const cards = useMemo(() => toLessonCards(markdown), [markdown]);
  const last = card >= cards.length - 1;
  const stage = useRef<HTMLDivElement>(null);
  const next = () => { if (last) onDone(); else onCard(card + 1); };
  const back = card > 0 ? () => onCard(card - 1) : undefined;
  useNextKeys(next, back);

  useEffect(() => {
    stage.current?.scrollTo({ top: 0 });
    stage.current?.focus({ preventScroll: true });
  }, [card]);

  return (
    <>
      <div ref={stage} className={styles.stage} tabIndex={-1} aria-label={`Lesson card ${card + 1} of ${cards.length}`} role="group">
        <div key={card} className={styles.slide}>
          <h1 className={styles.kicker}>{title}</h1>
          <LessonCard card={cards[card]!} markdown={markdown} edge={card === 0 || last} />
        </div>
      </div>
      <HelpBar
        title={offer?.text}
        actions={<>
          {offer
            ? <><button type="button" className="btn btn-ghost" onClick={offer.onDecline}>No thanks</button><button type="button" className="btn btn-secondary" onClick={offer.onAccept}>{offer.accept}</button></>
            : <button type="button" className="btn btn-ghost" disabled={!back} onClick={back}>Back</button>}
          <button type="button" className="btn btn-primary" onClick={next}>Continue</button>
        </>}
      >
        {!offer && <span className={styles.keys}>Press Enter to go on.</span>}
      </HelpBar>
    </>
  );
}
