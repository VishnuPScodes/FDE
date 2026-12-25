import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import styles from './PlayerFrame.module.css';

interface Props {
  /** Where the close button leads, and its name. */
  closeTo: string;
  closeLabel: string;
  /** 0 to 1. Left out while there is nothing to measure. */
  progress?: number;
  /** What the learner is doing, such as "Read, 2 of 5". */
  step?: string;
  /** Controls beside the progress bar. */
  controls?: ReactNode;
  children: ReactNode;
}

/** The whole screen for one level: a close button, one progress bar, and the step underneath. */
export default function PlayerFrame({ closeTo, closeLabel, progress, step, controls, children }: Props) {
  // The app's own header and menu are still behind this screen; keep Tab and screen readers out of them.
  useEffect(() => {
    const covered = ['app-header', 'app-sidebar'].map((id) => document.getElementById(id)).filter((element) => element !== null);
    covered.forEach((element) => { element.inert = true; });
    return () => covered.forEach((element) => { element.inert = false; });
  }, []);

  return (
    <div className={styles.player} data-level-player>
      <header className={styles.top}>
        <Link to={closeTo} className={styles.close} aria-label={closeLabel} title={closeLabel}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </Link>
        {progress !== undefined && (
          <div className={styles.track} role="progressbar" aria-label="Level progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-valuetext={step}>
            <i style={{ transform: `scaleX(${progress})` }} />
          </div>
        )}
        {step && <span className={styles.step} aria-hidden="true">{step}</span>}
        {controls}
      </header>
      {children}
    </div>
  );
}
