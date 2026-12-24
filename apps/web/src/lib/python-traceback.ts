const WORKSPACE = '/home/pyodide/';

/** Keep only the learner's own lines of a traceback, not the frames of the in-browser runner around them. */
export function trimTraceback(message: string): string {
  const lines = message.split('\n');
  const first = lines.findIndex((line) => line.includes(`File "${WORKSPACE}`));
  if (first < 1 || !lines[0]!.startsWith('Traceback')) return message;
  return [lines[0], ...lines.slice(first)].join('\n').replaceAll(WORKSPACE, '');
}
