import type { editor as MonacoEditor } from 'monaco-editor';

/** Where the cursor was, per level and learner, so a reload carries on in the same spot. */
interface EditorPlace { file: string; line: number; column: number; top: number }

const keyFor = (key: string) => `fde-cursor:${key}`;

function read(key: string): Partial<EditorPlace> {
  try { return JSON.parse(localStorage.getItem(keyFor(key)) ?? '{}') as Partial<EditorPlace>; } catch { return {}; }
}

/** The file that was open last, if it still exists. */
export function lastOpenFile(key: string, files: string[]): string | undefined {
  const { file } = read(key);
  return file !== undefined && files.includes(file) ? file : undefined;
}

export function rememberFile(key: string, file: string): void {
  if (read(key).file === file) return;
  try { localStorage.setItem(keyFor(key), JSON.stringify({ file })); } catch { /* storage blocked */ }
}

/** Put the cursor back, then keep track of it. Call once for each editor created. */
export function followCursor(editor: MonacoEditor.IStandaloneCodeEditor, key: string, file: string): void {
  const place = read(key);
  if (place.file === file && place.line && place.column) {
    editor.setPosition({ lineNumber: place.line, column: place.column });
    editor.setScrollTop(place.top ?? 0);
  }
  let timer = 0;
  const save = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      const position = editor.getPosition();
      if (!position) return;
      try { localStorage.setItem(keyFor(key), JSON.stringify({ file, line: position.lineNumber, column: position.column, top: editor.getScrollTop() } satisfies EditorPlace)); } catch { /* storage blocked */ }
    }, 300);
  };
  editor.onDidChangeCursorPosition(save);
  editor.onDidScrollChange(save);
  editor.onDidDispose(() => window.clearTimeout(timer));
}
