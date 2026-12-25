import { useEffect, useRef } from 'react';
import { useProgress } from '../hooks/useProgress';
import { useDailyGoal } from '../hooks/useDailyGoal';
import { useLearningState } from '../hooks/useLearningState';
import { GOAL_MINUTES, levelXp, minutesToday, rankFor, streakInfo, totalXp } from '../lib/engagement';
import type { LevelMeta } from '../lib/content-loader';
import { formatModuleName } from '../lib/format';
import { isBigMoment } from '../lib/moments';
import type { Moment } from '../lib/moments';
import { useZoya } from '../hooks/useZoya';
import Icon from './Icon';
import ZoyaAvatar from './ZoyaAvatar';
import styles from './PassCelebration.module.css';

interface Props {
  moment: Moment;
  level: LevelMeta;
  levels: LevelMeta[];
  onContinue: () => void;
  /** Closed without going on: back to the level. */
  onClose: () => void;
}

const CONFETTI = Array.from({ length: 28 }, (_, index) => ({
  left: `${(index * 37) % 100}%`,
  animationDelay: `${(index % 7) * 70}ms`,
  background: ['#c9f73a', '#f4f5ee', '#22c55e', '#f59e0b', '#ec4899'][index % 5],
}));

/** For the passes that finish something bigger. Confetti for a topic, rank or full week; the customer's reply for a mission. */
export default function PassCelebration({ moment, level, levels, onContinue, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [zoya] = useZoya();
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  const { mission } = moment;
  const big = isBigMoment(moment);
  const topic = formatModuleName(level.module);
  const title = moment.topic ? `${topic} finished` : moment.rank ? `New rank: ${moment.rank.name}` : moment.streak ? `${moment.streak} days in a row` : mission!.title;

  const reply = mission && (
    <figure className={styles.reply}>
      <blockquote>{mission.reply}</blockquote>
      <figcaption>{mission.customer}</figcaption>
    </figure>
  );
  const go = <button type="button" className="btn btn-primary btn-lg" autoFocus onClick={onContinue}>Continue</button>;

  if (!big) {
    return (
      <dialog ref={dialogRef} className={styles.full} aria-labelledby="moment-title" onClose={onClose}>
        <div className={styles.fullBody}>
          <p className={styles.kicker}><Icon name="check" size={20} />Mission finished</p>
          <h2 id="moment-title" className={styles.title}>{title}</h2>
          {reply}
          {go}
        </div>
      </dialog>
    );
  }
  return (
    <dialog ref={dialogRef} className={styles.dialog} aria-labelledby="moment-title" onClose={onClose}>
      <div className={styles.confetti} aria-hidden="true">{CONFETTI.map((style, index) => <i key={index} style={style} />)}</div>
      <div className={styles.body}>
        {zoya && <div className={styles.zoya}><ZoyaAvatar mood="celebrating" size={96} /></div>}
        <h2 id="moment-title" className={styles.title}>{title}</h2>
        {reply ?? <p>{moment.topic ? 'Every level in it, passed.' : moment.rank ? 'Every level you passed added up to this.' : 'A whole week of showing up.'}</p>}
        {moment.topic && moment.rank && <p className={styles.also}>New rank: {moment.rank.name}</p>}
        {(moment.topic || moment.rank) && moment.streak && <p className={styles.also}>{moment.streak} days in a row</p>}
        <Totals level={level} levels={levels} />
        <div className={styles.actions}>{go}</div>
      </div>
    </dialog>
  );
}

function Totals({ level, levels }: { level: LevelMeta; levels: LevelMeta[] }) {
  const { rows, passed } = useProgress();
  const { state } = useLearningState();
  const [goal] = useDailyGoal();
  const rank = rankFor(totalXp(levels, passed, state));
  const target = GOAL_MINUTES[goal] ?? 10;
  const minutes = minutesToday(rows, levels, state);
  return (
    <>
      <p className={styles.xp}>+{levelXp(level)} XP</p>
      <div className={styles.bar}><span style={{ width: `${rank.percent}%` }} /></div>
      <p className={styles.note}>{rank.next ? `${rank.toNext.toLocaleString()} XP to ${rank.next}` : 'Top rank reached'}</p>
      <ul className={styles.facts}>
        <li><Icon name="flame" size={20} />{streakInfo(rows, state).current} day streak</li>
        <li><Icon name={minutes >= target ? 'check' : 'target'} size={20} />{minutes >= target ? 'Daily goal reached' : `${minutes} of ${target} min today`}</li>
      </ul>
    </>
  );
}
