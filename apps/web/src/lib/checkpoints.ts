import type { Checkpoint } from '@fde/content-schema';

/** The parts of a graded check that decide which steps are finished. */
interface Graded { passed: boolean; tests?: Record<string, boolean> }

const isLast = (steps: Checkpoint[], index: number) => index === steps.length - 1;

/** Nothing can tell whether such a step is finished, so it is advice rather than something to tick. */
export function isGuidance(steps: Checkpoint[], index: number): boolean {
  const step = steps[index];
  return !isLast(steps, index) && !step?.checks?.length && !step?.tests?.length;
}

/**
 * Titles of the steps these results finish. `checkCount` is how many checks the
 * level has: a workspace that reports a different number cannot be matched by index.
 * `given` is what the starting files pass untouched. A step they finish on their own only counts
 * once the learner has finished one of theirs.
 */
export function finishedSteps(steps: Checkpoint[], results: Graded[], checkCount: number, given?: Graded[]): string[] {
  const done = passingSteps(steps, results, checkCount);
  if (!given) return done;
  const free = passingSteps(steps, given, checkCount);
  return done.every((title) => free.includes(title)) ? [] : done;
}

function passingSteps(steps: Checkpoint[], results: Graded[], checkCount: number): string[] {
  const everything = results.length > 0 && results.every((result) => result.passed);
  const tests: Record<string, boolean> = {};
  for (const result of results) {
    for (const [name, ok] of Object.entries(result.tests ?? {})) tests[name] = (tests[name] ?? true) && ok;
  }
  return steps.filter((step, index) => {
    if (isGuidance(steps, index)) return false;
    if (everything) return true;
    // The last step is the whole level passing.
    if (isLast(steps, index)) return false;
    const checksPass = (step.checks ?? []).every((check) => results.length === checkCount && results[check]?.passed === true);
    return checksPass && (step.tests ?? []).every((name) => tests[name] === true);
  }).map((step) => step.title);
}
