/** What Zoya says. Rules: one or two short lines, never guilt, and the explanation is right before it is funny. */

/** The same moment always gets the same line, so she does not change her mind on a re-render. */
function pick(lines: string[], seed: string): string {
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return lines[hash % lines.length]!;
}

const PASS_LINES = [
  'That works. On to the next one?',
  'Nice and clean. I would ship that.',
  'You got it. That one trips up plenty of people.',
  'Done. See, you did not need me for that.',
  'Works first time you run it for a customer, too.',
];

export const passLine = (level: { id: string; cheer?: string }): string => level.cheer ?? pick(PASS_LINES, level.id);

/** Share of the daily goal from which it is fair to call it close. */
const NEARLY_THERE = 0.7;

export function greeting({ passedCount, streak, today, goal, topic }: { passedCount: number; streak: number; today: number; goal: number; topic: string | undefined }): string {
  if (passedCount === 0) return 'Hi, I’m Zoya. I do this job, and I’ll be around if you get stuck. Ready for level one?';
  if (!topic) return 'You finished everything. I have nothing left to teach you.';
  if (today >= goal) return 'That’s your goal for today. Rest, or do one more if you’re enjoying it.';
  if (today >= goal * NEARLY_THERE) return `Good going. We’re in ${topic}, and you’re close to today’s goal.`;
  if (today > 0) return `Good start today. Shall we carry on with ${topic}?`;
  if (streak > 1) return `${streak} days in a row. Shall we pick up ${topic}?`;
  return `Good to see you. We were in ${topic}. Want to pick it up?`;
}

const PYTHON_ERRORS: [RegExp, (match: RegExpExecArray) => string][] = [
  [/unterminated string literal|EOL while scanning/, () => 'A quote was opened but never closed. Check that each " has a partner.'],
  [/expected ':'/, () => 'Python wants a colon at the end of that line. I still forget those.'],
  [/was never closed|unexpected EOF/, () => 'There’s a bracket open somewhere. Count your ( and ).'],
  [/IndentationError|TabError/, () => 'It’s the spacing. Lines inside an if, for or def need four spaces in front.'],
  [/SyntaxError/, () => 'Python couldn’t read that line. Look for a missing quote, bracket or colon.'],
  [/NameError: name '([^']+)' is not defined\. Did you mean: '([^']+)'/, (match) => `Tiny typo. You wrote ${match[1]}, and I think you meant ${match[2]}.`],
  [/NameError: name '([^']+)' is not defined/, (match) => `Python has never heard of ${match[1]}. If it’s text, add quotes. If it’s a variable, check the spelling.`],
  [/NoneType/, () => 'Something came back empty. Did a function forget its return?'],
  [/can only concatenate str/, () => 'You can’t + text and a number. To show them side by side, use an f-string. I did this in my first week.'],
  [/unsupported operand type.*'(?:int|str)'.*'(?:int|str)'|not supported between instances of '(?:int|str)' and '(?:int|str)'/, () => 'You’re mixing text and a number. One of them still has quotes around it. Turn it into a number with int().'],
  [/KeyError: (.+)/, (match) => `There’s no ${match[1]!.trim()} in that dictionary. Check the spelling, and the quotes.`],
  [/ValueError: invalid literal for int/, () => 'int() got text that isn’t a whole number. Catch it with try and except ValueError.'],
  [/ModuleNotFoundError|ImportError/, () => 'Python can’t find what you’re importing. Check the file name and the function name.'],
  [/FileNotFoundError/, () => 'That file isn’t where Python is looking. Check the name, letter by letter.'],
  [/AttributeError/, () => 'That value doesn’t have the thing after the dot. Print it and see what it really is.'],
  [/IndexError/, () => 'You asked for an item past the end of the list. Counting starts at 0.'],
  [/ZeroDivisionError/, () => 'Something got divided by zero. Even Python won’t do that.'],
  // pytest shows the comparison that failed, for example "E   assert 10 == 12".
  [/^E\s+(?:AssertionError: )?assert (.{1,60}?) == (.{1,60})$/m, (match) => match[1] === match[2] ? 'Close. The two values start and end the same, so the difference is in the middle. Details shows them.' : `The test got \`${match[1]}\` and wanted \`${match[2]}\`.${match[1] === 'None' ? ' Did a function forget its return?' : ''}`],
  [/AssertionError/, () => 'The code ran, but the answer is different from what the test wanted. Compare the two numbers.'],
];

/** Plain-words reason a Python check failed, or null when there is nothing useful to add. */
export function explainPython({ actual, expected, error }: { actual: string; expected: string; error?: string }): string | null {
  // The last line of a traceback names the error; pytest reports it in the output instead.
  const report = [error ?? '', actual].join('\n');
  for (const [pattern, line] of PYTHON_ERRORS) {
    const match = pattern.exec(report);
    if (match) return line(match);
  }
  if (!expected) return null;
  if (!actual.trim()) return 'It ran, but printed nothing. Is there a print() in there?';
  if (actual.trim().toLowerCase() === expected.trim().toLowerCase() && actual.trim() !== expected.trim()) return 'So close. Only the capital letters are different.';
  if (actual.replace(/\s+/g, '') === expected.replace(/\s+/g, '')) return 'The words are right. It’s just the spaces or line breaks.';
  return 'It runs, so you’re close. Compare what I expected with what you got.';
}
