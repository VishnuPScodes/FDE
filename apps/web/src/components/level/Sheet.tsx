import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import styles from './Sheet.module.css';

/** More to read, on demand: opens over the workspace and just above the help bar. */
export default function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const panel = useRef<HTMLElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    const opener = document.activeElement;
    panel.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close.current(); };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  return (
    <section ref={panel} className={styles.sheet} aria-label={title} tabIndex={-1}>
      <div className={styles.head}><h2>{title}</h2><button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>Close</button></div>
      <div className={styles.body}>{children}</div>
    </section>
  );
}
