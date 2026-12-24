import { Link, useParams } from 'react-router-dom';
import TopicStartCard from '../components/TopicStartCard';
import { useAuth } from '../contexts/AuthContext';
import { useCourse } from '../hooks/useCourse';
import { useProgress } from '../hooks/useProgress';
import { useTopicStart } from '../hooks/useTopicStart';
import { isCoreLevel, levelXp, moduleOrderOf } from '../lib/engagement';
import { formatMinutes, formatModuleName } from '../lib/format';
import { phaseStyle } from '../lib/phases';
import { isLevelUnlocked } from '../lib/unlocks';
import styles from './LearnPage.module.css';

/** One topic: its progress, a Continue button and its levels. */
export default function ModulePage() {
  const { moduleId = '' } = useParams<{ moduleId: string }>();
  const { profile } = useAuth();
  const { curriculum, levels: allLevels, loading } = useCourse();
  const { passed } = useProgress();
  const [start, chooseStart] = useTopicStart(moduleId);

  if (loading) return <div className={styles.page}><div className={`skeleton ${styles.moduleSkeleton}`} role="status" aria-label="Loading topic" /></div>;

  const phase = curriculum?.phases.find((item) => item.weeks.some((week) => week.modules.includes(moduleId)));
  const week = phase?.weeks.find((item) => item.modules.includes(moduleId));
  const levels = allLevels.filter((level) => level.module === moduleId).sort((a, b) => a.order - b.order);

  if (levels.length === 0) {
    return (
      <div className={styles.page}>
        <h1 className={styles.heading}>{phase ? formatModuleName(moduleId) : 'Topic not found'}</h1>
        <p className={styles.subtitle}>{phase ? 'No levels are published in this topic yet.' : 'This topic may have been renamed.'}</p>
        <Link to="/learn" className={`btn btn-secondary ${styles.emptyAction}`}>Browse all topics</Link>
      </div>
    );
  }

  const core = levels.filter(isCoreLevel);
  const extras = levels.filter((level) => !isCoreLevel(level));
  const done = core.filter((level) => passed.has(level.id)).length;
  const percent = core.length ? Math.round((done / core.length) * 100) : 0;
  const remaining = core.filter((level) => !passed.has(level.id));
  const next = remaining[0];
  const minutesLeft = remaining.reduce((sum, level) => sum + (level.estimated_minutes || 0), 0);
  const order = moduleOrderOf(curriculum);
  const nextModule = order.slice(order.indexOf(moduleId) + 1).find((id) => allLevels.some((level) => level.module === id));

  return (
    <div className={styles.page} style={{ '--phase-color': phaseStyle(phase?.id ?? 0).color } as React.CSSProperties}>
      <Link to={phase ? `/learn?phase=${phase.id}` : '/learn'} className={styles.breadcrumb}>← {phase ? `Phase ${phase.id}: ${phase.title}` : 'All topics'}</Link>
      <header className={styles.moduleHeader}>
        {week && <span className={styles.moduleWeek}>Week {week.week} · {week.title}</span>}
        <h1 className={styles.moduleTitle}>{formatModuleName(moduleId)}</h1>
        <div className={styles.moduleBar} role="progressbar" aria-label="Topic progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
          <div className={styles.moduleBarFill} style={{ width: `${percent}%` }} />
        </div>
        <div className={styles.moduleMeta}>
          <span>{done}/{core.length} levels passed</span>
          <span>{next ? `About ${formatMinutes(minutesLeft)} left` : 'Topic complete 🎉'}</span>
        </div>
        {next ? (
          <Link className="btn btn-primary" to={`/level/${next.id}`}>{done === 0 ? 'Start' : 'Continue'}: {next.title} →</Link>
        ) : nextModule ? (
          <Link className="btn btn-primary" to={`/learn/module/${nextModule}`}>Next topic: {formatModuleName(nextModule)} →</Link>
        ) : null}
      </header>

      {next && <TopicStartCard key={moduleId} moduleId={moduleId} value={start ?? (done > 0 ? 'never' : undefined)} onChoose={chooseStart} />}

      <ol className={styles.levelList}>
        {[...core, ...extras].map((level, index) => {
          const isPassed = passed.has(level.id);
          const unlocked = isLevelUnlocked(level, allLevels, passed, profile?.unlock_all_levels);
          const isNext = level.id === next?.id;
          return (
            <li key={level.id}>
              <Link to={`/level/${level.id}`} className={`${styles.levelRow} ${isNext ? styles.levelNext : ''} ${unlocked ? '' : styles.lockedLink}`}>
                <span className={`${styles.levelNumber} ${isPassed ? styles.levelNumberDone : ''}`} aria-hidden="true">{isPassed ? '✓' : !unlocked ? '🔒' : isCoreLevel(level) ? index + 1 : '★'}</span>
                <span className={styles.levelName}>
                  {level.title}
                  <span className="sr-only">{isPassed ? ', passed' : unlocked ? '' : ', locked'}</span>
                  <small>{isCoreLevel(level) ? '' : 'Real-world extra · '}{level.type} · {level.estimated_minutes} min</small>
                </span>
                <span className={isPassed ? styles.xpEarned : styles.xp}>{isPassed ? '' : '+'}{levelXp(level)} XP</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
