/** Monaco's name for the theme the learner chose. */
export const editorTheme = (): 'vs' | 'vs-dark' => document.documentElement.getAttribute('data-theme') === 'light' ? 'vs' : 'vs-dark';

/** Colours for xterm, which cannot read CSS variables itself. */
export function terminalTheme(): { background: string; foreground: string; cursor: string } {
  const styles = getComputedStyle(document.documentElement);
  const color = (name: string, fallback: string) => styles.getPropertyValue(name).trim() || fallback;
  return { background: color('--terminal-bg', '#0a0c08'), foreground: color('--terminal-fg', '#dfe2d6'), cursor: color('--terminal-accent', '#c9f73a') };
}
