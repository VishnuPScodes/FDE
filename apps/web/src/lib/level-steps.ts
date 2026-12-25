import type { TopicStart } from './topic-start';

/** The screens of a level, in order. A step with nothing to show is left out. */
export type LevelStep = 'start' | 'read' | 'check' | 'build';

/** Where a learner left off: the step, and the lesson card if they were reading. */
export interface Place { step: LevelStep; card: number }

const STEPS: LevelStep[] = ['start', 'read', 'check', 'build'];
const placeKey = (owner: string, levelId: string) => `fde-place:${owner}:${levelId}`;
const readKey = (lessonPath: string) => `fde-lesson-read:${lessonPath}`;

export function lessonWasRead(lessonPath: string): boolean {
  try { return localStorage.getItem(readKey(lessonPath)) === '1'; } catch { return false; }
}

export function markLessonRead(lessonPath: string): void {
  try { localStorage.setItem(readKey(lessonPath), '1'); } catch { /* storage blocked */ }
}

export function readPlace(owner: string, levelId: string): Place | null {
  try {
    const { step, card } = JSON.parse(localStorage.getItem(placeKey(owner, levelId)) ?? '{}') as Partial<Place>;
    return step && STEPS.includes(step) ? { step, card: Number.isInteger(card) && card! > 0 ? card! : 0 } : null;
  } catch {
    return null;
  }
}

export function savePlace(owner: string, levelId: string, place: Place): void {
  try { localStorage.setItem(placeKey(owner, levelId), JSON.stringify(place)); } catch { /* storage blocked */ }
}

interface Situation {
  saved: Place | null;
  /** The level was passed before. */
  passed: boolean;
  /** The learner has not said yet how much of this topic they know. */
  askStart: boolean;
  start: TopicStart | undefined;
  /** Number of lesson cards; 0 without a lesson. */
  cards: number;
  lessonRead: boolean;
  hasQuestion: boolean;
}

/** Where a level opens. */
export function openingPlace({ saved, passed, askStart, start, cards, lessonRead, hasQuestion }: Situation): Place {
  const build: Place = { step: 'build', card: 0 };
  if (passed) return build;
  if (askStart) return { step: 'start', card: 0 };
  if (saved?.step === 'read' && cards > 0) return { step: 'read', card: Math.min(saved.card, cards - 1) };
  if (saved?.step === 'check' && hasQuestion) return saved;
  if (saved?.step === 'build' || start === 'some' || start === 'real' || (cards > 0 && lessonRead)) return build;
  return stepAfterStart({ start, cards, hasQuestion });
}

/** The first step once the topic question is out of the way. */
export function stepAfterStart({ start, cards, hasQuestion }: Pick<Situation, 'start' | 'cards' | 'hasQuestion'>): Place {
  if (start === 'some' || start === 'real') return { step: 'build', card: 0 };
  return { step: cards > 0 ? 'read' : hasQuestion ? 'check' : 'build', card: 0 };
}

/** How full the one progress bar is, from 0 to 1. Only a pass fills it. */
export function levelProgress(place: Place, cards: number, hasQuestion: boolean, passed: boolean): number {
  if (passed) return 1;
  const screens = cards + (hasQuestion ? 1 : 0) + 1;
  const position = place.step === 'start' ? 0 : place.step === 'read' ? place.card + 1 : place.step === 'check' ? cards + 1 : screens;
  // The task is most of the work, so reading and checking fill at most 60%.
  return place.step === 'start' ? 0.04 : Math.max(0.08, (position / screens) * 0.6);
}
