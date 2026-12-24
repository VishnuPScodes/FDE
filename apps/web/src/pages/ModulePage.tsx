import { Link, useParams } from 'react-router-dom';
import TopicStartCard from '../components/TopicStartCard';
import { useAuth } from '../contexts/AuthContext';
import { useCourse } from '../hooks/useCourse';
import { useProgress } from '../hooks/useProgress';
import { useTopicStart } from '../hooks/useTopicStart';
import { isCoreLevel, levelXp, moduleOrderOf } from '../lib/engagement';
import { formatMinutes, formatModuleName } from '../lib/format';
import Icon from '../components/Icon';
import ZoyaAvatar from '../components/ZoyaAvatar';
import { useZoya } from '../hooks/useZoya';
import { isLevelUnlocked } from '../lib/unlocks';
import styles from './LearnPage.module.css';

/** One topic: its progress, a Continue button and its levels. */
export default function ModulePage() {
  const { moduleId = '' } = useParams<{ moduleId: string }>();
  const { profile } = useAuth();
  const { curriculum, levels: allLevels, loading } = useCourse();
  const { passed } = useProgress();
  const [zoya] = useZoya();
  const [start, chooseStart] = useTopicStart(moduleId);

  if (loading) return <div className={styles.page}><div className={`skeleton ${styles.moduleSkeleton}`} role="status" aria-label="Loading topic" /></div>;

  const phase = curriculum?.phases.find((item) => item.weeks.some((week) => week.modules.includes(moduleId)));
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
    <div className={`${styles.page} ${styles.topicPage}`}>
      <div className={styles.topicSide}>
        <Link to={phase ? `/learn?phase=${phase.id}` : '/learn'} className={styles.breadcrumb}><Icon name="back" size={20} />{phase ? phase.title : 'All topics'}</Link>
        <h1 className={styles.topicTitle}>{formatModuleName(moduleId)}</h1>
        <div className={styles.topicBar} role="progressbar" aria-label="Topic progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><span style={{ width: `${percent}%` }} /></div>
        <p className={styles.topicMeta}>{next ? `${done} of ${core.length} done. About ${formatMinutes(minutesLeft)} left.` : 'All done. This one is yours now.'}</p>
        {next ? (
          <Link className={`btn btn-primary ${styles.topicGo}`} to={`/level/${next.id}`}>{done === 0 ? 'Start' : 'Continue'}<Icon name="right" size={22} /></Link>
        ) : nextModule ? (
          <Link className={`btn btn-primary ${styles.topicGo}`} to={`/learn/module/${nextModule}`}>Next: {formatModuleName(nextModule)}<Icon name="right" size={22} /></Link>
        ) : null}
        {next && <div className={styles.topicStart}><TopicStartCard key={moduleId} moduleId={moduleId} value={start ?? (done > 0 ? 'never' : undefined)} onChoose={chooseStart} /></div>}
      </div>

      <ol className={styles.trail}>
        {[...core, ...extras].map((level, index) => {
          const isPassed = passed.has(level.id);
          const unlocked = isLevelUnlocked(level, allLevels, passed, profile?.unlock_all_levels);
          const isNext = level.id === next?.id;
          return (
            <li key={level.id} className={`${isPassed ? styles.levelDone : ''} ${isNext ? styles.levelNext : ''}`} style={{ '--shift': [0, 1, 2, 1][index % 4] } as React.CSSProperties}>
              <Link to={`/level/${level.id}`}>
                <span className={styles.levelNode} aria-hidden="true">{isPassed ? <Icon name="check" size={28} /> : !unlocked ? <Icon name="lock" /> : isCoreLevel(level) ? index + 1 : <Icon name="star" />}</span>
                <span className={styles.levelName}>
                  <strong>{level.title}</strong>
                  <span className="sr-only">{isPassed ? ', passed' : unlocked ? '' : ', locked'}</span>
                  <small>{isCoreLevel(level) ? '' : 'Real-world extra, '}{isPassed ? `${levelXp(level)} XP earned` : `${level.estimated_minutes} min, +${levelXp(level)} XP`}</small>
                </span>
                {isNext && zoya && <span className={styles.levelZoya}><ZoyaAvatar size={64} /></span>}
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
