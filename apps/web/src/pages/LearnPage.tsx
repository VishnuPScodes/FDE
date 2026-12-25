import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavigationType, useNavigationType, useSearchParams } from 'react-router-dom';
import type { CurriculumPhase, LevelMeta } from '../lib/content-loader';
import { useCourse } from '../hooks/useCourse';
import { useMissions } from '../hooks/useMissions';
import { useProgress } from '../hooks/useProgress';
import { isCoreLevel, orderedCoreLevels, readLastLevelId, resumeLevel } from '../lib/engagement';
import { formatModuleName } from '../lib/format';
import type { Mission } from '../lib/missions';
import { PHASE_INFO } from '../prerender/phase-info';
import Icon from '../components/Icon';
import ZoyaAvatar from '../components/ZoyaAvatar';
import { useZoya } from '../hooks/useZoya';
import styles from './LearnPage.module.css';

const MAX_RESULTS = 50;

export default function LearnPage() {
  const { curriculum, levels, loading, error } = useCourse();
  const { passed } = useProgress();
  const missions = useMissions();
  const [params, setParams] = useSearchParams();
  const navigationType = useNavigationType();
  const [query, setQuery] = useState('');
  const toggledPhase = useRef<number | null>(null);

  const current = resumeLevel(orderedCoreLevels(levels, curriculum), levels, passed, readLastLevelId());
  const currentPhase = curriculum?.phases.find((phase) => phase.weeks.some((week) => current && week.modules.includes(current.module)))?.id ?? 0;
  // The open phase lives in the URL so Back returns to the same view.
  const requested = params.get('phase');
  const expandedPhase = requested === null ? currentPhase : requested === 'none' ? null : Number(requested);

  // Arriving from a link to one phase: bring it into view.
  const ready = curriculum !== null;
  const arrivedByLink = useRef(requested !== null && navigationType !== NavigationType.Pop);
  useEffect(() => {
    if (!ready || !arrivedByLink.current) return;
    arrivedByLink.current = false;
    document.getElementById(`phase-${requested}`)?.scrollIntoView({ block: 'start' });
  }, [ready, requested]);

  // Opening a phase closes the one above it, which can push the new one off screen.
  useLayoutEffect(() => {
    if (toggledPhase.current === null) return;
    document.getElementById(`phase-${toggledPhase.current}-toggle`)?.scrollIntoView({ block: 'nearest' });
    toggledPhase.current = null;
  }, [expandedPhase]);

  const togglePhase = (id: number) => {
    toggledPhase.current = id;
    setParams({ phase: expandedPhase === id ? 'none' : String(id) }, { replace: true });
  };

  if (loading) {
    return (
      <div className={styles.page}>
        <h1 className={styles.heading}>Learn</h1>
        <div className={styles.skeletonList}>
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className={`skeleton ${styles.skeletonCard}`} />
          ))}
        </div>
      </div>
    );
  }

  if (error || !curriculum) {
    return (
      <div className={styles.page}>
        <h1 className={styles.heading}>Learn</h1>
        <div className={styles.errorBox} role="alert">
          <p>The curriculum could not be loaded. Reload the page to try again.</p>
          {error && <p className={styles.errorHint}>{error}</p>}
        </div>
      </div>
    );
  }

  const searching = query.trim().length >= 2;

  return (
    <div className={styles.page}>
      <div className={styles.headerRow}>
        <h1 className={styles.heading}>{passed.size === 0 ? 'Your path starts here' : 'Your path'}</h1>
        <input
          type="search"
          className={styles.search}
          placeholder="Find a level, topic or tool"
          aria-label="Search levels"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      {searching ? <SearchResults query={query} levels={levels} passed={passed} /> : (
        <div className={styles.road}>
          {curriculum.phases.map((phase) => (
            <PhaseAccordion
              key={phase.id}
              phase={phase}
              levels={levels}
              missions={missions}
              passed={passed}
              currentModule={current?.module}
              expanded={expandedPhase === phase.id}
              onToggle={() => togglePhase(phase.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function SearchResults({ query, levels, passed }: { query: string; levels: LevelMeta[]; passed: ReadonlySet<string> }) {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = levels
    .filter((level) => {
      const haystack = [level.title, level.module, level.environment, level.type, ...(level.tags ?? [])].join(' ').toLowerCase();
      return terms.every((term) => haystack.includes(term));
    })
    .sort((a, b) => a.phase - b.phase || a.week - b.week || a.order - b.order);
  const shown = matches.slice(0, MAX_RESULTS);
  return (
    <section aria-label="Search results" className={styles.moduleList}>
      <p className={styles.resultCount} aria-live="polite">
        {matches.length === 0 ? 'No levels match. Try a tool or topic, such as SQL or Docker.' : matches.length > shown.length ? `Showing ${shown.length} of ${matches.length} matching levels` : `${matches.length} matching ${matches.length === 1 ? 'level' : 'levels'}`}
      </p>
      {shown.map((level) => (
        <Link key={level.id} to={`/level/${level.id}`} className={styles.moduleLink}>
          <span className={`${styles.moduleDot} ${passed.has(level.id) ? styles.moduleDotDone : ''}`} aria-hidden="true">{passed.has(level.id) ? '✓' : ''}</span>
          <span>{level.title}{passed.has(level.id) && <span className="sr-only">, passed</span>}</span>
          <small>Week {level.week} · {formatModuleName(level.module)}</small>
        </Link>
      ))}
    </section>
  );
}

function PhaseAccordion({ phase, levels, missions, passed, currentModule, expanded, onToggle }: {
  phase: CurriculumPhase;
  levels: LevelMeta[];
  missions: Mission[];
  passed: ReadonlySet<string>;
  currentModule: string | undefined;
  expanded: boolean;
  onToggle: () => void;
}) {
  const [zoya] = useZoya();
  const modules = phase.weeks.flatMap((week) => week.modules);
  const phaseLevels = levels.filter((level) => isCoreLevel(level) && modules.includes(level.module));
  const done = phaseLevels.filter((level) => passed.has(level.id)).length;
  const share = phaseLevels.length ? done / phaseLevels.length : 0;
  const isCurrent = currentModule !== undefined && modules.includes(currentModule);
  const project = levels.find((level) => level.id === phase.project);

  return (
    <section
      id={`phase-${phase.id}`}
      className={`${styles.stop} ${expanded ? styles.stopOpen : ''} ${share === 1 ? styles.stopDone : ''} ${isCurrent ? styles.stopCurrent : ''}`}
      style={{ '--done': share } as React.CSSProperties}
    >
      <span className={styles.node} aria-hidden="true">{share === 1 ? <Icon name="check" size={20} /> : null}</span>
      <button id={`phase-${phase.id}-toggle`} className={styles.stopHeader} onClick={onToggle} aria-expanded={expanded}>
        <span className={styles.stopTitle}>{phase.title}</span>
        <span className={styles.stopCount}>{done}/{phaseLevels.length}<span className="sr-only"> levels passed</span></span>
        <span className={styles.stopPromise}>{PHASE_INFO[phase.id]?.promise}</span>
      </button>

      {expanded && (
        <div className={styles.stopBody}>
          {phase.weeks.map((week) => (
            <div key={week.week}>
              <h2 className={styles.weekTitle}><span>Week {week.week}</span>{week.title}</h2>
              <div className={styles.topics}>
                {week.modules.map((mod) => {
                  const own = levels.filter((level) => level.module === mod && isCoreLevel(level));
                  const ownDone = own.filter((level) => passed.has(level.id)).length;
                  const complete = own.length > 0 && ownDone === own.length;
                  const here = mod === currentModule;
                  const topicMissions = missions.filter((mission) => mission.module === mod);
                  return (
                    <div key={mod} className={`${styles.topic} ${here ? styles.topicHere : ''}`} style={{ '--done': own.length ? ownDone / own.length : 0 } as React.CSSProperties}>
                      <Link to={`/learn/module/${mod}`} className={styles.topicLink}>
                        {here && zoya && <span className={styles.topicZoya}><ZoyaAvatar size={58} /></span>}
                        <span className={styles.topicState}>{here ? 'You are here' : complete ? <><Icon name="check" size={18} /> Done</> : ''}</span>
                        <strong>{formatModuleName(mod)}</strong>
                        <span className={styles.topicCount}>{own.length === 0 ? 'Coming soon' : `${ownDone} of ${own.length}`}</span>
                      </Link>
                      {topicMissions.length > 0 && (
                        <ol className={styles.missionList} aria-label={`Missions in ${formatModuleName(mod)}`}>
                          {topicMissions.map((mission) => {
                            const passedHere = mission.levels.filter((id) => passed.has(id)).length;
                            const finished = passedHere === mission.levels.length;
                            return (
                              <li key={mission.id}>
                                <Link to={`/learn/module/${mod}#${mission.id}`}>
                                  <span>{mission.title}</span>
                                  <small>{finished ? <><Icon name="check" size={16} /><span className="sr-only">Done</span></> : passedHere > 0 ? `${passedHere} of ${mission.levels.length}` : <>{mission.levels.length}<span className="sr-only"> levels</span></>}</small>
                                </Link>
                              </li>
                            );
                          })}
                        </ol>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          {phase.project && (
            <p className={styles.project}>
              <span>You finish with</span>
              {project ? <Link to={`/level/${project.id}`}>{project.title}</Link> : phase.project}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
