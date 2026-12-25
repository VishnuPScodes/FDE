import { useEffect, useRef } from 'react';

/** Enter and the right arrow go on, the left arrow goes back. For steps without anything to type in. */
export function useNextKeys(next: (() => void) | undefined, back?: () => void): void {
  const latest = useRef({ next, back });
  useEffect(() => { latest.current = { next, back }; });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.defaultPrevented) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('input, textarea, select, dialog, [contenteditable]')) return;
      const move = event.key === 'ArrowLeft' ? latest.current.back
        // Buttons and links handle Enter themselves.
        : event.key === 'ArrowRight' || (event.key === 'Enter' && !target?.closest('a, button, summary')) ? latest.current.next : undefined;
      if (!move) return;
      event.preventDefault();
      // Holding a key down must not race through the cards.
      if (!event.repeat) move();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
