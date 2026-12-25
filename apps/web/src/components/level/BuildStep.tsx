import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useLearningState } from '../../hooks/useLearningState';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { useSubmitShortcut } from '../../hooks/useSubmitShortcut';
import type { PassStats } from '../../hooks/useLevelSubmission';
import { finishedSteps } from '../../lib/checkpoints';
import type { LevelMeta } from '../../lib/content-loader';
import { levelXp } from '../../lib/engagement';
import { explainResults } from '../../lib/explain';
import type { GradedCheck, Reason } from '../../lib/explain';
import { passLine } from '../../lib/zoya';
import CheckResultsPanel from '../CheckResultsPanel';
import LessonRenderer from '../LessonRenderer';
import SavePrompt from '../SavePrompt';
import CountUp from './CountUp';
import HelpBar from './HelpBar';
import InlineCode from './InlineCode';
import Sheet from './Sheet';
import { useStage } from './stage';
import TaskStrip from './TaskStrip';
import { useDelayed } from './useDelayed';
import LevelWorkspace, { workspaceKind } from './workspaces';
import type { WorkspaceKind } from './workspaces';
import styles from './BuildStep.module.css';
import sheetStyles from './Sheet.module.css';

interface Props {
  level: LevelMeta;
  /** Passed now or on an earlier visit. */
  passed: boolean;
  /** This visit passed the level for the first time. */
  firstPass: boolean;
  passedCount: number;
  onPassed: () => void;
  hintsUsed: number;
  onHint: () => void;
  /** The lesson is worth another look after these failed tries. */
  suggestLesson: boolean;
  onLesson: () => void;
  onContinue: () => void;
}

interface Outcome { results: GradedCheck[]; stats: PassStats | null; passed: boolean; reason: Reason; newSteps: string[]; number: number }
type View = 'idle' | 'result' | 'hint' | 'notice';

/** Tools that read well with a long task beside them. The rest need the full width. */
const TASK_BESIDE = new Set<WorkspaceKind>(['python', 'ts', 'ai', 'writing', 'roleplay', 'realworld']);
const LONG_TASK = 260;
const LONG_HINT = 170;
/** Hints a learner must have used before they may see the answer. */
const HINTS_BEFORE_SOLUTION = 3;

/** What useLevelSubmission says once an attempt is saved. The result is on screen already, so this is not news. */
const isSaveNote = (status: string) => /^(Level passed|Some checks need work)\./.test(status);

/** The task, the workspace and the help bar. */
export default function BuildStep({ level, passed, firstPass, passedCount, onPassed, hintsUsed, onHint, suggestLesson, onLesson, onContinue }: Props) {
  const { isGuest } = useAuth();
  const { state: work, actions } = useStage();
  const { state: learning, recordCheckpoint } = useLearningState();
  const wide = useMediaQuery('(min-width: 1100px)');
  const phone = useMediaQuery('(max-width: 768px)');
  const finePointer = useMediaQuery('(pointer: fine)');
  const [view, setView] = useState<View>('idle');
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [sheet, setSheet] = useState<'details' | 'help' | null>(null);
  const [solution, setSolution] = useState<string | null>(null);
  const [solutionError, setSolutionError] = useState('');
  const continueRef = useRef<HTMLButtonElement>(null);
  const tries = useRef(0);

  const kind = workspaceKind(level);
  const long = level.task.length > LONG_TASK || Boolean(level.checkpoints?.length);
  const beside = wide && long && kind !== null && TASK_BESIDE.has(kind);
  const results = work?.results ?? null;
  const steps = useMemo(() => level.checkpoints ?? [], [level.checkpoints]);
  const saved = learning.checkpoints[level.id];
  const finished = useMemo(() => new Set(passed ? steps.map((step) => step.title) : saved ?? []), [passed, saved, steps]);

  useEffect(() => {
    if (!results) return;
    const done = finishedSteps(steps, results, level.checks.length, work?.given ?? undefined);
    // Going back to a level passed on an earlier visit earns nothing twice.
    const newSteps = passed && !firstPass ? [] : done.filter((title) => !saved?.includes(title));
    for (const step of steps) if (newSteps.includes(step.title)) recordCheckpoint(level.id, step.title, step.minutes);
    const allPassed = results.length > 0 && results.every((result) => result.passed);
    tries.current += 1;
    setOutcome({ results, stats: work?.stats ?? null, passed: allPassed, reason: explainResults(level.environment, results), newSteps, number: tries.current });
    setView('result');
    setSheet(null);
    // Only new results count; the rest is read as it is at that moment.
  }, [results]);

  const showsPass = view === 'result' && outcome?.passed === true;
  useEffect(() => {
    if (!outcome) return;
    if (outcome.passed) continueRef.current?.focus({ preventScroll: true });
    // On a phone this would open the keyboard over the help.
    else if (finePointer) actions.current?.focus?.();
  }, [outcome, finePointer, actions]);

  // News that is not a result, such as "back to the starting files".
  const status = work?.status ?? '';
  useEffect(() => {
    // Typing on clears the results, so a slow save can land here too.
    if (results || isSaveNote(status)) return;
    if (status) { setOutcome(null); setView('notice'); } else setView((current) => current === 'notice' ? 'idle' : current);
  }, [status]);

  // Put the cursor in the editor once, so the learner can start typing.
  const ready = work !== null && !work.disabled;
  const settled = useRef(false);
  // A reset replaces the workspace, and the last result went with it.
  const gone = work === null;
  useEffect(() => {
    if (!gone || !settled.current) return;
    settled.current = false;
    setOutcome(null);
    setView('idle');
  }, [gone]);
  useEffect(() => {
    if (!ready || settled.current) return;
    settled.current = true;
    if (finePointer) actions.current?.focus?.();
  }, [ready, finePointer, actions]);

  // Not the promise: some workspaces finish theirs only once progress is saved, which can take a while.
  const run = useCallback(() => { void actions.current?.run(); }, [actions]);
  useSubmitShortcut(run, ready && !work.busy);

  const hintsLeft = level.hints.length - hintsUsed;
  const mayGiveUp = !passed && hintsUsed >= Math.min(HINTS_BEFORE_SOLUTION, level.hints.length);
  const hint = level.hints[hintsUsed - 1];
  const longHint = (text: string | undefined) => text !== undefined && (text.length > LONG_HINT || text.includes('```'));
  const showHint = useCallback(() => {
    if (hintsLeft <= 0) { setSheet('help'); return; }
    onHint();
    setView('hint');
    setSheet(longHint(level.hints[hintsUsed]) ? 'help' : null);
  }, [hintsLeft, hintsUsed, level.hints, onHint]);

  // Ctrl/Cmd + ' asks for a hint without leaving the editor.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === "'") { event.preventDefault(); showHint(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showHint]);

  // Editors and terminals use Tab themselves, so Escape first lets Tab leave them.
  useEffect(() => {
    let leaving = false;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Tab' && leaving) event.stopPropagation();
      if (event.key !== 'Shift') leaving = event.key === 'Escape';
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  const giveUp = async () => {
    setSolutionError('');
    try { setSolution(await actions.current?.loadSolution?.() ?? null); } catch (error) { setSolutionError((error as Error).message); }
  };

  const slow = useDelayed(work?.busy ?? false, 400);
  const stuck = useDelayed(work?.busy ?? false, 6000) && actions.current?.stop !== undefined;
  const label = work?.label ?? 'Run';

  const hintButton = (
    <button type="button" className={`btn ${view === 'result' && outcome && !outcome.passed ? 'btn-secondary' : 'btn-ghost'}`} title="Ctrl/Cmd + '" onClick={showHint}>
      {hintsLeft <= 0 ? (mayGiveUp && actions.current?.loadSolution ? 'Hints, answer' : 'Hints') : hintsUsed === 0 ? 'Hint' : 'Next hint'}
    </button>
  );
  const runButton = (
    <button type="button" className="btn btn-primary" title={`${label} (Ctrl/Cmd+Enter)`} aria-keyshortcuts="Control+Enter Meta+Enter" disabled={!ready || work.busy} onClick={run}>
      {work?.busy ? 'Checking…' : view === 'result' && !showsPass && label === 'Run' ? 'Run again' : label}
    </button>
  );
  const details = outcome && <button type="button" className={styles.link} onClick={() => setSheet(sheet === 'details' ? null : 'details')}>Details</button>;

  // The button moves on to the next hint, so the ones already used need their own way back.
  const usedHints = hintsUsed > 0 && hintsLeft > 0 && <button type="button" className={styles.link} onClick={() => setSheet(sheet === 'help' ? null : 'help')}>Earlier hints</button>;

  let bar;
  if (slow) {
    bar = <HelpBar face="thinking" title="Checking" messageKey="busy" actions={stuck ? <button type="button" className="btn btn-secondary" onClick={() => actions.current?.stop?.()}>Stop</button> : runButton}>{stuck ? 'Still going. If your code has a loop that never ends, stop it here.' : work?.busyText}</HelpBar>;
  } else if (showsPass) {
    bar = (
      <HelpBar tone="good" face="celebrating" title={passLine(level)} messageKey={`pass-${outcome.number}`}
        actions={<><button type="button" className="btn btn-ghost" onClick={() => setView('idle')}>Keep working</button><button ref={continueRef} type="button" className="btn btn-primary" onClick={onContinue}>Continue</button></>}>
        {firstPass ? <strong className={styles.xp}>+<CountUp to={levelXp(level)} /> XP</strong> : 'You had this one already, and it still works.'} {details}
      </HelpBar>
    );
  } else if (view === 'result' && outcome) {
    const step = outcome.newSteps.at(-1);
    bar = (
      <HelpBar tone="bad" face={step ? 'hello' : 'oops'} title={step ? <>Step done: {step}</> : outcome.reason.title} messageKey={`try-${outcome.number}`}
        actions={<>{suggestLesson && <button type="button" className="btn btn-ghost" onClick={onLesson}>Lesson</button>}{hintButton}{runButton}</>}>
        <InlineCode text={outcome.reason.body} /> {details} {usedHints}
      </HelpBar>
    );
  } else if (view === 'hint' && hint) {
    bar = (
      <HelpBar tone="help" face="thinking" title={`Hint ${hintsUsed} of ${level.hints.length}`} messageKey={`hint-${hintsUsed}`} actions={<>{hintButton}{runButton}</>}>
        {longHint(hint) ? 'Opened above.' : <LessonRenderer markdown={hint} />} {(hintsUsed > 1 || longHint(hint)) && usedHints}
      </HelpBar>
    );
  } else {
    const quiet = passed ? 'You passed this one. Change what you like and try it again.'
      : phone && level.mobile_compatible !== true && kind !== 'quiz' && kind !== 'writing' && kind !== 'roleplay' ? 'This one is easier on a laptop. You can still read it here.'
      : label === 'Run' ? 'Write your code, then run it.' : kind === 'quiz' ? 'Pick your answers, then check them.' : `Do the task above, then press ${label}.`;
    bar = (
      <HelpBar messageKey={view === 'notice' ? status : 'idle'}
        actions={<>{passed ? <button type="button" className="btn btn-ghost" onClick={onContinue}>Next level</button> : hintButton}{runButton}</>}>
        {view === 'notice' ? status : quiet} {!passed && usedHints}
      </HelpBar>
    );
  }

  return (
    <>
      <div className={`${styles.work} ${beside ? styles.split : ''}`}>
        <TaskStrip level={level} beside={beside} finished={finished} />
        <p className="sr-only">To leave an editor or terminal, press Escape, then Tab.</p>
        <div className={styles.tool}><LevelWorkspace level={level} hintsUsed={hintsUsed} onPassed={onPassed} /></div>
        {isGuest && firstPass && showsPass && !sheet && <div className={styles.save}><SavePrompt passedCount={passedCount} /></div>}
        {sheet === 'details' && outcome && (
          <Sheet title="What was checked" onClose={() => setSheet(null)}>
            <CheckResultsPanel results={outcome.results} stats={outcome.stats} status={status} />
          </Sheet>
        )}
        {sheet === 'help' && (
          <Sheet title="Hints" onClose={() => setSheet(null)}>
            <ol className={sheetStyles.hints}>{level.hints.slice(0, hintsUsed).map((text) => <li key={text}><LessonRenderer markdown={text} /></li>)}</ol>
            {mayGiveUp && actions.current?.loadSolution && solution === null && <div><button type="button" className="btn btn-secondary" onClick={() => void giveUp()}>Give up and show the solution</button></div>}
            {solutionError && <p role="alert">{solutionError}</p>}
            {solution !== null && <div><h3>One way to do it</h3><pre>{solution}</pre></div>}
          </Sheet>
        )}
      </div>
      {bar}
    </>
  );
}
