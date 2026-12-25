import { describe, expect, it } from 'vitest';
import { loadAllLevels } from '../content-loader';
import { trimTraceback } from '../python-traceback';
import { explainPython, greeting, passLine } from '../zoya';

const fail = (actual: string, expected: string, error?: string) => explainPython({ actual, expected, error });

describe('explainPython', () => {
  it('puts common errors into plain words', () => {
    expect(fail('', 'x', "NameError: name 'ammount' is not defined")).toContain('ammount');
    expect(fail('', 'x', 'SyntaxError: unterminated string literal (detected at line 1)')).toContain('quote');
    expect(fail('', 'x', "NameError: name 'custmer' is not defined. Did you mean: 'customer'?")).toContain('meant customer');
    expect(fail('', 'x', 'TypeError: can only concatenate str (not "int") to str')).toContain('f-string');
    expect(fail('', 'x', "TypeError: '>' not supported between instances of 'str' and 'int'")).toContain('int()');
    expect(fail('', 'x', "TypeError: unsupported operand type(s) for +: 'int' and 'NoneType'")).toContain('return');
    expect(fail('', 'x', "KeyError: 'phone'")).toContain("'phone'");
  });
  it('reads a failed test from the pytest output', () => {
    expect(fail('E   AssertionError: assert None == 2400', '')).toBe('The test got `None` and wanted `2400`. Did a function forget its return?');
    expect(fail("E   assert ['a...z'] == ['a...z']", '')).toContain('in the middle');
    expect(fail('AssertionError', '')).toContain('different');
  });
  it('compares output when nothing crashed', () => {
    expect(fail('', 'Vishnu\n')).toContain('print()');
    expect(fail('vishnu\n', 'Vishnu\n')).toContain('capital');
    expect(fail('Hello,Pune!\n', 'Hello, Pune!\n')).toContain('spaces');
    expect(fail('5\n', '6\n')).toContain('Compare');
  });
});

describe('trimTraceback', () => {
  it('keeps the learner’s lines and drops the runner’s', () => {
    const message = 'Traceback (most recent call last):\n  File "/lib/python314.zip/_pyodide/_base.py", line 420, in run_async\n  File "<frozen runpy>", line 88\n  File "/home/pyodide/main.py", line 2, in <module>\n    print(x)\nNameError: name \'x\' is not defined';
    expect(trimTraceback(message)).toBe('Traceback (most recent call last):\n  File "main.py", line 2, in <module>\n    print(x)\nNameError: name \'x\' is not defined');
    expect(trimTraceback('Something else')).toBe('Something else');
  });
});

describe('Zoya’s lines', () => {
  it('greets by situation and never guilts a lost streak', () => {
    const base = { passedCount: 5, streak: 0, today: 0, goal: 2, topic: 'SQL Foundations' };
    expect(greeting({ ...base, passedCount: 0 })).toContain('I’m Zoya');
    expect(greeting({ ...base, today: 2 })).toContain('goal');
    expect(greeting({ ...base, today: 7, goal: 10 })).toContain('close to today’s goal');
    expect(greeting({ ...base, today: 3, goal: 10 })).toBe('Good start today. Shall we carry on with SQL Foundations?');
    expect(greeting(base)).toBe('Good to see you. We were in SQL Foundations. Want to pick it up?');
  });
  it('has something of its own to say for every Python Basics level', async () => {
    const levels = (await loadAllLevels()).filter((level) => level.module === 'python-basics');
    expect(levels).toHaveLength(15);
    expect(new Set(levels.map((level) => level.cheer)).size).toBe(15);
    expect(levels.every((level) => level.cheer)).toBe(true);
    expect(passLine({ id: 'p1-w03-api-001' })).toBe(passLine({ id: 'p1-w03-api-001' }));
  });
});
