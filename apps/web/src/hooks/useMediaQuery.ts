import { useCallback, useSyncExternalStore } from 'react';

/** Whether a CSS media query matches; false where the browser cannot say. */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback((callback: () => void) => {
    const list = typeof window.matchMedia === 'function' ? window.matchMedia(query) : null;
    list?.addEventListener('change', callback);
    return () => list?.removeEventListener('change', callback);
  }, [query]);
  return useSyncExternalStore(subscribe, () => typeof window.matchMedia === 'function' && window.matchMedia(query).matches);
}
