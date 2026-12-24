import { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import ZoyaAvatar from '../components/ZoyaAvatar';
import { useAuth } from '../contexts/AuthContext';
import { useCourse } from '../hooks/useCourse';
import { useDailyGoal } from '../hooks/useDailyGoal';
import { useProgress } from '../hooks/useProgress';
import { useZoya } from '../hooks/useZoya';
import { DAILY_GOALS, activityWeeks, badgesFor, dayStreak, isCoreLevel, levelXp, longestStreak, orderedCoreLevels, passedToday, rankFor, readLastLevelId, resumeLevel, totalXp } from '../lib/engagement';
import { formatModuleName } from '../lib/format';
import { greeting } from '../lib/zoya';
import styles from './DashboardPage.module.css';

const DAY_NAMES = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const ACTIVITY_WEEKS = 20;

function formatDuration(seconds: number): string {
  if (seconds < 3600) return `${Math.round(seconds / 60)} minutes`;
  return `${(seconds / 3600).toFixed(1)} hours`;
}

export default function DashboardPage() {
  const { profile } = useAuth();
  const { curriculum, levels, loading } = useCourse();
  const { rows, passed } = useProgress();
  const [goal, setGoal] = useDailyGoal();
  const [zoya] = useZoya();
  const [goalError, setGoalError] = useState('');
  const chooseGoal = (value: number) => {
    setGoalError('');
    setGoal(value).catch((err: unknown) => setGoalError(err instanceof Error ? err.message : String(err)));
  };

  if (loading) return <div className={styles.page}><div className={`skeleton ${styles.heroSkeleton}`} role="status" aria-label="Loading your next level" /></div>;

  const firstName = (profile?.full_name as string | null | undefined)?.split(' ')[0] ?? 'there';
  const ordered = orderedCoreLevels(levels, curriculum);
  const completed = ordered.filter((level) => passed.has(level.id)).length;
  const next = resumeLevel(ordered, levels, passed, readLastLevelId());
  const topic = next ? levels.filter((level) => level.module === next.module && isCoreLevel(level)).sort((a, b) => a.order - b.order) : [];
  const xp = totalXp(levels, passed);
  const rank = rankFor(xp);
  const streak = dayStreak(rows);
  const today = passedToday(rows);
  const weeks = activityWeeks(rows, ACTIVITY_WEEKS);
  const thisWeek = weeks[weeks.length - 1]!;
  const badges = badgesFor(rows, levels, curriculum);
  const earned = badges.filter((badge) => badge.earned);
  const nextBadge = badges.filter((badge) => !badge.earned).sort((a, b) => b.value / b.target - a.value / a.target)[0];
  const currentPhase = curriculum?.phases.find((phase) => phase.weeks.some((week) => next && week.modules.includes(next.module)))?.id;

  return (
    <div className={styles.page}>
      {/* ── The one thing to do now ── */}
      <section className={styles.hero} aria-label="Continue learning">
        <div className={styles.heroText}>
          <p className={styles.hello}>{passed.size === 0 ? 'Welcome' : 'Hey'} {firstName}{next ? (completed === 0 ? ', start here' : ', you’re up next') : ''}</p>
          <h1>{next ? next.title : 'You finished every level'}</h1>
          <div className={styles.heroActions}>
            <Link className={styles.go} to={next ? `/level/${next.id}` : '/learn'}>{!next ? 'Replay a topic' : completed === 0 ? 'Start' : 'Continue'}<Icon name="right" size={26} /></Link>
            {next && <p>{next.estimated_minutes} min, +{levelXp(next)} XP</p>}
          </div>
        </div>
        {zoya && (
          <div className={styles.zoya}>
            <p><span className="sr-only">Zoya says: </span>{greeting({ passedCount: passed.size, streak, today, goal, topic: next && formatModuleName(next.module) })}</p>
            <ZoyaAvatar mood={today >= goal ? 'celebrating' : 'hello'} size={168} />
          </div>
        )}
        {next && (
          <Link to={`/learn/module/${next.module}`} className={styles.heroTopic}>
            <span>{formatModuleName(next.module)}</span>
            <span className={styles.segments} aria-hidden="true">{topic.map((level) => <i key={level.id} className={passed.has(level.id) ? styles.segDone : level.id === next.id ? styles.segNow : ''} />)}</span>
            <span>{topic.filter((level) => passed.has(level.id)).length} of {topic.length}</span>
          </Link>
        )}
      </section>

      {/* ── This week ── */}
      <div className={styles.two}>
        <section className={styles.panel} aria-label="Streak and daily goal">
          <p className={styles.big}>{streak}<span>day streak</span></p>
          <ol className={styles.week}>
            {thisWeek.map((day, index) => (
              <li key={day.date.toDateString()} className={`${day.count > 0 ? styles.dayDone : ''} ${!day.future && thisWeek[index + 1]?.future !== false ? styles.dayToday : ''}`}>
                <span aria-hidden="true">{day.count > 0 ? <Icon name="check" size={20} /> : null}</span>
                <b aria-hidden="true">{DAY_NAMES[index]}</b>
                <span className="sr-only">{day.date.toLocaleDateString('en', { weekday: 'long' })}: {day.count} passed</span>
              </li>
            ))}
          </ol>
          <fieldset className={styles.goalPicker}>
            <legend>{today >= goal ? `Done for today: ${today} of ${goal}` : `Today: ${today} of ${goal}`}</legend>
            {DAILY_GOALS.map((value) => <button key={value} type="button" aria-label={`${value} a day`} aria-pressed={goal === value} onClick={() => chooseGoal(value)}>{value}</button>)}
          </fieldset>
          {goalError && <p role="alert">{goalError}</p>}
        </section>

        <section className={styles.panel} aria-label="Rank and badges">
          <p className={styles.rank}>{rank.name}</p>
          <div className={styles.rankBar} role="progressbar" aria-valuenow={rank.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Progress to next rank"><span style={{ width: `${rank.percent}%` }} /></div>
          <p>{xp.toLocaleString()} XP{rank.next ? `, ${rank.toNext.toLocaleString()} more to ${rank.next}` : ''}</p>
          <div className={styles.badges}>
            {earned.slice(-5).map((badge) => <span key={badge.id} title={`${badge.name}: ${badge.description}`} role="img" aria-label={badge.name}>{badge.icon}</span>)}
            {nextBadge && (
              <p className={styles.nextBadge}><span aria-hidden="true">{nextBadge.icon}</span><span><strong>{nextBadge.name}</strong>{nextBadge.description}, {nextBadge.value} of {nextBadge.target}</span></p>
            )}
          </div>
        </section>
      </div>

      {/* ── The whole way ── */}
      <section className={styles.path} aria-labelledby="path-title">
        <h2 id="path-title">{completed === 0 ? 'Where this goes' : `${completed} down, ${ordered.length - completed} to go`}</h2>
        <ol>
          {(curriculum?.phases ?? []).map((phase) => {
            const modules = new Set(phase.weeks.flatMap((week) => week.modules));
            const own = ordered.filter((level) => modules.has(level.module));
            const done = own.filter((level) => passed.has(level.id)).length;
            return (
              <li key={phase.id} className={phase.id === currentPhase ? styles.here : ''}>
                <Link to={`/learn?phase=${phase.id}`} style={{ '--done': own.length ? done / own.length : 0 } as React.CSSProperties}>
                  <strong>{phase.title}</strong>
                  <span>{phase.id === currentPhase ? 'You are here' : done === own.length && done > 0 ? 'Finished' : ''}</span>
                  <b>{done}/{own.length}</b>
                </Link>
              </li>
            );
          })}
        </ol>
      </section>

      <section className={styles.log} aria-label="Activity">
        <div className={styles.activity} aria-hidden="true">
          {weeks.flat().map((day) => <span key={day.date.toDateString()} className={day.future ? styles.dayFuture : day.count === 0 ? '' : day.count >= goal ? styles.dayFull : styles.dayPart} title={day.future ? undefined : `${day.date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}: ${day.count} passed`} />)}
        </div>
        <p>{formatDuration(rows.reduce((sum, row) => sum + (row.time_spent_sec || 0), 0))} of learning so far. Longest streak: {longestStreak(rows)} {longestStreak(rows) === 1 ? 'day' : 'days'}. {earned.length} of {badges.length} badges.</p>
      </section>
    </div>
  );
}
