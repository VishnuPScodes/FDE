import { describe, it, expect } from 'vitest';
import { validateLevel } from '../validator';
import { lintLesson } from '../style-linter';

describe('validateLevel', () => {
  it('accepts a valid level', () => {
    const validLevel = {
      id: 'p0-w01-py-001',
      title: 'Say my name',
      phase: 0,
      week: 1,
      module: 'python-basics',
      order: 1,
      difficulty: 1,
      estimated_minutes: 3,
      type: 'code',
      environment: 'python',
      task: 'Print the name **Vishnu** in the terminal.',
      checks: [
        {
          kind: 'stdout_equals',
          run: 'python main.py',
          expected: 'Vishnu\n',
          normalize: ['trim_trailing_whitespace'],
        },
      ],
      hints: ['Python has a built-in function that shows text.', 'Try: print("...")'],
      unlocks: ['p0-w01-py-002'],
      tags: ['python', 'print'],
    };
    const result = validateLevel(validLevel);
    expect(result.success).toBe(true);
  });

  it('rejects a level with bad ID format', () => {
    const result = validateLevel({ id: 'bad-id', title: 'x', phase: 0, week: 1 });
    expect(result.success).toBe(false);
  });

  it('rejects a level with only 1 hint', () => {
    const result = validateLevel({
      id: 'p0-w01-py-001',
      title: 'Test level',
      phase: 0,
      week: 1,
      module: 'test',
      order: 1,
      difficulty: 1,
      estimated_minutes: 5,
      type: 'code',
      environment: 'python',
      task: 'Do something useful here.',
      checks: [{ kind: 'exit_code', run: 'python main.py', expected: 0 }],
      hints: ['Only one hint'],
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.some((e) => e.includes('2 hints'))).toBe(true);
    }
  });
});

describe('lintLesson', () => {
  it('flags banned words', () => {
    const result = lintLesson('This is a seamless solution that will elevate your skills.');
    expect(result.warnings.some((w) => w.message.includes('seamless'))).toBe(true);
    expect(result.warnings.some((w) => w.message.includes('elevate'))).toBe(true);
  });

  it('passes a clean lesson', () => {
    const clean = `
## What you will do

Write a Python function that reads a CSV file and prints the row count.

\`\`\`python
import csv
with open('data.csv') as f:
    rows = list(csv.reader(f))
print(len(rows))
\`\`\`

On the job, you will do this when a customer hands you a mystery spreadsheet.
    `;
    const result = lintLesson(clean);
    expect(result.warnings.filter((w) => !w.message.includes('Lesson is'))).toHaveLength(0);
  });

  it('flags too many bold phrases', () => {
    const result = lintLesson('**one** **two** **three** **four** extra bold text here.');
    expect(result.warnings.some((w) => w.message.includes('bold phrases'))).toBe(true);
  });
});

describe('checkpoints', () => {
  const level = (checkpoints: unknown, extra: Record<string, unknown> = {}) => validateLevel({
    id: 'p3-w10-llm-001', title: 'Call a model', phase: 3, week: 10, module: 'llm-basics', order: 1, difficulty: 2, estimated_minutes: 20,
    type: 'code', environment: 'python', task: 'Write the client function.', hints: ['One', 'Two'],
    checks: [{ kind: 'file_exists', path: 'main.py' }, { kind: 'pytest_passes', run: 'pytest -q test_main.py' }], checkpoints, ...extra,
  });
  const errors = (result: ReturnType<typeof validateLevel>) => (result.success ? '' : result.errors.join('\n'));
  const good = [{ title: 'Send the request', minutes: 8, tests: ['test_request'] }, { title: 'Handle a refusal', minutes: 12 }];

  it('accepts steps that add up, with the whole level as the last one', () => {
    expect(errors(level(good))).toBe('');
    expect(level(undefined).success).toBe(true);
  });
  it('rejects minutes that do not add up or a step that is too long', () => {
    expect(errors(level([{ ...good[0], minutes: 5 }, good[1]]))).toContain('add up to 17');
    expect(errors(level([{ ...good[0], minutes: 4 }, { ...good[1], minutes: 16 }]))).toContain('at most 15');
  });
  it('lets a project over an hour use up to eight steps of any length', () => {
    const steps = (count: number, minutes: number) => Array.from({ length: count }, (_, index) => ({ title: `Step ${index}`, minutes, checks: [0] }));
    expect(errors(level(steps(6, 30), { estimated_minutes: 180 }))).toBe('');
    expect(errors(level(steps(9, 20), { estimated_minutes: 180 }))).toContain('at most 8');
  });
  it('rejects a check that does not exist, and repeated titles', () => {
    expect(errors(level([{ title: 'Send the request', minutes: 8, checks: [2] }, good[1]]))).toContain('no check 2');
    expect(errors(level([good[0], { ...good[1], title: 'Send the request' }]))).toContain('Two checkpoints');
  });
  it('rejects tests on a level without pytest, and names that are not test functions', () => {
    expect(errors(level(good, { checks: [{ kind: 'file_exists', path: 'main.py' }] }))).toContain('pytest_passes');
    expect(errors(level([{ ...good[0], tests: ['TestClient::test_request'] }, good[1]]))).toContain('bare name');
  });
  it('rejects one or five steps', () => {
    expect(level([{ title: 'All of it', minutes: 20 }]).success).toBe(false);
    expect(level(Array.from({ length: 5 }, (_, index) => ({ title: `Step ${index}`, minutes: 4, checks: [0] }))).success).toBe(false);
  });
});
