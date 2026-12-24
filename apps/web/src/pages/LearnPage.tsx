import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavigationType, useNavigationType, useSearchParams } from 'react-router-dom';
import type { CurriculumPhase, LevelMeta } from '../lib/content-loader';
import { useCourse } from '../hooks/useCourse';
import { useProgress } from '../hooks/useProgress';
import { isCoreLevel, orderedCoreLevels, readLastLevelId, resumeLevel } from '../lib/engagement';
import { formatModuleName } from '../lib/format';
import { phaseStyle } from '../lib/phases';
import styles from './LearnPage.module.css';

const MAX_RESULTS = 50;

export default function LearnPage() {
  const { curriculum, levels, loading, error } = useCourse();
  const { passed } = useProgress();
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
        <div>
          <h1 className={styles.heading}>Learn</h1>
          <p className={styles.subtitle}>
            {curriculum.phases.flatMap((phase) => phase.weeks).length} weeks · {curriculum.phases.length} phases · Your path to becoming an FDE.
          </p>
        </div>
        <input
          type="search"
          className={styles.search}
          placeholder="Search levels (title, topic, tool)…"
          aria-label="Search levels"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      {searching ? <SearchResults query={query} levels={levels} passed={passed} /> : (
        <div className={styles.phaseList}>
          {curriculum.phases.map((phase) => (
            <PhaseAccordion
              key={phase.id}
              phase={phase}
              levels={levels}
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

function PhaseAccordion({ phase, levels, passed, currentModule, expanded, onToggle }: {
  phase: CurriculumPhase;
  levels: LevelMeta[];
  passed: ReadonlySet<string>;
  currentModule: string | undefined;
  expanded: boolean;
  onToggle: () => void;
}) {
  const { color, icon } = phaseStyle(phase.id);
  const modules = new Set(phase.weeks.flatMap((week) => week.modules));
  const phaseLevels = levels.filter((level) => isCoreLevel(level) && modules.has(level.module));
  const done = phaseLevels.filter((level) => passed.has(level.id)).length;
  const percent = phaseLevels.length ? Math.round((done / phaseLevels.length) * 100) : 0;
  const project = levels.find((level) => level.id === phase.project);

  return (
    <div
      id={`phase-${phase.id}`}
      className={`${styles.phaseCard} ${expanded ? styles.phaseCardExpanded : ''}`}
      style={{ '--phase-color': color } as React.CSSProperties}
    >
      <button id={`phase-${phase.id}-toggle`} className={styles.phaseHeader} onClick={onToggle} aria-expanded={expanded}>
        <span className={styles.phaseIcon} aria-hidden="true">{icon}</span>
        <span className={styles.phaseText}>
          <span className={styles.phaseLabel}>Phase {phase.id} · {phase.weeks.length} week{phase.weeks.length !== 1 ? 's' : ''}</span>
          <span className={styles.phaseTitle}>{phase.title}</span>
          <span className={styles.phaseBar} aria-hidden="true"><span style={{ width: `${percent}%` }} /></span>
        </span>
        <span className={styles.phaseCount}>{done}/{phaseLevels.length}<span className="sr-only"> levels passed</span></span>
        <span className={`${styles.chevron} ${expanded ? styles.chevronOpen : ''}`} aria-hidden="true">▾</span>
      </button>

      {expanded && (
        <div className={styles.phaseBody}>
          {phase.weeks.map((week) => (
            <div key={week.week} className={styles.weekCard}>
              <div className={styles.weekHeader}>
                <span className={styles.weekNumber}>Week {week.week}</span>
                <h2 className={styles.weekTitle}>{week.title}</h2>
              </div>
              <div className={styles.moduleList}>
                {week.modules.map((mod) => {
                  const own = levels.filter((level) => level.module === mod && isCoreLevel(level));
                  const ownDone = own.filter((level) => passed.has(level.id)).length;
                  const complete = own.length > 0 && ownDone === own.length;
                  return (
                    <Link key={mod} to={`/learn/module/${mod}`} className={`${styles.moduleLink} ${mod === currentModule ? styles.moduleCurrent : ''}`}>
                      <span className={`${styles.moduleDot} ${complete ? styles.moduleDotDone : ''}`} aria-hidden="true">{complete ? '✓' : ''}</span>
                      <span>{formatModuleName(mod)}</span>
                      {mod === currentModule && <span className={styles.hereTag}>You are here</span>}
                      <small>{own.length === 0 ? 'Coming soon' : `${ownDone}/${own.length} levels`}</small>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
          {phase.project && (
            <div className={styles.projectBadge}>
              🏗️ Project checkpoint:{' '}
              {project ? <Link to={`/level/${project.id}`}><strong>{project.title}</strong></Link> : <strong>{phase.project}</strong>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
