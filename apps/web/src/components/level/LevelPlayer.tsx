import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { loadLevelContent } from '../../hooks/useLevelContent';
import type { LevelContent } from '../../hooks/useLevelContent';
import { useLearningState } from '../../hooks/useLearningState';
import { useMissions } from '../../hooks/useMissions';
import { useProgress } from '../../hooks/useProgress';
import { useTopicStart } from '../../hooks/useTopicStart';
import type { Curriculum, LevelMeta } from '../../lib/content-loader';
import { moduleOrderOf, streakInfo } from '../../lib/engagement';
import { formatModuleName } from '../../lib/format';
import { localDay } from '../../lib/learning-state';
import { lessonWasRead, levelProgress, markLessonRead, openingPlace, readPlace, savePlace, stepAfterStart } from '../../lib/level-steps';
import type { Place } from '../../lib/level-steps';
import { momentFor, rememberStreakCelebrated, streakWasCelebrated } from '../../lib/moments';
import type { Moment } from '../../lib/moments';
import { getProgressSnapshot, onLevelFirstPassed, saveProgress } from '../../lib/progress';
import { dropWarmPython, savesData, warmPython } from '../../lib/python-runtime';
import { nudgeFor } from '../../lib/topic-start';
import type { TopicStart } from '../../lib/topic-start';
import { findNextLevel, isLevelUnlocked, prerequisitesFor } from '../../lib/unlocks';
import PassCelebration from '../PassCelebration';
import TopicStartCard from '../TopicStartCard';
import BuildStep from './BuildStep';
import CheckStep from './CheckStep';
import HelpBar from './HelpBar';
import LessonDialog from './LessonDialog';
import MoreMenu from './MoreMenu';
import PlayerFrame from './PlayerFrame';
import ReadStep from './ReadStep';
import { preloadWorkspace } from './workspaces';
import styles from './LevelPlayer.module.css';
import stepStyles from './Step.module.css';

interface Props { content: LevelContent; curriculum: Curriculum; levels: LevelMeta[] }

/** One level, one screen: Read, Check, Build. Mounted afresh for every level. */
export default function LevelPlayer({ content, curriculum, levels }: Props) {
  const { level, lesson, lessonPath, cards, question } = content;
  const navigate = useNavigate();
  const { user, profile, session, isGuest } = useAuth();
  const { rows, passed: passedIds } = useProgress();
  const { state: learning } = useLearningState();
  const missions = useMissions();
  const [savedStart, chooseStart] = useTopicStart(level.module);
  const owner = user?.id ?? 'guest';
  const token = session?.access_token ?? null;

  const [openAnyway, setOpenAnyway] = useState(false);
  const [passedHere, setPassedHere] = useState(false);
  const [firstPass, setFirstPass] = useState(false);
  const [moment, setMoment] = useState<Moment | null>(null);
  const [lessonOpen, setLessonOpen] = useState(false);
  const [lessonOpened, setLessonOpened] = useState(false);
  const [fasterClosed, setFasterClosed] = useState(() => fasterDeclined(level.module));
  const [startError, setStartError] = useState('');
  const [hintsUsed, setHintsUsed] = useState(() => readHints(level));

  const passed = passedHere || passedIds.has(level.id);
  const topic = useMemo(() => levels.filter((item) => item.module === level.module).sort((a, b) => a.order - b.order), [level.module, levels]);
  const position = topic.findIndex((item) => item.id === level.id);
  const nextLevel = useMemo(() => findNextLevel(level, levels, moduleOrderOf(curriculum)), [curriculum, level, levels]);
  const locked = !openAnyway && !isLevelUnlocked(level, levels, passedIds, profile?.unlock_all_levels);

  // ─── Steps ────────────────────────────────────────────────────────────

  const [place, setPlace] = useState<Place>(() => openingPlace({
    saved: readPlace(owner, level.id),
    passed,
    askStart: (profile !== null || isGuest) && !savedStart && !topic.some((item) => passedIds.has(item.id)),
    start: savedStart,
    cards,
    lessonRead: lessonPath !== null && lessonWasRead(lessonPath),
    hasQuestion: question !== undefined,
  }));
  const go = useCallback((next: Place) => {
    setPlace(next);
    savePlace(owner, level.id, next);
  }, [level.id, owner]);

  const afterLesson = () => {
    if (lessonPath) markLessonRead(lessonPath);
    go({ step: question ? 'check' : 'build', card: 0 });
  };
  const answerStart = (value: TopicStart) => {
    // Go on at once: a failed save only means the question comes back in the next level.
    chooseStart(value).catch(() => undefined);
    go(stepAfterStart({ start: value, cards, hasQuestion: question !== undefined }));
    return Promise.resolve();
  };

  // ─── Saving ───────────────────────────────────────────────────────────

  useEffect(() => onLevelFirstPassed((id) => { if (id === level.id) setFirstPass(true); }), [level.id]);
  const markPassed = useCallback(() => setPassedHere(true), []);

  useEffect(() => { try { localStorage.setItem('fde-last-level', level.id); } catch { /* storage blocked */ } }, [level.id]);

  // Opening a level and asking for hints both count as working on it.
  useEffect(() => {
    if (locked || getProgressSnapshot().some((row) => row.level_id === level.id && row.status === 'passed')) return;
    void saveProgress(token, { level_id: level.id, status: 'in_progress', attempts: 0, hints_used: hintsUsed, time_spent_sec: 0 }).catch(() => undefined);
  }, [hintsUsed, level.id, locked, token]);

  const revealHint = useCallback(() => {
    setHintsUsed((current) => {
      const next = Math.min(current + 1, level.hints.length);
      try { localStorage.setItem(`fde-hints:${level.id}`, String(next)); } catch { /* storage blocked */ }
      return next;
    });
  }, [level]);

  // ─── Getting things ready early ───────────────────────────────────────

  const building = place.step === 'build';
  useEffect(() => {
    if (locked || building || savesData()) return;
    preloadWorkspace(level);
    if (level.environment === 'python') warmPython(level.checks.some((check) => check.kind === 'pytest_passes'));
  }, [building, level, locked]);
  useEffect(() => dropWarmPython, []);

  const nextId = nextLevel?.id;
  useEffect(() => {
    if (!passed || !nextId || savesData()) return;
    loadLevelContent(nextId).then((next) => preloadWorkspace(next.level)).catch(() => undefined);
  }, [nextId, passed]);

  // ─── Going on ─────────────────────────────────────────────────────────

  const continued = useRef(false);
  const goNext = () => { void navigate(nextLevel ? `/level/${nextLevel.id}` : '/learn'); };
  const onContinue = () => {
    const today = localDay(new Date());
    const found = firstPass && !continued.current
      ? momentFor({ level, levels, phases: curriculum.phases, passed: passedIds, missions, state: learning, streak: streakInfo(rows, learning).current, streakSeen: streakWasCelebrated(owner, today) })
      : null;
    continued.current = true;
    if (!found) { goNext(); return; }
    if (found.streak) rememberStreakCelebrated(owner, today);
    setMoment(found);
  };

  // ─── Offers of help ───────────────────────────────────────────────────

  const nudge = place.step === 'start' ? null : nudgeFor({
    start: savedStart ?? 'never', levelId: level.id, moduleLevelIds: topic.map((item) => item.id), rows,
    hintsLeft: hintsUsed < level.hints.length, hasLesson: lesson !== null && !lessonOpened,
  });
  const openLesson = () => { setLessonOpen(true); setLessonOpened(true); };
  const declineFaster = () => { rememberFasterDeclined(level.module); setFasterClosed(true); };
  const acceptFaster = () => {
    setStartError('');
    chooseStart('some').then(() => go({ step: 'build', card: 0 })).catch((error: unknown) => setStartError(error instanceof Error ? error.message : String(error)));
  };

  const topicName = formatModuleName(level.module);
  const where = position >= 0 ? `${topicName}, level ${position + 1} of ${topic.length}` : topicName;
  const frame = { closeTo: `/learn/module/${level.module}`, closeLabel: `Back to ${topicName}` };

  if (locked) {
    const prerequisites = prerequisitesFor(level, levels).map((id) => levels.find((item) => item.id === id)).filter((item) => item !== undefined);
    return (
      <PlayerFrame {...frame}>
        <div className={styles.locked}>
          <h1>{level.title} is locked</h1>
          <p>Pass {prerequisites.length === 1 ? 'this level' : 'one of these levels'} first:</p>
          <ul>{prerequisites.map((item) => <li key={item.id}><Link to={`/level/${item.id}`}>{item.title}</Link></li>)}</ul>
          <div className={styles.lockedActions}>
            {prerequisites[0] && <Link className="btn btn-primary" to={`/level/${prerequisites[0].id}`}>Go to {prerequisites[0].title}</Link>}
            <button type="button" className="btn btn-ghost" onClick={() => setOpenAnyway(true)}>Open anyway</button>
          </div>
        </div>
      </PlayerFrame>
    );
  }

  const stepName = passed && building ? 'Done' : { start: 'Start', read: `Read, ${place.card + 1} of ${cards}`, check: 'Check', build: 'Build' }[place.step];
  return (
    <PlayerFrame
      {...frame}
      progress={levelProgress(place, cards, question !== undefined, passed)}
      step={stepName}
      controls={<>
        {building && lesson && <button type="button" className="btn btn-ghost btn-sm" onClick={openLesson}>Lesson</button>}
        {(place.step === 'read' || place.step === 'check') && <button type="button" className="btn btn-ghost btn-sm" onClick={() => go({ step: 'build', card: 0 })}>Skip to task</button>}
        <MoreMenu level={level} position={where} previous={topic[position - 1]} next={topic[position + 1]} />
      </>}
    >
      {place.step === 'start' && (
        <>
          <div className={stepStyles.stage}><div className={stepStyles.slide}><TopicStartCard moduleId={level.module} value={undefined} onChoose={answerStart} /></div></div>
          <HelpBar>This sets what each level opens with. You can change it on the {topicName} page.</HelpBar>
        </>
      )}
      {place.step === 'read' && lesson && (
        <ReadStep
          title={level.title} markdown={lesson} card={place.card} onCard={(card) => go({ step: 'read', card })} onDone={afterLesson}
          offer={nudge === 'faster' && !fasterClosed ? { text: startError || 'You’re flying through these. Start with the task from now on?', accept: 'Yes, task first', onAccept: acceptFaster, onDecline: declineFaster } : undefined}
        />
      )}
      {place.step === 'check' && question && (
        <CheckStep question={question} onBack={cards > 0 ? () => go({ step: 'read', card: cards - 1 }) : undefined} onDone={() => go({ step: 'build', card: 0 })} />
      )}
      {building && (
        <BuildStep
          level={level} passed={passed} firstPass={firstPass} passedCount={passedIds.size} onPassed={markPassed}
          hintsUsed={hintsUsed} onHint={revealHint} suggestLesson={nudge === 'lesson'} onLesson={openLesson} onContinue={onContinue}
        />
      )}
      {lessonOpen && lesson && <LessonDialog title={level.title} markdown={lesson} onClose={() => setLessonOpen(false)} />}
      {moment && <PassCelebration moment={moment} level={level} levels={levels} onContinue={goNext} onClose={() => setMoment(null)} />}
    </PlayerFrame>
  );
}

function readHints(level: LevelMeta): number {
  try {
    const saved = Number(localStorage.getItem(`fde-hints:${level.id}`) ?? 0);
    return Number.isInteger(saved) && saved > 0 ? Math.min(saved, level.hints.length) : 0;
  } catch {
    return 0;
  }
}

const fasterKey = (moduleId: string) => `fde-faster-declined:${moduleId}`;

function fasterDeclined(moduleId: string): boolean {
  try { return localStorage.getItem(fasterKey(moduleId)) === '1'; } catch { return false; }
}

function rememberFasterDeclined(moduleId: string): void {
  try { localStorage.setItem(fasterKey(moduleId), '1'); } catch { /* storage blocked */ }
}
