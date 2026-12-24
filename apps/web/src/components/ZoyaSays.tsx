import type { ReactNode } from 'react';
import { useZoya } from '../hooks/useZoya';
import ZoyaAvatar from './ZoyaAvatar';
import type { ZoyaMood } from './ZoyaAvatar';
import styles from './ZoyaSays.module.css';

interface Props {
  mood?: ZoyaMood;
  size?: number;
  /** The words matter even without her, such as why an answer failed. */
  essential?: boolean;
  children: ReactNode;
}

/** Level feedback is written with `backticks` around code. */
function withCode(line: string): ReactNode {
  return line.split('`').map((part, index) => index % 2 === 1 ? <code key={index}>{part}</code> : part);
}

/** One line from Zoya. With her turned off, essential lines stay as plain text and the rest disappear. */
export default function ZoyaSays({ mood = 'hello', size = 52, essential = false, children }: Props) {
  const [on] = useZoya();
  const text = typeof children === 'string' ? withCode(children) : children;
  if (!on) return essential ? <p>{text}</p> : null;
  return (
    <div className={styles.row}>
      <ZoyaAvatar mood={mood} size={size} />
      <p className={styles.bubble}><span className="sr-only">Zoya says: </span>{text}</p>
    </div>
  );
}
