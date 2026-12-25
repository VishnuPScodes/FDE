import { Fragment, useEffect } from 'react';
import type { CSSProperties } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import TopicStartCard from '../components/TopicStartCard';
import { useAuth } from '../contexts/AuthContext';
import { useCourse } from '../hooks/useCourse';
import { useGrowIntoLevel } from '../hooks/useGrowIntoLevel';
import { useMissions } from '../hooks/useMissions';
import { useProgress } from '../hooks/useProgress';
import { useTopicStart } from '../hooks/useTopicStart';
import { isCoreLevel, levelXp, moduleOrderOf } from '../lib/engagement';
import { formatMinutes, formatModuleName } from '../lib/format';
import Icon from '../components/Icon';
import ZoyaAvatar from '../components/ZoyaAvatar';
import { useZoya } from '../hooks/useZoya';
import type { LevelMeta } from '../lib/content-loader';
import { groupByMission } from '../lib/missions';
import { isLevelUnlocked } from '../lib/unlocks';
import styles from './LearnPage.module.css';

/** One topic: its progress, a Continue button and its levels, grouped into customer missions. */
export default function ModulePage() {
  const { moduleId = '' } = useParams<{ moduleId: string }>();
  const { profile } = useAuth();
  const { curriculum, levels: allLevels, loading } = useCourse();
  const { passed } = useProgress();
  const [zoya] = useZoya();
  const [start, chooseStart] = useTopicStart(moduleId);
  const missions = useMissions();
  const growIntoLevel = useGrowIntoLevel();
  const { hash } = useLocation();

  // Links from Today and Learn point at one mission.
  const ready = !loading && missions.length > 0;
  useEffect(() => {
    if (ready && hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [ready, hash]);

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

  const groups = groupByMission(core, missions.filter((mission) => mission.module === moduleId));

  const levelItem = (level: LevelMeta, index: number) => {
    const isPassed = passed.has(level.id);
    const unlocked = isLevelUnlocked(level, allLevels, passed, profile?.unlock_all_levels);
    const isNext = level.id === next?.id;
    return (
      <li key={level.id} className={`${isPassed ? styles.levelDone : ''} ${isNext ? styles.levelNext : ''}`} style={{ '--shift': [0, 1, 2, 1][index % 4] } as CSSProperties}>
        <Link to={`/level/${level.id}`} onClick={growIntoLevel}>
          <span className={styles.levelNode} data-level-node aria-hidden="true">{isPassed ? <Icon name="check" size={28} /> : !unlocked ? <Icon name="lock" /> : isCoreLevel(level) ? index + 1 : <Icon name="star" />}</span>
          <span className={styles.levelName}>
            <strong>{level.title}</strong>
            <span className="sr-only">{isPassed ? ', passed' : unlocked ? '' : ', locked'}</span>
            <small>{isPassed ? `${levelXp(level)} XP earned` : `${level.estimated_minutes} min, +${levelXp(level)} XP`}</small>
          </span>
          {isNext && zoya && <span className={styles.levelZoya}><ZoyaAvatar size={64} /></span>}
        </Link>
      </li>
    );
  };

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

      <div className={styles.missions}>
        {groups.map((group, index) => {
          const own = group.levels.filter((level) => passed.has(level.id)).length;
          const finished = own === group.levels.length;
          const offset = groups.slice(0, index).reduce((sum, item) => sum + item.levels.length, 0);
          return (
            <Fragment key={group.mission?.id ?? group.levels[0]!.id}>
              {index > 0 && (
                <Link to="/review" className={styles.reviewStop}>
                  <span aria-hidden="true"><Icon name="target" /></span>
                  <strong>Review stop<small>A few quick questions, about 3 min</small></strong>
                </Link>
              )}
              <section id={group.mission?.id} className={`${styles.mission} ${group.mission?.finale ? styles.finale : ''}`} aria-label={group.mission?.title ?? 'Levels'}>
                {group.mission && (
                  <header className={styles.missionHead}>
                    <p>{finished ? <><Icon name="check" size={18} /> Done</> : `${own} of ${group.levels.length}`}{group.mission.finale && <b>Finale</b>}</p>
                    <h2>{group.mission.title}</h2>
                    <blockquote>“{finished ? group.mission.reply : group.mission.problem}”<cite>{group.mission.customer}</cite></blockquote>
                  </header>
                )}
                <ol className={styles.trail}>{group.levels.map((level, step) => levelItem(level, offset + step))}</ol>
              </section>
            </Fragment>
          );
        })}
        {extras.length > 0 && (
          <section className={styles.mission} aria-labelledby="extras-title">
            <header className={styles.missionHead}><p>Optional</p><h2 id="extras-title">Try it for real</h2></header>
            <ol className={styles.trail}>{extras.map((level, index) => levelItem(level, index))}</ol>
          </section>
        )}
      </div>
    </div>
  );
}
