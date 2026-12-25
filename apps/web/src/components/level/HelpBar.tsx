import type { ReactNode } from 'react';
import { useZoya } from '../../hooks/useZoya';
import ZoyaAvatar from '../ZoyaAvatar';
import type { ZoyaMood } from '../ZoyaAvatar';
import styles from './HelpBar.module.css';

export type BarTone = 'plain' | 'help' | 'bad' | 'good';

interface Props {
  tone?: BarTone;
  /** Shows Zoya beside the message. Leave out where she is already on screen. */
  face?: ZoyaMood;
  title?: ReactNode;
  children?: ReactNode;
  /** Changes with every new message, so the same words are read out again. */
  messageKey?: string;
  /** Buttons, main one last. */
  actions?: ReactNode;
}

/** The one place for help, results and the next button. Its height never changes, so nothing above it moves. */
export default function HelpBar({ tone = 'plain', face, title, children, messageKey, actions }: Props) {
  const [zoya] = useZoya();
  return (
    <footer className={`${styles.bar} ${styles[tone]}`}>
      <div className={styles.message}>
        {zoya && face && <ZoyaAvatar mood={face} size={56} />}
        <div className={styles.words} role="status" tabIndex={-1}>
          <div key={messageKey} className={styles.fresh}>
            {title && <strong className={styles.title}>{title}</strong>}
            {children && <div className={styles.body}>{children}</div>}
          </div>
        </div>
      </div>
      <div className={styles.actions}>{actions}</div>
    </footer>
  );
}
