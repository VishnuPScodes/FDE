import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { LevelMeta } from '../../lib/content-loader';
import LevelFeedback from '../LevelFeedback';
import { useStage } from './stage';
import styles from './MoreMenu.module.css';

interface Props {
  level: LevelMeta;
  /** Such as "Python basics, 3 of 15". */
  position: string;
  previous?: LevelMeta;
  next?: LevelMeta;
}

const DIFFICULTY = ['', 'easy', 'easy', 'medium', 'hard', 'very hard'];

/** Everything about a level that is not the level: neighbours, starting again, and telling us what was unclear. */
export default function MoreMenu({ level, position, previous, next }: Props) {
  const { resetWorkspace } = useStage();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) { setConfirming(false); return; }
    const onPointer = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    window.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('pointerdown', onPointer); window.removeEventListener('keydown', onKey); };
  }, [open]);

  return (
    <div ref={root} className={styles.root}>
      <button ref={button} type="button" className={styles.button} aria-expanded={open} aria-label="More about this level" title="More" onClick={() => setOpen(!open)}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>
      </button>
      {open && (
        <div className={styles.panel}>
          <div>
            <strong>{level.title}</strong>
            <p>{position}</p>
            <p>About {level.estimated_minutes} min, {DIFFICULTY[level.difficulty] ?? 'medium'}</p>
          </div>
          <nav className={styles.links} aria-label="Levels in this topic">
            {previous && <Link to={`/level/${previous.id}`}><small>Previous level</small>{previous.title}</Link>}
            {next && <Link to={`/level/${next.id}`}><small>Next level</small>{next.title}</Link>}
          </nav>
          <p className={styles.keys}>{"Ctrl/Cmd+Enter checks your work. Ctrl/Cmd+' gives a hint. Escape, then Tab, leaves the editor."}</p>
          {resetWorkspace && (confirming ? (
            <div className={styles.confirm} role="group" aria-label="Confirm reset">
              <span>Erase your work on this level?</span>
              <button type="button" className="btn btn-secondary btn-sm" autoFocus onClick={() => { setOpen(false); resetWorkspace(); }}>Yes, reset</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(false)}>Cancel</button>
            </div>
          ) : <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirming(true)}>Reset level</button>)}
          <LevelFeedback levelId={level.id} />
        </div>
      )}
    </div>
  );
}
