import { z } from 'zod';

// ─── Environment types ────────────────────────────────────────────────────────

export const LevelEnvironmentSchema = z.enum([
  'python',
  'sql',
  'shell',
  'git',
  'js',
  'ts',
  'docker',
  'kubernetes',
  'aws',
  'terraform',
  'ci',
  'http',
  'observability',
  'ai',
  'writing',
  'roleplay',
  'quiz',
  'realworld',
]);

export type LevelEnvironment = z.infer<typeof LevelEnvironmentSchema>;

// ─── Level type ───────────────────────────────────────────────────────────────

export const LevelTypeSchema = z.enum([
  'code',
  'sql',
  'terminal',
  'console',
  'project',
  'quiz',
  'writing',
  'roleplay',
  'decomposition',
  'realworld',
]);

export type LevelType = z.infer<typeof LevelTypeSchema>;

// ─── Level status ─────────────────────────────────────────────────────────────

export const LevelStatusSchema = z.enum([
  'locked',
  'unlocked',
  'in_progress',
  'passed',
]);

export type LevelStatus = z.infer<typeof LevelStatusSchema>;

// ─── Check kinds ──────────────────────────────────────────────────────────────

export const CheckKindSchema = z.enum([
  'stdout_equals',
  'stdout_matches',
  'stderr_contains',
  'exit_code',
  'file_exists',
  'file_contains',
  'json_equals',
  'pytest_passes',
  'vitest_passes',
  'preview_contains',
  'sql_result_equals',
  'sql_plan_uses_index',
  'git_state',
  'sim_state',
  'sim_command_used',
  'http_response',
  'live_url',
  'github_repo',
  'checker_token',
  'ai_rubric',
  'checklist',
  'time_limit',
]);

export type CheckKind = z.infer<typeof CheckKindSchema>;

// ─── Individual check ─────────────────────────────────────────────────────────

const BaseCheckSchema = z.object({
  kind: CheckKindSchema,
  /** Shell command to run before checking (optional) */
  run: z.string().optional(),
  /** Human-readable label for this check */
  label: z.string().optional(),
});

export const CheckSchema = BaseCheckSchema.and(
  z.record(z.string(), z.unknown()),
);

export type Check = z.infer<typeof CheckSchema>;

// ─── Feedback rule ────────────────────────────────────────────────────────────

export const FeedbackRuleSchema = z.object({
  when: z.record(z.string(), z.unknown()),
  message: z.string(),
});

export type FeedbackRule = z.infer<typeof FeedbackRuleSchema>;

// ─── Starter file ─────────────────────────────────────────────────────────────

export const StarterFileSchema = z.object({
  path: z.string(),
  from: z.string().optional(),
  content: z.string().optional(),
});

export type StarterFile = z.infer<typeof StarterFileSchema>;

// ─── Checkpoint ───────────────────────────────────────────────────────────────

/** One step of a longer level. It is finished when its own checks and tests pass, or, without any, when the whole level does. */
export const CheckpointSchema = z.object({
  title: z.string().min(3).max(60),
  minutes: z.number().int().min(1),
  /** Indexes into the level's `checks`. */
  checks: z.array(z.number().int().min(0)).optional(),
  /** Names of pytest functions, for levels checked by `pytest_passes`. */
  tests: z.array(z.string().regex(/^test_\w+$/, { message: 'Use the bare name of a pytest function, e.g. test_totals' })).optional(),
}).strict();

export type Checkpoint = z.infer<typeof CheckpointSchema>;

// ─── Level (level.yaml) ───────────────────────────────────────────────────────

const LevelObjectSchema = z.object({
  /** Unique identifier: phase-week-topic-number, never reused */
  id: z.string().regex(/^p\d-w\d{2}-[a-z0-9-]+-\d{3}$/, {
    message: 'Level ID must match pattern p{phase}-w{week}-{topic}-{number}, e.g. p0-w01-py-001',
  }),
  title: z.string().min(3).max(80),
  phase: z.number().int().min(0).max(6),
  week: z.number().int().min(1).max(24),
  module: z.string(),
  order: z.number().int().min(1),
  difficulty: z.number().int().min(1).max(5),
  estimated_minutes: z.number().int().min(1).max(180),
  type: LevelTypeSchema,
  environment: LevelEnvironmentSchema,
  lesson: z.string().optional(),
  task: z.string().min(10),
  starter_files: z.array(StarterFileSchema).optional(),
  checks: z.array(CheckSchema).min(1),
  hints: z.array(z.string()).min(2, { message: 'Every level needs at least 2 hints' }),
  feedback: z.array(FeedbackRuleSchema).optional(),
  /** What Zoya says when this level is passed. */
  cheer: z.string().max(110).optional(),
  solution: z.string().optional(),
  unlocks: z.array(z.string()).optional(),
  tags: z.array(z.string()).optional(),
  mobile_compatible: z.boolean().optional(),
  real_world_guide: z.string().optional(),
  timed: z.boolean().optional(),
  /** Steps of a level longer than 15 minutes. The last one is the whole level passing. */
  checkpoints: z.array(CheckpointSchema).min(2, { message: 'Use at least 2 checkpoints, or none' }).optional(),
});

/** Longest checkpoint, in minutes, for levels of up to an hour. */
const MAX_CHECKPOINT_MINUTES = 15;
/** Levels longer than this are projects, which may split into bigger steps, or not at all. */
export const PROJECT_MINUTES = 60;

export const LevelSchema = LevelObjectSchema.superRefine((level, ctx) => {
  const { checkpoints } = level;
  if (!checkpoints) return;
  const fail = (path: (string | number)[], message: string) => { ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['checkpoints', ...path], message }); };
  const total = checkpoints.reduce((sum, item) => sum + item.minutes, 0);
  if (total !== level.estimated_minutes) fail([], `Checkpoint minutes add up to ${String(total)}, but estimated_minutes is ${String(level.estimated_minutes)}`);
  const project = level.estimated_minutes > PROJECT_MINUTES;
  const most = project ? 8 : 4;
  if (checkpoints.length > most) fail([], `Use at most ${String(most)} checkpoints`);
  const hasPytest = level.checks.some((check) => check.kind === 'pytest_passes');
  const titles = new Set<string>();
  checkpoints.forEach((item, index) => {
    if (!project && item.minutes > MAX_CHECKPOINT_MINUTES) fail([index, 'minutes'], `A checkpoint takes at most ${String(MAX_CHECKPOINT_MINUTES)} minutes`);
    // Finished checkpoints are remembered by title.
    if (titles.has(item.title)) fail([index, 'title'], `Two checkpoints are called "${item.title}"`);
    titles.add(item.title);
    for (const check of item.checks ?? []) if (check >= level.checks.length) fail([index, 'checks'], `There is no check ${String(check)}; this level has ${String(level.checks.length)}`);
    if (item.tests?.length && !hasPytest) fail([index, 'tests'], 'Only levels with a pytest_passes check can use tests');
  });
});

export type Level = z.infer<typeof LevelSchema>;

// ─── Module (a collection of levels) ─────────────────────────────────────────

export const ModuleSchema = z.object({
  id: z.string(),
  title: z.string(),
  week: z.number().int(),
  phase: z.number().int(),
  levels: z.array(z.string()),  // level IDs in order
  checkpoint_level: z.string().optional(),
});

export type Module = z.infer<typeof ModuleSchema>;

// ─── curriculum.yaml ─────────────────────────────────────────────────────────

export const CurriculumSchema = z.object({
  version: z.string(),
  phases: z.array(
    z.object({
      id: z.number().int(),
      title: z.string(),
      weeks: z.array(
        z.object({
          week: z.number().int(),
          title: z.string(),
          modules: z.array(z.string()),  // module IDs
        }),
      ),
      project: z.string().optional(),
    }),
  ),
});

export type Curriculum = z.infer<typeof CurriculumSchema>;
