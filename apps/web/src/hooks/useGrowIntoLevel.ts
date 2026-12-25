import { useCallback, useEffect } from 'react';
import type { MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';

/** Longest wait for the level page before the old one is let go. */
const SWAP_LIMIT_MS = 400;

/**
 * Click handler for a level's link on the path: its circle grows into the level
 * (styles in index.css). Falls back to the plain link without browser support,
 * with reduced motion, or for new-tab clicks.
 */
export function useGrowIntoLevel(): (event: MouseEvent<HTMLAnchorElement>) => void {
  const navigate = useNavigate();
  // Fetched early, so the level is there when the circle opens.
  useEffect(() => { void import('../pages/LevelPage').catch(() => undefined); }, []);

  return useCallback((event) => {
    const link = event.currentTarget;
    const node = link.querySelector<HTMLElement>('[data-level-node]');
    const plain = event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
    if (plain || !node || typeof document.startViewTransition !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    event.preventDefault();
    node.style.viewTransitionName = 'level-node';
    document.startViewTransition(() => {
      void navigate(link.pathname);
      return new Promise<void>((resolve) => {
        const started = performance.now();
        const check = () => {
          if (!node.isConnected || performance.now() - started > SWAP_LIMIT_MS) { node.style.viewTransitionName = ''; resolve(); } else setTimeout(check, 10);
        };
        check();
      });
    });
  }, [navigate]);
}
