import { useEffect, useState, useCallback } from 'react';
import { formatModuleName } from '../lib/format';
import LevelFeedback from '../components/LevelFeedback';
import { lazy, Suspense } from 'react';
import { useParams, useNavigate, NavLink, Link } from 'react-router-dom';
import { loadLevel, loadLesson } from '../lib/content-loader';
import type { LevelMeta } from '../lib/content-loader';
import { useAuth } from '../contexts/AuthContext';
import { useCourse } from '../hooks/useCourse';
import { useProgress } from '../hooks/useProgress';
import { moduleOrderOf } from '../lib/engagement';
import { onLevelFirstPassed } from '../lib/progress';
import ZoyaAvatar from '../components/ZoyaAvatar';
import { useZoya } from '../hooks/useZoya';
import TopicStartCard from '../components/TopicStartCard';
import { useTopicStart } from '../hooks/useTopicStart';
import { nudgeFor } from '../lib/topic-start';
import type { TopicStart } from '../lib/topic-start';
import PassCelebration from '../components/PassCelebration';
import { isLevelUnlocked, prerequisitesFor } from '../lib/unlocks';
import LessonCards from '../components/LessonCards';
import LessonRenderer from '../components/LessonRenderer';
import styles from './LevelPage.module.css';

const PythonWorkspace = lazy(() => import('../components/PythonWorkspace'));
const SqlWorkspace = lazy(() => import('../components/SqlWorkspace'));
const ShellWorkspace = lazy(() => import('../components/ShellWorkspace'));
const GitWorkspace = lazy(() => import('../components/GitWorkspace'));
const HttpWorkspace = lazy(() => import('../components/HttpWorkspace'));
const OAuthWorkspace = lazy(() => import('../components/OAuthWorkspace'));
const SecurityQuizWorkspace = lazy(() => import('../components/SecurityQuizWorkspace'));
const TsWorkspace = lazy(() => import('../components/TsWorkspace'));
const DockerWorkspace = lazy(() => import('../components/DockerWorkspace'));
const AiWorkspace = lazy(() => import('../components/AiWorkspace'));
const WritingWorkspace = lazy(() => import('../components/WritingWorkspace'));
const RoleplayWorkspace = lazy(() => import('../components/RoleplayWorkspace'));
const ObservabilityWorkspace = lazy(() => import('../components/ObservabilityWorkspace'));
const RealWorldWorkspace = lazy(() => import('../components/RealWorldWorkspace'));
const CiWorkspace = lazy(() => import('../components/CiWorkspace'));
const AwsWorkspace = lazy(() => import('../components/AwsWorkspace'));
const TerraformWorkspace = lazy(() => import('../components/TerraformWorkspace'));
const KubernetesWorkspace = lazy(() => import('../components/KubernetesWorkspace'));

export default function LevelPage() {
  const { levelId } = useParams<{ levelId: string }>();
  const navigate = useNavigate();
  const [level, setLevel] = useState<LevelMeta | null>(null);
  const [lesson, setLesson] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hintsRevealed, setHintsRevealed] = useState(0);
  const [passed, setPassed] = useState(false);
  const [splitPos, setSplitPos] = useState(() => {
    try {
      const saved = Number(localStorage.getItem('fde-split-pos'));
      return saved >= 25 && saved <= 75 ? saved : 50;
    } catch {
      return 50;
    }
  }); // percentage for left pane
  useEffect(() => {
    try { localStorage.setItem('fde-split-pos', String(Math.round(splitPos))); } catch { /* storage blocked */ }
  }, [splitPos]);
  const handleSplitterKey = useCallback((event: React.KeyboardEvent) => {
    const step = event.shiftKey ? 10 : 2;
    if (event.key === 'ArrowLeft') setSplitPos((pos) => Math.max(25, pos - step));
    else if (event.key === 'ArrowRight') setSplitPos((pos) => Math.min(75, pos + step));
    else if (event.key === 'Home') setSplitPos(25);
    else if (event.key === 'End') setSplitPos(75);
    else return;
    event.preventDefault();
  }, []);
  const { profile } = useAuth();
  const { curriculum, levels: allLevels } = useCourse();
  const { rows, passed: passedIds } = useProgress();
  const [savedStart, chooseStart] = useTopicStart(level?.module ?? '');
  const [showHints, setShowHints] = useState(false);
  const [lessonOpened, setLessonOpened] = useState(false);
  const [dismissedNudge, setDismissedNudge] = useState('');
  const [zoya] = useZoya();
  const [startError, setStartError] = useState('');
  const saveStart = async (value: TopicStart) => {
    setStartError('');
    try { await chooseStart(value); } catch (err) { setStartError(err instanceof Error ? err.message : String(err)); }
  };
  const [celebrating, setCelebrating] = useState(false);
  const [mobileTab, setMobileTab] = useState<'learn' | 'practice'>('learn');
  const [openAnyway, setOpenAnyway] = useState(false);

  useEffect(() => onLevelFirstPassed((id) => { if (id === levelId) setCelebrating(true); }), [levelId]);
  const closeCelebration = useCallback(() => setCelebrating(false), []);

  useEffect(() => {
    if (!levelId) return;

    const load = async () => {
      setLoading(true);
      setError(null);
      setLevel(null);
      setLesson(null);
      setHintsRevealed(0);
      setPassed(false);
      setOpenAnyway(false);
      setCelebrating(false);
      setMobileTab('learn');
      setShowHints(false);
      setLessonOpened(false);
      setDismissedNudge('');
      setStartError('');
      try {
        const levelData = await loadLevel(levelId);
        setLevel(levelData);
        try {
          const savedHints = Number(localStorage.getItem(`fde-hints:${levelId}`) ?? 0);
          if (Number.isFinite(savedHints) && savedHints > 0) setHintsRevealed(Math.min(savedHints, levelData.hints.length));
        } catch { /* storage blocked */ }
        try { localStorage.setItem('fde-last-level', levelId); } catch { /* storage blocked */ }

        // Load lesson if referenced
        if (levelData.lesson) {
          // Resolve relative path from level directory
          const lessonPath = resolveRelativePath(levelId, levelData.lesson);
          const lessonMd = await loadLesson(lessonPath);
          setLesson(lessonMd);
        }
      } catch (err) {
        setError((err as Error).message);
      }
      setLoading(false);
    };

    void load();
  }, [levelId]);

  const markPassed = useCallback(() => setPassed(true), []);
  const revealNextHint = useCallback(() => {
    if (level && hintsRevealed < level.hints.length) {
      const next = hintsRevealed + 1;
      setHintsRevealed(next);
      try { localStorage.setItem(`fde-hints:${level.id}`, String(next)); } catch { /* storage blocked */ }
    }
  }, [level, hintsRevealed]);

  // Ctrl/Cmd + ' reveals the next hint.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === "'") {
        event.preventDefault();
        revealNextHint();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [revealNextHint]);

  // ─── Resizable splitter ──────────────────────────────────────────────

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startPos = splitPos;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const container = document.getElementById('level-workspace');
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const delta = moveEvent.clientX - startX;
      const newPos = startPos + (delta / rect.width) * 100;
      setSplitPos(Math.min(Math.max(newPos, 25), 75));
    };

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  }, [splitPos]);

  if (loading) {
    return (
      <div className={styles.loadingPage}>
        <div className={styles.spinner} />
        <span>Loading level...</span>
      </div>
    );
  }

  if (error || !level) {
    return (
      <div className={styles.errorPage}>
        <h2>Could not load level</h2>
        <p>{error ?? 'Level not found'}</p>
        <button className="btn btn-secondary" onClick={() => void navigate('/learn')}>
          Back to curriculum
        </button>
      </div>
    );
  }

  const locked = allLevels.length > 0 && !openAnyway && !isLevelUnlocked(level, allLevels, passedIds, profile?.unlock_all_levels);
  const prerequisites = locked ? prerequisitesFor(level, allLevels).map((id) => allLevels.find((item) => item.id === id)).filter((item): item is LevelMeta => item !== undefined) : [];
  const nextLevel = findNextLevel(level, allLevels, moduleOrderOf(curriculum));
  const isPassed = passed || passedIds.has(level.id);
  const modulePath = `/learn/module/${level.module}`;
  const moduleLevels = allLevels.filter((item) => item.module === level.module).sort((a, b) => a.order - b.order);
  const modulePosition = moduleLevels.findIndex((item) => item.id === level.id);
  const previousInModule = modulePosition > 0 ? moduleLevels[modulePosition - 1] : undefined;
  const nextInModule = modulePosition >= 0 ? moduleLevels[modulePosition + 1] : undefined;

  // Ask only at the very start of a topic; otherwise default to the gentlest layout.
  const askStart = profile !== null && !savedStart && allLevels.length > 0 && !moduleLevels.some((item) => passedIds.has(item.id));
  const start = savedStart ?? 'never';
  const lessonFirst = start === 'never';
  const hintsVisible = start !== 'real' || showHints || hintsRevealed > 0;
  const attempts = rows.find((row) => row.level_id === level.id)?.attempts ?? 0;
  const suggestion = askStart ? null : nudgeFor({ start, levelId: level.id, moduleLevelIds: moduleLevels.map((item) => item.id), rows, hintsLeft: hintsRevealed < level.hints.length, hasLesson: lesson !== null && !lessonOpened });
  // "Not now" hides help until the next failed attempt, and the faster start for the whole topic.
  const nudgeKey = `${level.id}:${attempts}`;
  const nudge = suggestion === 'faster' ? (fasterDeclined(level.module) ? null : suggestion) : suggestion;
  const dismissNudge = () => {
    setDismissedNudge(nudgeKey);
    if (nudge === 'faster') declineFaster(level.module);
  };
  const takeNudge = () => {
    setDismissedNudge(nudgeKey);
    if (nudge === 'faster') { void saveStart('some').then(() => focusSection('level-task')); return; }
    setMobileTab('learn');
    if (nudge === 'hint') revealNextHint();
    else setLessonOpened(true);
    focusSection(nudge === 'hint' ? 'level-hints' : 'level-lesson');
  };
  // Beginners read first and have not reached the task yet, so take them to it.
  const finishLesson = () => {
    if (!lessonFirst) setMobileTab('practice');
    focusSection('level-task');
  };

  const taskSection = (
    <div className={styles.taskSection} id="level-task" tabIndex={-1}>
      <h3 className={styles.sectionLabel}>Task</h3>
      <div className={styles.taskContent}>
        <LessonRenderer markdown={level.task} />
      </div>
    </div>
  );
  const lessonSection = lesson && (
    <div className={styles.lessonSection} id="level-lesson" tabIndex={-1}>
      <LessonCards key={`${level.id}:${start}:${lessonOpened}`} startClosed={!lessonFirst} startOpen={lessonOpened} lessonId={resolveRelativePath(level.id, level.lesson ?? '')} markdown={lesson} onDone={finishLesson} />
    </div>
  );

  if (locked) {
    return (
      <div className={styles.errorPage}>
        <h2>🔒 {level.title} is locked</h2>
        <p>Pass {prerequisites.length === 1 ? 'this level' : 'one of these levels'} first to unlock it:</p>
        <ul className={styles.prereqList}>
          {prerequisites.map((item) => <li key={item.id}><NavLink to={`/level/${item.id}`}>{item.title}</NavLink></li>)}
        </ul>
        <div className={styles.gateActions}>
          {prerequisites[0] && <NavLink className="btn btn-primary" to={`/level/${prerequisites[0].id}`}>Go to {prerequisites[0].title}</NavLink>}
          <button className="btn btn-ghost" onClick={() => setOpenAnyway(true)}>Open anyway</button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      {level.mobile_compatible !== true && level.type !== 'quiz' && level.type !== 'writing' && level.type !== 'roleplay' && (
        <p className={styles.mobileNotice} role="note">This level works best on a laptop or desktop. You can still read the task and lesson here.</p>
      )}
      {/* Level header bar */}
      <div className={styles.levelHeader}>
        <button className={styles.backBtn} onClick={() => void navigate(modulePath)} aria-label={`Back to ${formatModuleName(level.module)}`} title={`Back to ${formatModuleName(level.module)}`}>
          ←
        </button>
        <div className={styles.levelInfo}>
          <span className={styles.levelId}>
            {modulePosition >= 0 ? `Level ${modulePosition + 1} of ${moduleLevels.length} in ${formatModuleName(level.module)}` : level.id}
          </span>
          <h1 className={styles.levelTitle}>{level.title}</h1>
        </div>
        <nav className={styles.levelNav} aria-label="Levels in this module">
          <button className={styles.backBtn} disabled={!previousInModule} onClick={() => previousInModule && void navigate(`/level/${previousInModule.id}`)} aria-label="Previous level" title={previousInModule?.title}>‹</button>
          <button className={styles.backBtn} disabled={!nextInModule} onClick={() => nextInModule && void navigate(`/level/${nextInModule.id}`)} aria-label="Next level" title={nextInModule?.title}>›</button>
        </nav>
        <div className={styles.levelMeta}>
          <span className={`badge badge-brand`}>{level.type}</span>
          <span className={styles.difficulty}>
            {'★'.repeat(level.difficulty)}
            {'☆'.repeat(5 - level.difficulty)}
          </span>
          <span className={styles.time}>~{level.estimated_minutes} min</span>
        </div>
        {isPassed && (
          <div className={styles.passedActions}>
            <span className="badge badge-success">✓ Passed</span>
            <Link className="btn btn-primary btn-sm" to={nextLevel ? `/level/${nextLevel.id}` : '/learn'} title={nextLevel?.title}>{nextLevel ? 'Next level →' : 'All topics'}</Link>
          </div>
        )}
      </div>

      {/* Where this level sits in its topic */}
      {moduleLevels.length > 1 && (
        <nav className={styles.steps} aria-label="Topic progress">
          {moduleLevels.map((item, index) => (
            <Link
              key={item.id}
              to={`/level/${item.id}`}
              className={`${styles.step} ${passedIds.has(item.id) ? styles.stepDone : ''} ${item.id === level.id ? styles.stepCurrent : ''}`}
              aria-current={item.id === level.id ? 'step' : undefined}
              aria-label={`Level ${index + 1}: ${item.title}${passedIds.has(item.id) ? ', passed' : ''}`}
              title={`${index + 1}. ${item.title}`}
            />
          ))}
        </nav>
      )}

      {/* Phones show one pane at a time */}
      <div className={styles.mobileTabs} role="group" aria-label="Show">
        <button type="button" aria-pressed={mobileTab === 'learn'} onClick={() => setMobileTab('learn')}>Task & lesson</button>
        <button type="button" aria-pressed={mobileTab === 'practice'} onClick={() => setMobileTab('practice')}>Practice</button>
      </div>

      {nudge && dismissedNudge !== nudgeKey && (
        <div className={styles.nudge} role="status">
          {zoya && <ZoyaAvatar mood={nudge === 'faster' ? 'celebrating' : 'thinking'} size={44} />}
          <span>{nudge === 'hint' ? 'Want a nudge? I won’t give it all away.' : nudge === 'lesson' ? 'This one’s sneaky. Want a quick look at the lesson?' : 'You’re flying through these. Want to start with the task from now on?'}</span>
          <button type="button" className="btn btn-primary btn-sm" onClick={takeNudge}>{nudge === 'hint' ? 'Show a hint' : nudge === 'lesson' ? 'Open lesson' : 'Yes, task first'}</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={dismissNudge}>Not now</button>
        </div>
      )}

      {/* Split pane workspace */}
      <div className={styles.workspace} data-pane={mobileTab} id="level-workspace">
        {/* Left: Lesson + Task */}
        <div className={styles.leftPane} style={{ width: `${splitPos}%` }}>
          <div className={styles.leftPaneContent}>
            {askStart && <TopicStartCard key={level.module} moduleId={level.module} value={undefined} onChoose={(value) => saveStart(value).then(() => focusSection(value === 'never' ? 'level-lesson' : 'level-task'))} />}
            {startError && <p className={styles.startError} role="alert">{startError}</p>}
            {lessonFirst ? <>{lessonSection}{taskSection}</> : <>{taskSection}{lessonSection}</>}

            {/* Hints */}
            {hintsVisible ? (
            <div className={styles.hintsSection} id="level-hints" tabIndex={-1}>
              <h3 className={styles.sectionLabel}>
                Hints ({hintsRevealed}/{level.hints.length})
              </h3>
              {zoya && hintsRevealed > 0 && <div className={styles.hintHost}><ZoyaAvatar mood="thinking" size={44} /><span>{hintsRevealed === level.hints.length ? 'That’s everything I’ve got. You can do this.' : 'Try this first.'}</span></div>}
              {level.hints.slice(0, hintsRevealed).map((hint, idx) => (
                <div key={idx} className={styles.hint}>
                  <span className={styles.hintNumber}>{idx + 1}</span>
                  <LessonRenderer markdown={hint} />
                </div>
              ))}
              {hintsRevealed < level.hints.length && (
                <button className="btn btn-ghost" onClick={revealNextHint} title="Shortcut: Ctrl/Cmd + '">
                  {zoya ? (hintsRevealed === 0 ? 'Ask Zoya for a hint' : 'One more hint') : `Reveal hint ${hintsRevealed + 1}`}
                </button>
              )}
            </div>
            ) : (
              <button type="button" className="btn btn-ghost" onClick={() => { setShowHints(true); focusSection('level-hints'); }}>Show hints</button>
            )}
            <LevelFeedback levelId={level.id} />
            <button type="button" className={`btn btn-primary ${styles.toPractice}`} onClick={() => setMobileTab('practice')}>Start practising →</button>
          </div>
        </div>

        {/* Splitter */}
        <div className={styles.splitter} role="separator" aria-orientation="vertical" aria-label="Resize lesson and workspace panes (arrow keys)" aria-valuemin={25} aria-valuemax={75} aria-valuenow={Math.round(splitPos)} tabIndex={0} onMouseDown={handleMouseDown} onKeyDown={handleSplitterKey}>
          <div className={styles.splitterHandle} />
        </div>

        {/* Right: lazy-loaded level workspace */}
        <div className={styles.rightPane} style={{ width: `${100 - splitPos}%` }}>
          {level.environment === 'python' && level.type === 'code' ? (
            <Suspense fallback={<div className={styles.editorPlaceholder}>Loading editor…</div>}>
              <PythonWorkspace level={level} hintsUsed={hintsRevealed} onPassed={markPassed} />
            </Suspense>
          ) : level.environment === 'sql' && level.type === 'sql' ? (
            <Suspense fallback={<div className={styles.editorPlaceholder}>Loading SQL environment…</div>}>
              <SqlWorkspace level={level} hintsUsed={hintsRevealed} onPassed={markPassed} />
            </Suspense>
          ) : level.environment === 'shell' && level.type === 'terminal' ? (
            <Suspense fallback={<div className={styles.editorPlaceholder}>Loading Linux shell…</div>}>
              <ShellWorkspace level={level} hintsUsed={hintsRevealed} onPassed={markPassed} />
            </Suspense>
          ) : level.environment === 'git' && level.type === 'terminal' ? (
            <Suspense fallback={<div className={styles.editorPlaceholder}>Loading Git workspace…</div>}>
              <GitWorkspace level={level} hintsUsed={hintsRevealed} onPassed={markPassed} />
            </Suspense>
          ) : level.environment === 'http' && (level.type === 'console' || level.type === 'terminal') ? (
            <Suspense fallback={<div className={styles.editorPlaceholder}>Loading mock API client…</div>}>
              {level.module === 'oauth-oidc' || level.module === 'jwt-rbac' ? <OAuthWorkspace level={level} hintsUsed={hintsRevealed} onPassed={markPassed} /> : <HttpWorkspace level={level} hintsUsed={hintsRevealed} onPassed={markPassed} />}
            </Suspense>
          ) : level.environment === 'quiz' && level.type === 'quiz' ? (
            <Suspense fallback={<div className={styles.editorPlaceholder}>Loading security review…</div>}>
              <SecurityQuizWorkspace level={level} hintsUsed={hintsRevealed} onPassed={markPassed} />
            </Suspense>
          ) : (level.environment === 'ts' || level.environment === 'js') && level.type === 'code' ? (
            <Suspense fallback={<div className={styles.editorPlaceholder}>Loading JavaScript workspace…</div>}>
              <TsWorkspace level={level} hintsUsed={hintsRevealed} onPassed={markPassed} />
            </Suspense>
          ) : level.environment === 'docker' && level.type === 'terminal' ? (
            <Suspense fallback={<div className={styles.editorPlaceholder}>Loading Docker simulator…</div>}>
              <DockerWorkspace level={level} hintsUsed={hintsRevealed} onPassed={markPassed} />
            </Suspense>
          ) : level.environment === 'ci' || level.environment === 'aws' || level.environment === 'terraform' || level.environment === 'kubernetes' ? (
            <Suspense fallback={<div className={styles.editorPlaceholder}>Loading simulator…</div>}>
              {level.environment === 'ci' ? <CiWorkspace level={level} hintsUsed={hintsRevealed} onPassed={markPassed} />
                : level.environment === 'aws' ? <AwsWorkspace level={level} hintsUsed={hintsRevealed} onPassed={markPassed} />
                : level.environment === 'terraform' ? <TerraformWorkspace level={level} hintsUsed={hintsRevealed} onPassed={markPassed} />
                : <KubernetesWorkspace level={level} hintsUsed={hintsRevealed} onPassed={markPassed} />}
            </Suspense>
          ) : level.environment === 'ai' ? (
            <Suspense fallback={<div className={styles.editorPlaceholder}>Loading AI workspace…</div>}>
              <AiWorkspace level={level} hintsUsed={hintsRevealed} onPassed={markPassed} />
            </Suspense>
          ) : level.environment === 'writing' || level.type === 'writing' || level.type === 'decomposition' ? (
            <Suspense fallback={<div className={styles.editorPlaceholder}>Loading editor…</div>}>
              <WritingWorkspace level={level} hintsUsed={hintsRevealed} onPassed={markPassed} />
            </Suspense>
          ) : level.environment === 'roleplay' || level.type === 'roleplay' ? (
            <Suspense fallback={<div className={styles.editorPlaceholder}>Loading role-play…</div>}>
              <RoleplayWorkspace level={level} hintsUsed={hintsRevealed} onPassed={markPassed} />
            </Suspense>
          ) : level.environment === 'observability' ? (
            <Suspense fallback={<div className={styles.editorPlaceholder}>Loading observability console…</div>}>
              <ObservabilityWorkspace level={level} hintsUsed={hintsRevealed} onPassed={markPassed} />
            </Suspense>
          ) : level.environment === 'realworld' || level.type === 'realworld' ? (
            <Suspense fallback={<div className={styles.editorPlaceholder}>Loading…</div>}>
              <RealWorldWorkspace level={level} hintsUsed={hintsRevealed} onPassed={markPassed} />
            </Suspense>
          ) : <div className={styles.editorPlaceholder}><span className={styles.editorIcon}>⌨️</span><h3>Workspace coming soon</h3><p>Environment: <code>{level.environment}</code> · Type: <code>{level.type}</code></p></div>}
        </div>
      </div>
      {celebrating && <PassCelebration level={level} nextLevel={nextLevel} levels={allLevels} onClose={closeCelebration} />}
    </div>
  );
}

/** Move focus (and the view) to a section once React has rendered it. */
function focusSection(id: string): void {
  requestAnimationFrame(() => {
    const section = document.getElementById(id);
    section?.focus({ preventScroll: true });
    section?.scrollIntoView({ block: 'nearest' });
  });
}

const fasterKey = (moduleId: string) => `fde-faster-declined:${moduleId}`;

function fasterDeclined(moduleId: string): boolean {
  try { return localStorage.getItem(fasterKey(moduleId)) === '1'; } catch { return false; }
}

function declineFaster(moduleId: string): void {
  try { localStorage.setItem(fasterKey(moduleId), '1'); } catch { /* storage blocked */ }
}

/**
 * The level to suggest after passing: the first `unlocks` target, else the
 * next level in the same module, else the first level of the next module in
 * curriculum order (so weeks flow into each other).
 */
function findNextLevel(level: LevelMeta, allLevels: LevelMeta[], moduleOrder: string[]): LevelMeta | undefined {
  const byId = (id: string) => allLevels.find((item) => item.id === id);
  const unlockTarget = level.unlocks?.map(byId).find((item) => item !== undefined);
  if (unlockTarget) return unlockTarget;
  const core = (item: LevelMeta) => item.order < 90;
  const sameModule = allLevels.filter((item) => item.module === level.module && core(item) && item.order > level.order).sort((a, b) => a.order - b.order)[0];
  if (sameModule) return sameModule;
  const index = moduleOrder.indexOf(level.module);
  for (const moduleId of moduleOrder.slice(index + 1)) {
    const first = allLevels.filter((item) => item.module === moduleId && core(item)).sort((a, b) => a.order - b.order)[0];
    if (first) return first;
  }
  return undefined;
}

/**
 * Resolve a relative lesson path from a level ID.
 * Example: levelId = "p0-w01-py-001", lesson = "../../lessons/01-printing.md"
 * → "phases/phase-0-foundations/week-01/lessons/01-printing.md"
 */
function resolveRelativePath(levelId: string, relativePath: string): string {
  const match = levelId.match(/^p(\d)-w(\d{2})-/);
  if (!match) return relativePath;

  const phase = parseInt(match[1]!, 10);
  const week = match[2]!;

  const PHASE_NAMES: Record<number, string> = {
    0: 'phase-0-foundations',
    1: 'phase-1-backend',
    2: 'phase-2-cloud',
    3: 'phase-3-ai',
    4: 'phase-4-customer',
    5: 'phase-5-capstone',
    6: 'phase-6-interview',
  };

  const phaseName = PHASE_NAMES[phase] ?? `phase-${phase}`;
  const basePath = `phases/${phaseName}/week-${week}/levels/${levelId}`;

  // Resolve ../.. etc.
  const parts = basePath.split('/');
  const relParts = relativePath.split('/');

  for (const part of relParts) {
    if (part === '..') {
      parts.pop();
    } else if (part !== '.') {
      parts.push(part);
    }
  }

  return parts.join('/');
}
