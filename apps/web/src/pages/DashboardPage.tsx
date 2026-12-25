import { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import SavePrompt from '../components/SavePrompt';
import ZoyaAvatar from '../components/ZoyaAvatar';
import { useAuth } from '../contexts/AuthContext';
import { useCourse } from '../hooks/useCourse';
import { useDailyGoal } from '../hooks/useDailyGoal';
import { useDueReview } from '../hooks/useDueReview';
import { useLearningState } from '../hooks/useLearningState';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { useMissions } from '../hooks/useMissions';
import { useProgress } from '../hooks/useProgress';
import { useZoya } from '../hooks/useZoya';
import { DAILY_GOALS, GOAL_MINUTES, activityWeeks, isCoreLevel, levelXp, minutesToday, orderedCoreLevels, readLastLevelId, resumeLevel, streakInfo } from '../lib/engagement';
import { formatModuleName } from '../lib/format';
import { GUEST_LEVEL_LIMIT } from '../lib/guest';
import { localDay } from '../lib/learning-state';
import { missionFor } from '../lib/missions';
import { greeting } from '../lib/zoya';
import styles from './DashboardPage.module.css';

const DAY_NAMES = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
/** Workspaces that are reading, talking or writing, so they suit a phone. */
const PHONE_FRIENDLY = new Set(['quiz', 'roleplay', 'writing']);

/** Today: one clear next step, a short review and the streak. Everything else lives on Learn and Profile. */
export default function DashboardPage() {
  const { profile } = useAuth();
  const { curriculum, levels, loading, error } = useCourse();
  const { rows, passed } = useProgress();
  const { state } = useLearningState();
  const review = useDueReview();
  const missions = useMissions();
  const [zoya] = useZoya();
  const [goal, setGoal] = useDailyGoal();
  const phone = useMediaQuery('(max-width: 860px)');

  if (loading) return <div className={styles.page}><div className={`skeleton ${styles.heroSkeleton}`} role="status" aria-label="Loading your next level" /></div>;
  if (error) return <div className={styles.page} role="alert"><h1>Today</h1><p>Your next level could not be loaded. Reload the page to try again.</p></div>;

  const firstName = profile?.full_name.split(' ')[0];
  const ordered = orderedCoreLevels(levels, curriculum);
  const fresh = passed.size === 0;
  const next = resumeLevel(ordered, levels, passed, readLastLevelId());
  const mission = next && missionFor(next.id, missions);
  // Until a topic has missions, its own levels stand in for one.
  const steps = !next ? [] : mission?.levels ?? levels.filter((level) => level.module === next.module && isCoreLevel(level)).sort((a, b) => a.order - b.order).map((level) => level.id);
  const stepsDone = steps.filter((id) => passed.has(id)).length;
  const minutes = Math.round(minutesToday(rows, levels, state));
  const target = GOAL_MINUTES[goal] ?? GOAL_MINUTES[2]!;
  const hello = !next ? 'Every level is done' : fresh ? 'Welcome' : 'You’re up next';

  const title = next ? next.title : 'You finished the course';

  const reviewCard = <ReviewCard key="review" count={review.count} ready={review.ready} fresh={fresh} />;
  const continueCard = (
    <section key="continue" className={styles.hero} aria-label="Continue learning">
      <div className={styles.title}>
        <p className={styles.hello}>{firstName ? `${hello}, ${firstName}` : hello}</p>
        <h1 className={title.length > 26 ? styles.long : undefined}>{title}</h1>
      </div>
      <div className={styles.heroText}>
        {mission && <p className={styles.problem}><strong>{mission.customer}:</strong> “{mission.problem}”</p>}
        <div className={styles.heroActions}>
          <Link className={styles.go} to={next ? `/level/${next.id}` : '/learn'}>{!next ? 'Replay a topic' : fresh ? 'Start' : 'Continue'}<Icon name="right" size={26} /></Link>
          {next && <p>{next.estimated_minutes} min, +{levelXp(next)} XP</p>}
        </div>
        {next && !PHONE_FRIENDLY.has(next.environment) && <p className={styles.laptop}>Coding levels work best on a laptop. Reviews work well right here.</p>}
      </div>
      {zoya && (
        <div className={styles.zoya}>
          <p><span className="sr-only">Zoya says: </span>{greeting({ passedCount: passed.size, streak: streakInfo(rows, state).current, today: minutes, goal: target, topic: next && formatModuleName(next.module) })}</p>
          <ZoyaAvatar mood={minutes >= target ? 'celebrating' : 'hello'} size={132} />
        </div>
      )}
      {next && (
        <Link to={`/learn/module/${next.module}${mission ? `#${mission.id}` : ''}`} className={styles.mission}>
          <span>{mission ? mission.title : formatModuleName(next.module)}</span>
          <span className={styles.segments} aria-hidden="true">{steps.map((id) => <i key={id} className={passed.has(id) ? styles.segDone : id === next.id ? styles.segNow : ''} />)}</span>
          <span>{stepsDone} of {steps.length}<span className="sr-only"> levels done in this {mission ? 'mission' : 'topic'}</span></span>
        </Link>
      )}
    </section>
  );

  return (
    <div className={styles.page}>
      {passed.size >= GUEST_LEVEL_LIMIT && <div className={styles.save}><SavePrompt passedCount={passed.size} /></div>}
      {/* On a phone a waiting review comes first, in reading order too. */}
      {phone && review.count > 0 ? [reviewCard, continueCard] : [continueCard, reviewCard]}
      <StreakCard minutes={minutes} goal={goal} onGoal={setGoal} />
    </div>
  );
}

function ReviewCard({ count, ready, fresh }: { count: number; ready: boolean; fresh: boolean }) {
  return (
    <section className={`${styles.panel} ${styles.review} ${count > 0 ? styles.reviewDue : ''}`} aria-labelledby="review-title">
      <h2 id="review-title">Daily review</h2>
      {count > 0 ? (
        <>
          <p>{count} quick {count === 1 ? 'question' : 'questions'} from levels you passed. About {Math.max(1, Math.ceil(count * 0.6))} min.</p>
          <Link className={styles.reviewGo} to="/review">Start review<Icon name="right" size={20} /></Link>
        </>
      ) : (
        <p>{!ready ? 'Checking what is due.' : fresh ? 'Pass a level, and a few quick questions about it will wait here.' : 'Nothing due right now. What you learned comes back here in a day or so.'}</p>
      )}
    </section>
  );
}

function StreakCard({ minutes, goal, onGoal }: { minutes: number; goal: number; onGoal: (goal: number) => Promise<void> }) {
  const { rows } = useProgress();
  const { state } = useLearningState();
  const [error, setError] = useState('');
  const streak = streakInfo(rows, state);
  const week = activityWeeks(rows, 1, new Date(), state)[0]!;
  const target = GOAL_MINUTES[goal] ?? GOAL_MINUTES[2]!;
  const choose = (value: number) => {
    setError('');
    onGoal(value).catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)));
  };

  return (
    <section className={styles.panel} aria-label="Streak and daily goal">
      <div className={styles.streak}>
        <p className={styles.big}>{streak.current}<span>day streak</span></p>
        <p className={styles.rest}>{streak.restDays > 0 ? `${streak.restDays} rest ${streak.restDays === 1 ? 'day' : 'days'} ready` : 'Rest day after 5 active days'}</p>
      </div>
      <ol className={styles.week}>
        {week.map((day, index) => {
          const key = localDay(day.date);
          const active = day.count > 0;
          const rested = !active && streak.rested.has(key);
          return (
            <li key={key} className={`${active ? styles.dayDone : rested ? styles.dayRest : ''} ${key === localDay(new Date()) ? styles.dayToday : ''}`}>
              <span aria-hidden="true">{active ? <Icon name="check" size={16} /> : rested ? <Icon name="moon" size={16} /> : null}</span>
              <b aria-hidden="true">{DAY_NAMES[index]}</b>
              <span className="sr-only">{day.date.toLocaleDateString('en', { weekday: 'long' })}: {active ? 'active' : rested ? 'rest day' : day.future ? 'to come' : 'no activity'}</span>
            </li>
          );
        })}
      </ol>
      <fieldset className={styles.goalPicker}>
        <legend>{minutes >= target ? `Done for today: ${minutes} min` : `Today: ${minutes} of ${target} min`}</legend>
        {DAILY_GOALS.map((value) => <button key={value} type="button" aria-label={`${GOAL_MINUTES[value]} minutes a day`} aria-pressed={goal === value} onClick={() => choose(value)}>{GOAL_MINUTES[value]} min</button>)}
      </fieldset>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
