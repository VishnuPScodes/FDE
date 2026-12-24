import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useCourse } from '../hooks/useCourse';
import { useDailyGoal } from '../hooks/useDailyGoal';
import { useProgress } from '../hooks/useProgress';
import { DAILY_GOALS, activityWeeks, badgesFor, dayStreak, isCoreLevel, levelXp, longestStreak, orderedCoreLevels, passedToday, rankFor, readLastLevelId, resumeLevel, totalXp } from '../lib/engagement';
import type { ActivityDay } from '../lib/engagement';
import { greeting } from '../lib/zoya';
import ZoyaSays from '../components/ZoyaSays';
import { formatModuleName } from '../lib/format';
import { phaseStyle } from '../lib/phases';
import styles from './DashboardPage.module.css';

const ACTIVITY_WEEKS = 16;

function formatDuration(seconds: number): string {
  if (seconds < 3600) return `${Math.round(seconds / 60)}m`;
  return `${(seconds / 3600).toFixed(1)}h`;
}

export default function DashboardPage() {
  const { profile } = useAuth();
  const { curriculum, levels, loading } = useCourse();
  const { rows, passed } = useProgress();
  const [goal, setGoal] = useDailyGoal();
  const [goalError, setGoalError] = useState('');
  const chooseGoal = (value: number) => {
    setGoalError('');
    setGoal(value).catch((err: unknown) => setGoalError(err instanceof Error ? err.message : String(err)));
  };

  const firstName = (profile?.full_name as string | null | undefined)?.split(' ')[0] ?? 'Learner';
  const ordered = orderedCoreLevels(levels, curriculum);
  const completed = ordered.filter((level) => passed.has(level.id)).length;
  const next = resumeLevel(ordered, levels, passed, readLastLevelId());
  const topic = next ? levels.filter((level) => level.module === next.module && isCoreLevel(level)) : [];
  const topicDone = topic.filter((level) => passed.has(level.id)).length;
  const xp = totalXp(levels, passed);
  const rank = rankFor(xp);
  const streak = dayStreak(rows);
  const today = passedToday(rows);
  const goalDone = today >= goal;
  const left = goal - today;
  const badges = badgesFor(rows, levels, curriculum);
  const nextPhase = next && curriculum?.phases.find((phase) => phase.weeks.some((week) => week.modules.includes(next.module)));

  return (
    <div className={styles.page}>
      <h1 className={styles.greeting}>{passed.size === 0 ? 'Welcome' : 'Welcome back'}, {firstName}</h1>
      {!loading && <ZoyaSays size={60}>{greeting({ passedCount: passed.size, streak, today, goal, topic: next && formatModuleName(next.module) })}</ZoyaSays>}

      <div className={styles.top}>
        {/* ── Continue ── */}
        {loading ? <div className={`skeleton ${styles.heroSkeleton}`} role="status" aria-label="Loading your next level" /> : next ? (
          <section className={styles.hero} aria-label="Continue learning">
            <p className={styles.heroTopic}>{nextPhase ? `Phase ${nextPhase.id} · ` : ''}{formatModuleName(next.module)}</p>
            <h2 className={styles.heroTitle}>{next.title}</h2>
            <p className={styles.heroMeta}>{next.estimated_minutes} min · +{levelXp(next)} XP · {topicDone} of {topic.length} done in this topic</p>
            <div className={styles.heroActions}>
              <Link className={styles.heroButton} to={`/level/${next.id}`}>{completed === 0 ? 'Start your first level' : 'Continue'} →</Link>
              <Link className={styles.heroLink} to={`/learn/module/${next.module}`}>See topic</Link>
            </div>
          </section>
        ) : (
          <section className={styles.hero}>
            <h2 className={styles.heroTitle}>You finished every level 🎉</h2>
            <p className={styles.heroMeta}>Replay any topic to stay sharp.</p>
            <div className={styles.heroActions}><Link className={styles.heroButton} to="/learn">Browse topics →</Link></div>
          </section>
        )}

        {/* ── Today ── */}
        <section className={styles.card} aria-label="Today's goal">
          <div className={styles.goal}>
            <div className={styles.ring} style={{ '--ring': `${Math.min(today / goal, 1) * 360}deg` } as React.CSSProperties}>
              <span>{today}/{goal}</span>
            </div>
            <div>
              <h2 className={styles.cardTitle}>{goalDone ? 'Goal reached' : "Today's goal"}</h2>
              <p className={styles.cardText}>
                {goalDone ? 'Nice work. Anything more today is a bonus.' : `${left} more ${left === 1 ? 'level' : 'levels'} to go.`}
              </p>
            </div>
          </div>
          <fieldset className={styles.goalPicker}>
            <legend>Levels per day</legend>
            {DAILY_GOALS.map((value) => (
              <button key={value} type="button" aria-pressed={goal === value} onClick={() => chooseGoal(value)}>{value}</button>
            ))}
          </fieldset>
          {goalError && <p className={styles.cardText} role="alert">{goalError}</p>}
        </section>
      </div>

      {/* ── Stats ── */}
      <div className={styles.statsRow}>
        <div className={`${styles.card} ${styles.rankCard}`}>
          <span className={styles.statLabel}>Rank {rank.number}</span>
          <span className={styles.statValue}>{rank.name}</span>
          <div className={styles.progressBar} role="progressbar" aria-valuenow={rank.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Progress to next rank">
            <div className={styles.progressFill} style={{ width: `${rank.percent}%` }} />
          </div>
          <span className={styles.statNote}>{xp.toLocaleString()} XP{rank.next ? ` · ${rank.toNext.toLocaleString()} to ${rank.next}` : ''}</span>
        </div>
        <Stat label="Streak" value={`${streak} ${streak === 1 ? 'day' : 'days'}`} note={streak > 0 && today === 0 ? 'Pass a level today to extend it' : `Best: ${Math.max(streak, longestStreak(rows))}`} />
        <Stat label="Levels passed" value={String(completed)} note={`of ${ordered.length}`} />
        <Stat label="Time learning" value={formatDuration(rows.reduce((sum, row) => sum + (row.time_spent_sec || 0), 0))} note="all time" />
      </div>

      <div className={styles.split}>
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Activity</h2>
          <Activity weeks={activityWeeks(rows, ACTIVITY_WEEKS)} goal={goal} />
        </section>
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Badges <span className={styles.count}>{badges.filter((badge) => badge.earned).length}/{badges.length}</span></h2>
          <ul className={styles.badges}>
            {badges.map((badge) => (
              <li key={badge.id} className={badge.earned ? styles.badge : styles.badgeLocked} title={badge.description}>
                <span className={styles.badgeIcon} aria-hidden="true">{badge.icon}</span>
                <span className={styles.badgeName}>{badge.name}</span>
                <span className={styles.badgeNote}>{badge.earned ? 'Earned' : `${badge.value}/${badge.target}`}</span>
                <span className="sr-only">{badge.description}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <h2 className={styles.sectionTitle}>Your path</h2>
      <div className={styles.phasesGrid}>
        {(curriculum?.phases ?? []).map((phase) => {
          const weeks = phase.weeks.map((week) => week.week);
          const modules = new Set(phase.weeks.flatMap((week) => week.modules));
          const phaseLevels = ordered.filter((level) => modules.has(level.module));
          const done = phaseLevels.filter((level) => passed.has(level.id)).length;
          const progress = phaseLevels.length ? Math.round((done / phaseLevels.length) * 100) : 0;
          const style = phaseStyle(phase.id);
          return (
            <Link key={phase.id} to={`/learn?phase=${phase.id}`} className={styles.phaseCard} style={{ '--phase-color': style.color } as React.CSSProperties}>
              <div className={styles.phaseCardTop}>
                <span className={styles.phaseEmoji} aria-hidden="true">{style.icon}</span>
                <div>
                  <span className={styles.phaseLabel}>Phase {phase.id}</span>
                  <h3 className={styles.phaseTitle}>{phase.title}</h3>
                </div>
              </div>
              <div className={styles.progressBar} role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label={`${phase.title} progress`}>
                <div className={styles.progressFill} style={{ width: `${progress}%` }} />
              </div>
              <div className={styles.phaseCardBottom}>
                <span>{done}/{phaseLevels.length} levels</span>
                <span>Weeks {Math.min(...weeks)}–{Math.max(...weeks)}</span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className={styles.card}>
      <span className={styles.statLabel}>{label}</span>
      <span className={styles.statValue}>{value}</span>
      <span className={styles.statNote}>{note}</span>
    </div>
  );
}

function Activity({ weeks, goal }: { weeks: ActivityDay[][]; goal: number }) {
  const days = weeks.flat();
  const active = days.filter((day) => day.count > 0).length;
  const total = days.reduce((sum, day) => sum + day.count, 0);
  const summary = total === 0 ? 'Your active days will show up here.' : `${total} ${total === 1 ? 'level' : 'levels'} over ${active} active ${active === 1 ? 'day' : 'days'} in the last ${weeks.length} weeks.`;
  return (
    <>
      <div className={styles.activity} aria-hidden="true">
        {days.map((day) => (
          <span
            key={day.date.toDateString()}
            className={day.future ? styles.dayFuture : day.count === 0 ? styles.day : day.count >= goal ? styles.dayFull : styles.dayPart}
            title={day.future ? undefined : `${day.date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}: ${day.count} passed`}
          />
        ))}
      </div>
      <p className={styles.cardText}>{summary}</p>
    </>
  );
}
