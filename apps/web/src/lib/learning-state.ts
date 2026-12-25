/** Reviews, finished checkpoints and the minutes they earned. Kept in this browser and, once signed in, on the profile. */
export interface LearningState {
  /** Local calendar day (YYYY-MM-DD) to minutes from reviews and checkpoints. */
  days: Record<string, number>;
  /** Question id to its place in the schedule: box 1 to 5, and the local day it is due. */
  reviews: Record<string, { box: number; due: string }>;
  /** Level id to the titles of its finished checkpoints. */
  checkpoints: Record<string, string[]>;
}

export const EMPTY_LEARNING_STATE: LearningState = { days: {}, reviews: {}, checkpoints: {} };

/** Days until a question returns, by box. */
export const REVIEW_INTERVALS = [1, 3, 7, 16, 35];
export const REVIEW_SIZE = 5;
const REVIEW_MINUTES = 3;

// ─── Local calendar days ─────────────────────────────────────────────────────

/** The learner's own calendar date, as YYYY-MM-DD. */
export function localDay(date: Date): string {
  const pad = (value: number, length: number) => String(value).padStart(length, '0');
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1, 2)}-${pad(date.getDate(), 2)}`;
}

/** Whole days since 1970 for a YYYY-MM-DD day. Counted in UTC, so clock changes never add or lose a day. */
export function dayNumber(day: string): number {
  return Date.parse(`${day}T00:00:00Z`) / 86_400_000;
}

export function dayFromNumber(value: number): string {
  return new Date(value * 86_400_000).toISOString().slice(0, 10);
}

export const addDays = (day: string, count: number): string => dayFromNumber(dayNumber(day) + count);

function isDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const number = dayNumber(value);
  return Number.isFinite(number) && dayFromNumber(number) === value;
}

// ─── Reading and merging ─────────────────────────────────────────────────────

function entriesOf(value: unknown): [string, unknown][] {
  return value && typeof value === 'object' && !Array.isArray(value) ? Object.entries(value).filter(([key]) => key.length <= 200) : [];
}

const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0;

/** Reads saved state from anywhere, dropping whatever is malformed. Never throws. */
export function parseLearningState(value: unknown): LearningState {
  const source = Object.fromEntries(entriesOf(value));
  return {
    days: Object.fromEntries(entriesOf(source.days).flatMap(([day, minutes]) =>
      isDay(day) && isCount(minutes) ? [[day, Math.min(Math.ceil(minutes), 1440)]] : [])),
    reviews: Object.fromEntries(entriesOf(source.reviews).flatMap(([id, record]) => {
      const { box, due } = Object.fromEntries(entriesOf(record));
      return isCount(box) && isDay(due) ? [[id, { box: Math.min(Math.ceil(box), REVIEW_INTERVALS.length), due }]] : [];
    })),
    checkpoints: Object.fromEntries(entriesOf(source.checkpoints).flatMap(([id, titles]) => {
      const kept = Array.isArray(titles) ? titles.filter((title): title is string => typeof title === 'string' && title !== '' && title.length <= 200) : [];
      return kept.length ? [[id, [...new Set(kept)]]] : [];
    })),
  };
}

function mergeRecords<T>(a: Record<string, T>, b: Record<string, T>, pick: (x: T, y: T) => T): Record<string, T> {
  const merged = new Map(Object.entries(a));
  for (const [key, value] of Object.entries(b)) {
    const other = merged.get(key);
    merged.set(key, other === undefined ? value : pick(other, value));
  }
  return Object.fromEntries(merged);
}

/** Combines two devices. The order does not matter, and merging the same state twice changes nothing. */
export function mergeLearningState(a: LearningState, b: LearningState): LearningState {
  return {
    days: mergeRecords(a.days, b.days, Math.max),
    // Only due questions are asked, so the latest answer always has the later due date.
    reviews: mergeRecords(a.reviews, b.reviews, (x, y) => x.due === y.due ? (x.box <= y.box ? x : y) : x.due > y.due ? x : y),
    checkpoints: mergeRecords(a.checkpoints, b.checkpoints, (x, y) => [...new Set([...x, ...y])]),
  };
}

/** The same text for the same state, whatever order it was built in. */
export function serializeLearningState(state: LearningState): string {
  const sorted = <T>(record: Record<string, T>) => Object.entries(record).sort(([a], [b]) => a < b ? -1 : 1);
  return JSON.stringify([sorted(state.days), sorted(state.reviews).map(([id, { box, due }]) => [id, box, due]), sorted(state.checkpoints).map(([id, titles]) => [id, [...titles].sort()])]);
}

// ─── Changes ─────────────────────────────────────────────────────────────────

function addMinutes(state: LearningState, minutes: number, now: Date): LearningState {
  const today = localDay(now);
  return { ...state, days: { ...state.days, [today]: Math.min((state.days[today] ?? 0) + minutes, 1440) } };
}

/** Finishing a checkpoint counts once; repeating it changes nothing. */
export function withCheckpoint(state: LearningState, levelId: string, title: string, minutes: number, now = new Date()): LearningState {
  const done = state.checkpoints[levelId] ?? [];
  if (done.includes(title)) return state;
  const next = { ...state, checkpoints: { ...state.checkpoints, [levelId]: [...done, title] } };
  return addMinutes(next, Math.max(1, Math.round(minutes) || 0), now);
}

export function isReviewDue(state: LearningState, questionId: string, today: string): boolean {
  const record = state.reviews[questionId];
  return !record || record.due <= today;
}

/** Minutes a review of this many questions is worth: 3 for a full one, at least 1. */
export function reviewMinutes(count: number): number {
  return count <= 0 ? 0 : Math.max(1, Math.round((REVIEW_MINUTES * Math.min(count, REVIEW_SIZE)) / REVIEW_SIZE));
}

/** Right moves a question to its next box, wrong sends it back to the first. Questions that are not due are left alone. */
export function withReview(state: LearningState, answers: { id: string; correct: boolean }[], now = new Date()): LearningState {
  const today = localDay(now);
  const due = new Map(answers.filter(({ id }) => isReviewDue(state, id, today)).map(({ id, correct }) => [id, correct]));
  if (!due.size) return state;
  const reviews = Object.fromEntries([...due].map(([id, correct]) => {
    const box = correct ? Math.min((state.reviews[id]?.box ?? 0) + 1, REVIEW_INTERVALS.length) : 1;
    return [id, { box, due: addDays(today, REVIEW_INTERVALS[box - 1]!) }];
  }));
  return addMinutes({ ...state, reviews: { ...state.reviews, ...reviews } }, reviewMinutes(due.size), now);
}

// ─── This browser's copy, one per learner ────────────────────────────────────

const EVENT = 'fde-learning-changed';
const keyFor = (userId: string | null) => `fde-learning:v1:${userId ?? 'guest'}`;

let owner: string | null = null;
let snapshotSource = '';
let snapshot = EMPTY_LEARNING_STATE;

function readRaw(key: string): string {
  try { return localStorage.getItem(key) ?? ''; } catch { return ''; }
}

function parseRaw(raw: string): LearningState {
  try { return parseLearningState(JSON.parse(raw || '{}')); } catch { return EMPTY_LEARNING_STATE; }
}

function write(key: string, state: LearningState): void {
  try { localStorage.setItem(key, JSON.stringify(state)); } catch { /* storage full or blocked */ }
}

/** Chooses whose copy is read and written; null is a guest. */
export function setLearningOwner(userId: string | null): void {
  if (owner === userId) return;
  owner = userId;
  window.dispatchEvent(new Event(EVENT));
}

export const getLearningOwner = (): string | null => owner;

/** The owner's local copy; the same object is returned until it changes. */
export function getLearningSnapshot(): LearningState {
  const key = keyFor(owner);
  const raw = readRaw(key);
  const source = `${key}\n${raw}`;
  if (source !== snapshotSource) {
    snapshotSource = source;
    snapshot = parseRaw(raw);
  }
  return snapshot;
}

export function saveLearningLocally(state: LearningState): void {
  write(keyFor(owner), state);
  window.dispatchEvent(new Event(EVENT));
}

export function subscribeLearning(callback: () => void): () => void {
  window.addEventListener(EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

/** Moves what a guest did in this browser into their account's copy, then clears the guest copy. */
export function adoptGuestLearningState(userId: string): void {
  const guestKey = keyFor(null);
  const raw = readRaw(guestKey);
  if (!raw) return;
  const userKey = keyFor(userId);
  const merged = mergeLearningState(parseRaw(readRaw(userKey)), parseRaw(raw));
  try {
    localStorage.setItem(userKey, JSON.stringify(merged));
    localStorage.removeItem(guestKey);
  } catch { /* storage full or blocked: keep the guest copy for next time */ }
  window.dispatchEvent(new Event(EVENT));
}
