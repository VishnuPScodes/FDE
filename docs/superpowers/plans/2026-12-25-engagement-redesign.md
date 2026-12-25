# Engagement redesign: implementation plan

**Goal:** build all five stages of `docs/ENGAGEMENT_REDESIGN.html` (the spec; its prototype shows the level screen).
**How:** parallel workers in ONE working tree on branch `feat/engagement-redesign`. Each owns the files listed and edits nothing else.

## Rules for every worker
- Edit only files you own. If you need a change elsewhere, say so in your report. Other workers are editing at the same time: type errors in files you do not own are expected; do not fix or revert them.
- Never run git commands that change state (commit, stash, checkout, restore, reset, clean). Never push, deploy, or touch the live database, `.env*` or Vercel.
- No new dependencies. Follow existing patterns, CSS modules and tokens in `apps/web/src/index.css`. Keep the lime look.
- Copy rules: `docs/STYLE_GUIDE.md`. Plain words, no guilt, no emoji in new UI.
- Keyboard and screen-reader use, 390px width, light theme, `prefers-reduced-motion`.
- Everything works when `profiles.learning_state` does not exist yet (fall back to this browser), as `topic_starts` does.
- Write tests first for logic. Finish with your own tests passing. Report: done, not done, needed from others.

## Shared contracts (exact names)
```ts
// lib/progress.ts — worker SYNC
setProgressOwner(userId: string | null): void            // storage key fde-progress:v2:<userId|guest>; fires the change event
saveProgress(token: string | null, update): Promise<void> // null = guest: saved locally, still fires the first-pass event
flushProgress(token: string): Promise<void>               // re-sends rows that never reached the server
adoptGuestProgress(userId: string): void                  // merge guest rows into this user, mark unsent, clear guest
// lib/guest.ts — SYNC
GUEST_LEVEL_LIMIT = 5; guestLevelIds: string[]            // p0-w01-py-001 … 005
canGuestOpen(pathname: string): boolean                   // /dashboard, /learn…, /review, /profile, first five levels
// components/SavePrompt.tsx — SYNC. default export <SavePrompt passedCount={n} />
//   guests only: dismissible offer after level 2, firm after level 5; renders null otherwise
// AuthContext additions — SYNC: isGuest: boolean; saveLearningState(state: LearningState): Promise<void>; profile.learning_state?: unknown

// lib/learning-state.ts — worker HABIT
interface LearningState { days: Record<string, number>          // local YYYY-MM-DD -> minutes from reviews and checkpoints
  reviews: Record<string, { box: number; due: string }>         // question id
  checkpoints: Record<string, string[]> }                       // level id -> finished checkpoint titles
parseLearningState(value: unknown): LearningState; mergeLearningState(a, b): LearningState
setLearningOwner(userId: string | null): void; adoptGuestLearningState(userId: string): void
// hooks/useLearningState.ts — HABIT
useLearningState(): { state: LearningState; recordCheckpoint(levelId: string, title: string, minutes: number): void; recordReview(answers: { id: string; correct: boolean }[]): void }
// lib/engagement.ts — HABIT
levelXp(level: Pick<LevelMeta,'difficulty'|'estimated_minutes'>): number   // max(20 + 10*difficulty, 20 + 2*minutes)
totalXp(levels, passed, state?: LearningState): number     // unpassed levels add their finished checkpoints' share
GOAL_MINUTES: Record<number, number> = {1:5, 2:10, 3:20, 5:30}  // the STORED daily_goal codes stay 1,2,3,5: no migration
minutesToday(rows, levels, state, now?): number
streakInfo(rows, state, now?): { current: number; longest: number; restDays: number; totalDays: number; activeToday: boolean; rested: Set<string> }
//   1 rest day earned per 5 active days, max 2 held, spent automatically on missed days; rested days keep but do not add to the count
// lib/review.ts — HABIT
interface ReviewQuestion { id: string; lesson: string; prompt: string; options: string[]; answer: number; why: string }
loadReviewQuestions(): Promise<ReviewQuestion[]>; questionsForLesson(lessonPath: string): Promise<ReviewQuestion[]>
dueQuestions(questions, levels, passed, state, now?, limit = 5): ReviewQuestion[]   // only lessons with a passed level; intervals 1,3,7,16,35 days
// pages/ReviewPage.tsx at /review — HABIT (SYNC adds the route). hooks/useDueReview.ts: useDueReview(): { count: number; ready: boolean }

// lib/missions.ts — worker PAGES
interface Mission { id: string; module: string; title: string; customer: string; problem: string; reply: string; levels: string[]; finale?: boolean }
loadMissions(): Promise<Mission[]>; missionFor(levelId: string, missions: Mission[]): Mission | undefined; hooks/useMissions.ts: useMissions(): Mission[]
```
Content files (workers CONTENT-*): `content/review/week-NN.yaml` = list of ReviewQuestion; `content/missions/week-NN.yaml` = list of Mission.
- Question id `w01-printing-1`; `lesson` = path under content, e.g. `phases/phase-0-foundations/week-01/lessons/01-printing.md`; the first question of each lesson is the level's Check step; 3 per lesson; 3 options; prompt may use markdown code.
- Mission id `w01-python-basics-1`; every core level (order < 90) in exactly one mission, course order, 3–5 levels each (a topic with fewer has one mission); the last mission of a topic has `finale: true`, a title starting "Customer call:".
- level.yaml gains `checkpoints: [{ title: string, minutes: int, checks?: int[], tests?: string[] }]` (PLAYER adds it to the schema): 2–4 for levels over 15 minutes, minutes sum to estimated_minutes, each ≤ 15; `checks` = indexes into `checks`, `tests` = pytest function names. The last checkpoint is the whole level passing.

## File ownership
- **SYNC**: lib/progress.ts, lib/guest.ts, hooks/useLevelSubmission.ts, hooks/useProgress.ts, contexts/AuthContext.tsx, components/ProtectedRoute.tsx, components/SavePrompt.*, App.tsx, layouts/*, pages/SignInPage.*, ConsentPage, PrivacyPage; apps/api/src/**; their tests.
- **HABIT**: lib/engagement.ts, lib/learning-state.ts, lib/review.ts, hooks/useLearningState.ts, hooks/useDueReview.ts, hooks/useDailyGoal.ts, pages/ReviewPage.*, supabase/migrations/<new>, their tests.
- **PLAYER**: pages/LevelPage.*, all components/*Workspace*, LessonCards, CheckResultsPanel, PassCelebration, ZoyaSays, TopicStartCard, LevelFeedback, ResettableWorkspace, new components/level/*, lib graders, lib/python-runtime.ts, lib/zoya.ts, packages/content-schema/**, their tests.
- **PAGES**: pages/DashboardPage, LearnPage, ModulePage, ProfilePage, SettingsPage, LandingPage (+css), components/home/*, prerender roadmap CSS/markup, lib/missions.ts, hooks/useMissions.ts, public pages, vite.config.ts, level-index-plugin.ts, index.css, their tests.
- **CONTENT-A** weeks 1–5, **-B** 6–10, **-C** 11–14, **-D** 15–19, **-E** 20–24: files under those weeks in content/phases, plus their content/review and content/missions files.

## Review focus
1. Second account on one browser never sees the first one's rows or learning state.
2. Offline or guest pass, then sign-in: reaches the server once, keeps its pass date.
3. Wrong answer: code, task and message all visible; nothing jumps.
4. No review questions due, or content missing for a level: no dead end.
5. Rest days across month ends, daylight saving changes and long gaps.
