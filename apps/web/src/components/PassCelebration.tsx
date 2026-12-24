import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import type { LevelMeta } from '../lib/content-loader';
import { useDailyGoal } from '../hooks/useDailyGoal';
import { useProgress } from '../hooks/useProgress';
import { dayStreak, levelXp, passedToday, rankFor, totalXp } from '../lib/engagement';
import { passLine } from '../lib/zoya';
import { useZoya } from '../hooks/useZoya';
import Icon from './Icon';
import ZoyaAvatar from './ZoyaAvatar';
import styles from './PassCelebration.module.css';

interface Props {
  level: LevelMeta;
  nextLevel: LevelMeta | undefined;
  levels: LevelMeta[];
  onClose: () => void;
}

const CONFETTI = Array.from({ length: 28 }, (_, index) => ({
  left: `${(index * 37) % 100}%`,
  animationDelay: `${(index % 7) * 70}ms`,
  background: ['#c9f73a', '#f4f5ee', '#22c55e', '#f59e0b', '#ec4899'][index % 5],
}));

/** Shown the first time a level is passed: what it earned, and the next step. */
export default function PassCelebration({ level, nextLevel, levels, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { rows, passed } = useProgress();
  const [goal] = useDailyGoal();
  const [zoya] = useZoya();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const gained = levelXp(level);
  const xp = totalXp(levels, passed);
  const rank = rankFor(xp);
  const rankedUp = rank.number > rankFor(xp - gained).number;
  const today = passedToday(rows);
  const streak = dayStreak(rows);

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="pass-title"
      onClose={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
    >
      <div className={styles.confetti} aria-hidden="true">{CONFETTI.map((style, index) => <i key={index} style={style} />)}</div>
      <div className={styles.body}>
        {zoya && <div className={styles.zoya}><ZoyaAvatar mood="celebrating" size={96} /></div>}
        <h2 id="pass-title" className={styles.title}>{rankedUp ? `New rank: ${rank.name}` : 'Level passed'}</h2>
        <p>{zoya ? passLine(level) : level.title}</p>
        <p className={styles.xp}>+{gained} XP</p>
        <div className={styles.bar}><span style={{ width: `${rank.percent}%` }} /></div>
        <p className={styles.note}>{rank.next ? `${rank.toNext.toLocaleString()} XP to ${rank.next}` : 'Top rank reached'}</p>
        <ul className={styles.facts}>
          <li><Icon name="flame" size={20} />{streak} day streak</li>
          <li><Icon name={today >= goal ? 'check' : 'target'} size={20} />{today >= goal ? 'Daily goal reached' : `${today}/${goal} today`}</li>
        </ul>
        <div className={styles.actions}>
          <Link className="btn btn-primary btn-lg" to={nextLevel ? `/level/${nextLevel.id}` : '/learn'}>{nextLevel ? `Next: ${nextLevel.title}` : 'Browse topics'} →</Link>
          <button type="button" className="btn btn-ghost" onClick={() => dialogRef.current?.close()}>Review my solution</button>
        </div>
      </div>
    </dialog>
  );
}
