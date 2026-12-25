import type { SubmissionCheckResult } from '../hooks/useLevelSubmission';
import { explainPython } from './zoya';

export type GradedCheck = SubmissionCheckResult & { error?: string; output?: string; tests?: Record<string, boolean> };
export interface Reason { title: string; body: string }

const SQL_ERRORS: [RegExp, (match: RegExpExecArray) => string][] = [
  [/syntax error at or near "([^"]+)"/, (match) => `Postgres got lost at \`${match[1]}\`. Look just before it for a missing comma, quote or keyword.`],
  [/syntax error at end of input|unterminated/, () => 'The query stops too early. Is a bracket, a quote or the last part missing?'],
  [/relation "([^"]+)" does not exist/, (match) => `There is no table called \`${match[1]}\`. The schema list has the right names.`],
  [/column "?([\w.]+)"? does not exist/, (match) => `There is no column called \`${match[1]}\`. Text values need single quotes, and the schema list has the column names.`],
  [/column "([^"]+)" must appear in the GROUP BY/, (match) => `Every column you show has to be grouped or totalled. Add \`${match[1]}\` to GROUP BY, or wrap it in SUM, COUNT or MAX.`],
  [/column reference "([^"]+)" is ambiguous/, (match) => `Two tables have a column called \`${match[1]}\`. Put the table name in front of it.`],
  [/aggregate functions are not allowed in WHERE/, () => 'WHERE runs before the totals exist. Use HAVING for a condition on SUM or COUNT.'],
  [/division by zero/, () => 'Something got divided by zero. NULLIF around the divisor avoids it.'],
];

function rowsOf(text: string): Record<string, unknown>[] | null {
  try {
    const rows: unknown = JSON.parse(text);
    return Array.isArray(rows) ? rows as Record<string, unknown>[] : null;
  } catch {
    return null;
  }
}

const count = (value: number, word: string) => `${value} ${word}${value === 1 ? '' : 's'}`;

function explainSql(check: GradedCheck): string | null {
  for (const [pattern, line] of SQL_ERRORS) {
    const match = pattern.exec(check.error ?? '');
    if (match) return line(match);
  }
  if (check.error) return check.error;
  if (check.kind === 'sql_plan_uses_index') return 'The answer comes back, but Postgres still reads the whole table instead of using an index.';
  const wanted = rowsOf(check.expected);
  const got = rowsOf(check.actual);
  if (!wanted || !got) return null;
  if (!got.length && wanted.length) return 'The query runs, but no rows come back. Is the filter too strict?';
  if (got.length !== wanted.length) return `The query runs. It gives ${count(got.length, 'row')}, and the task needs ${wanted.length}.`;
  const columns = (rows: Record<string, unknown>[]) => Object.keys(rows[0] ?? {}).sort().join(', ');
  if (columns(got) !== columns(wanted)) return `Right number of rows. The columns should be \`${Object.keys(wanted[0] ?? {}).join(', ')}\`.`;
  return 'Right rows and columns, but some values or their order are different.';
}

function explainScript(check: GradedCheck): string | null {
  const failedTest = /^× (.+)$/m.exec(check.output ?? '')?.[1];
  const missing = /ReferenceError: (\S+) is not defined/.exec(`${check.error ?? ''}\n${failedTest ?? ''}`)?.[1] ?? /(\w+) is not defined/.exec(`${check.error ?? ''}\n${failedTest ?? ''}`)?.[1];
  if (missing) return `Nothing here is called \`${missing}\`. Check the spelling, and that you created it first.`;
  if (check.error) return check.error.trim().split('\n').find((line) => line.trim())?.trim() ?? null;
  return failedTest ? `${failedTest}.` : null;
}

/** Grader labels fall back to the kind of check, which means nothing to a learner. */
const isPlainLabel = (check: GradedCheck) => check.label !== '' && check.label.toLowerCase() !== check.kind.replaceAll('_', ' ');

function explainAny(check: GradedCheck): string {
  if (isPlainLabel(check)) return `Still to do: ${check.label.replace(/[.!]$/, '')}.`;
  const expected = check.expected.trim();
  const short = expected !== '' && expected !== 'true' && expected.length <= 70 && !expected.includes('\n');
  if (check.kind === 'sim_command_used' && short) return `I have not seen \`${expected}\` yet.`;
  if (short) return `I looked for \`${expected}\` and did not find it yet.`;
  return 'Something the task asks for is still missing. Details shows what I looked for.';
}

/** Why a submission did not pass, in a line or two. */
export function explainResults(environment: string, results: GradedCheck[]): Reason {
  const tests = results.flatMap((result) => Object.values(result.tests ?? {}));
  const counted = tests.length > 1 ? { all: tests, word: 'tests' } : { all: results.map((result) => result.passed), word: 'checks' };
  const right = counted.all.filter(Boolean).length;
  const title = right > 0 && right < counted.all.length ? `${right} of ${counted.all.length} ${counted.word} pass` : 'Not quite yet';

  const failed = results.find((result) => !result.passed);
  if (!failed) return { title, body: '' };
  const own = environment === 'python' ? explainPython(failed)
    : environment === 'sql' ? explainSql(failed)
    : environment === 'ts' || environment === 'js' ? explainScript(failed)
    : null;
  return { title, body: failed.feedback ?? own ?? explainAny(failed) };
}
