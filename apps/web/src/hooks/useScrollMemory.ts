import { useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { NavigationType, useLocation, useNavigationType } from 'react-router-dom';

const RESTORE_WINDOW_MS = 1000;

/**
 * Scroll handling for the app's scrolling panel (the window itself never
 * scrolls inside AppLayout): new pages open at the top, Back/Forward return to
 * the previous position, and query-string changes leave the position alone.
 */
export function useScrollMemory(panel: RefObject<HTMLElement | null>): void {
  const { key, pathname } = useLocation();
  const navigationType = useNavigationType();
  const positions = useRef(new Map<string, number>());
  const lastPath = useRef<string | null>(null);

  useLayoutEffect(() => {
    const element = panel.current;
    if (!element) return;
    const restored = navigationType === NavigationType.Pop ? positions.current.get(key) : undefined;
    let frame = 0;
    if (restored !== undefined) {
      // The page may still be loading its content, so retry until it is tall enough.
      const deadline = performance.now() + RESTORE_WINDOW_MS;
      const restore = () => {
        element.scrollTop = restored;
        if (Math.abs(element.scrollTop - restored) > 1 && performance.now() < deadline) frame = requestAnimationFrame(restore);
      };
      restore();
    } else if (lastPath.current !== pathname) {
      element.scrollTop = 0;
    }
    lastPath.current = pathname;

    const remember = () => { positions.current.set(key, element.scrollTop); };
    const stopRestoring = () => cancelAnimationFrame(frame);
    element.addEventListener('scroll', remember, { passive: true });
    element.addEventListener('wheel', stopRestoring, { passive: true });
    element.addEventListener('touchstart', stopRestoring, { passive: true });
    return () => {
      stopRestoring();
      element.removeEventListener('scroll', remember);
      element.removeEventListener('wheel', stopRestoring);
      element.removeEventListener('touchstart', stopRestoring);
    };
  }, [key, pathname, navigationType, panel]);
}
