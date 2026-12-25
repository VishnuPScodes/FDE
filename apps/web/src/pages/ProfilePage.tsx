import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import { useAuth } from '../contexts/AuthContext';
import { useCourse } from '../hooks/useCourse';
import { useLearningState } from '../hooks/useLearningState';
import { useMissions } from '../hooks/useMissions';
import { useProgress } from '../hooks/useProgress';
import { activityWeeks, badgesFor, isCoreLevel, moduleOrderOf, rankFor, streakInfo, totalXp } from '../lib/engagement';
import { formatModuleName } from '../lib/format';
import { signUpPath } from '../lib/guest';
import { localDay } from '../lib/learning-state';
import { finishedMissions } from '../lib/missions';
import { PHASE_INFO } from '../prerender/phase-info';
import styles from './ProfilePage.module.css';

const ACTIVITY_WEEKS = 26;

/** What the learner has built and practised. Account and devices live in Settings. */
export default function ProfilePage() {
  const { profile, isGuest } = useAuth();
  const { curriculum, levels, loading, error } = useCourse();
  const { rows, passed } = useProgress();
  const { state } = useLearningState();
  const missions = useMissions();

  if (loading) return <div className={styles.page}><div className={`skeleton ${styles.skeleton}`} role="status" aria-label="Loading your profile" /></div>;
  if (error) return <div className={styles.page} role="alert"><h1>Your profile</h1><p>Your progress could not be loaded. Reload the page to try again.</p></div>;

  const xp = totalXp(levels, passed, state);
  const rank = rankFor(xp);
  const streak = streakInfo(rows, state);
  const finished = finishedMissions(missions, passed);
  const badges = badgesFor(rows, levels, curriculum, state);
  const earned = badges.filter((badge) => badge.earned);
  const nextBadge = badges.filter((badge) => !badge.earned).sort((a, b) => b.value / b.target - a.value / a.target)[0];
  const projects = (curriculum?.phases ?? []).flatMap((phase) => {
    const level = levels.find((item) => item.id === phase.project);
    return level ? [{ level, phase: phase.title, shipped: passed.has(level.id) }] : [];
  });
  const phases = (curriculum?.phases ?? []).filter((phase) => {
    const modules = new Set(phase.weeks.flatMap((week) => week.modules));
    const own = levels.filter((level) => modules.has(level.module) && isCoreLevel(level));
    return own.length > 0 && own.every((level) => passed.has(level.id));
  });
  const shipped = projects.filter((project) => project.shipped).length;
  const skills = moduleOrderOf(curriculum).flatMap((module) => {
    const own = levels.filter((level) => level.module === module && isCoreLevel(level));
    const done = own.filter((level) => passed.has(level.id)).length;
    return done > 0 ? [{ module, done, total: own.length }] : [];
  });
  const days = activityWeeks(rows, ACTIVITY_WEEKS, new Date(), state).flat();

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        {profile?.avatar_url && <img src={profile.avatar_url} alt="" referrerPolicy="no-referrer" />}
        <div>
          <h1>{profile?.full_name ?? 'Your progress'}</h1>
          {profile && <p>Learning since {new Date(profile.created_at).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</p>}
          {isGuest && <p>Saved in this browser only. <Link to={signUpPath('/profile')}>Create a free account</Link> to keep it.</p>}
        </div>
      </header>

      <section className={styles.rank} aria-label="Rank">
        <h2>{rank.name}</h2>
        <div className={styles.rankBar} role="progressbar" aria-valuenow={rank.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Progress to next rank"><span style={{ width: `${rank.percent}%` }} /></div>
        <p>{xp.toLocaleString()} XP{rank.next ? `, ${rank.toNext.toLocaleString()} more to ${rank.next}` : ''}</p>
      </section>

      <dl className={styles.numbers}>
        <div><dt>Projects shipped</dt><dd>{shipped}</dd></div>
        <div><dt>Missions finished</dt><dd>{finished.length}</dd></div>
        <div><dt>Longest streak</dt><dd>{streak.longest}<span>{streak.longest === 1 ? 'day' : 'days'}</span></dd></div>
        <div><dt>Days of learning</dt><dd>{streak.totalDays}</dd></div>
      </dl>

      {phases.length > 0 && (
        <section aria-labelledby="phases-title">
          <h2 id="phases-title">What you can do now</h2>
          <ul className={styles.missions}>
            {phases.map((phase) => <li key={phase.id}><Link to={`/learn?phase=${phase.id}`}><strong>{phase.title}</strong><span>{PHASE_INFO[phase.id]?.promise}</span></Link></li>)}
          </ul>
        </section>
      )}

      <section aria-labelledby="projects-title">
        <h2 id="projects-title">Projects</h2>
        <ul className={styles.projects}>
          {projects.map(({ level, phase, shipped: done }) => (
            <li key={level.id} className={done ? styles.shipped : ''}>
              <Link to={`/level/${level.id}`}><span>{done ? <><Icon name="check" size={18} /> Shipped</> : phase}</span><strong>{level.title}</strong></Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="skills-title">
        <h2 id="skills-title">Skills practised</h2>
        {skills.length === 0 ? <p>Topics you work on appear here. <Link to="/learn">See the path</Link></p> : (
          <ul className={styles.skills}>
            {skills.map(({ module, done, total }) => (
              <li key={module}>
                <Link to={`/learn/module/${module}`}><strong>{formatModuleName(module)}</strong><span>{done} of {total}</span><i aria-hidden="true"><b style={{ width: `${(done / total) * 100}%` }} /></i></Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {finished.length > 0 && (
        <section aria-labelledby="missions-title">
          <h2 id="missions-title">Missions finished</h2>
          <ul className={styles.missions}>
            {[...finished].reverse().map((mission) => <li key={mission.id}><Link to={`/learn/module/${mission.module}#${mission.id}`}><strong>{mission.title}</strong><span>{mission.customer}</span></Link></li>)}
          </ul>
        </section>
      )}

      <section aria-labelledby="badges-title">
        <h2 id="badges-title">Badges</h2>
        <ul className={styles.badges}>
          {earned.map((badge) => <li key={badge.id}><span aria-hidden="true">{badge.icon}</span><strong>{badge.name}</strong><small>{badge.description}</small></li>)}
          {nextBadge && <li className={styles.nextBadge}><span aria-hidden="true">{nextBadge.icon}</span><strong>{nextBadge.name}</strong><small>Next: {nextBadge.description.toLowerCase()}, {nextBadge.value} of {nextBadge.target}</small></li>}
        </ul>
      </section>

      <section aria-labelledby="activity-title">
        <h2 id="activity-title">Activity</h2>
        <div className={styles.activity} role="img" aria-label={`${streak.totalDays} ${streak.totalDays === 1 ? 'day' : 'days'} of learning in total. The grid shows the last ${ACTIVITY_WEEKS} weeks.`}>
          {days.map((day) => (
            <span
              key={localDay(day.date)}
              className={day.future ? styles.dayFuture : day.count > 1 ? styles.dayFull : day.count === 1 ? styles.dayPart : streak.rested.has(localDay(day.date)) ? styles.dayRest : ''}
              title={day.future ? undefined : `${day.date.toLocaleDateString('en', { day: 'numeric', month: 'short' })}: ${day.count > 0 ? 'active' : streak.rested.has(localDay(day.date)) ? 'rest day' : 'no activity'}`}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
