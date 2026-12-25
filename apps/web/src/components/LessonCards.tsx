import type { LessonCard as Card } from '../lib/lesson-cards';
import { useZoya } from '../hooks/useZoya';
import LessonRenderer from './LessonRenderer';
import ZoyaAvatar from './ZoyaAvatar';
import styles from './LessonCards.module.css';

interface Props {
  card: Card;
  /** The whole lesson: only those written in Zoya's voice are signed by her. */
  markdown: string;
  /** First or last card, where she says hello rather than thinks. */
  edge: boolean;
}

/** One idea from a lesson. */
export default function LessonCard({ card, markdown, edge }: Props) {
  const [zoya] = useZoya();
  const hosted = zoya && /^---[\s\S]*?\nvoice: zoya\s*\n[\s\S]*?---/.test(markdown);
  return (
    <section className={styles.card}>
      {hosted && <div className={styles.host}><ZoyaAvatar mood={edge ? 'hello' : 'thinking'} size={52} /><span>Zoya</span></div>}
      {card.title && <h2 className={styles.title}>{card.title}</h2>}
      <LessonRenderer markdown={card.markdown} />
    </section>
  );
}
