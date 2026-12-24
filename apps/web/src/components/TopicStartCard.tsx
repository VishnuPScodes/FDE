import { useState } from 'react';
import { formatModuleName } from '../lib/format';
import { TOPIC_QUESTIONS } from '../lib/topic-questions';
import { TOPIC_STARTS } from '../lib/topic-start';
import type { TopicStart } from '../lib/topic-start';
import { useZoya } from '../hooks/useZoya';
import ZoyaAvatar from './ZoyaAvatar';
import styles from './TopicStartCard.module.css';

interface Props {
  moduleId: string;
  value: TopicStart | undefined;
  onChoose: (value: TopicStart) => Promise<void>;
}

/** Asks what the learner has already done with a topic, then sums up the answer with a way to change it. */
export default function TopicStartCard({ moduleId, value, onChoose }: Props) {
  const [changing, setChanging] = useState(false);
  const [error, setError] = useState('');
  const [zoya] = useZoya();
  const topic = TOPIC_QUESTIONS[moduleId];
  const question = topic?.question ?? `Have you worked with ${formatModuleName(moduleId)} before?`;
  const answers = { never: topic?.never ?? 'No, never', some: topic?.some ?? 'A little', real: topic?.real ?? 'Yes, in real projects' };

  const choose = (next: TopicStart) => {
    setError('');
    onChoose(next)
      .then(() => setChanging(false))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)));
  };

  if (value && !changing) {
    return (
      <p className={styles.summary}>
        <span>{TOPIC_STARTS.find((item) => item.value === value)?.effect}</span>
        <button type="button" onClick={() => setChanging(true)}>Change</button>
      </p>
    );
  }

  return (
    <section className={styles.card} aria-labelledby={`start-${moduleId}`}>
      <div className={styles.ask}>
        {zoya && <ZoyaAvatar mood="hello" size={56} />}
        <h2 id={`start-${moduleId}`} className={styles.question}>{question}</h2>
      </div>
      <div className={styles.options}>
        {TOPIC_STARTS.map((item) => (
          <button key={item.value} type="button" className={styles.option} aria-pressed={value === item.value} onClick={() => choose(item.value)}>
            <strong>{answers[item.value]}</strong>
            <span>{item.effect}</span>
          </button>
        ))}
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
    </section>
  );
}
