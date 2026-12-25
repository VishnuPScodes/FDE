const KEY = 'fde-stale-reload';
const WAIT_MS = 60_000;

/**
 * After a release, a tab still running the old version can ask for a file that no longer exists.
 * Reload once to get the new version. Never more than once a minute, so being offline cannot loop.
 */
export function reloadWhenStale(reload: () => void = () => window.location.reload()): void {
  window.addEventListener('vite:preloadError', (event) => {
    if (!navigator.onLine) return;
    try {
      if (Date.now() - Number(sessionStorage.getItem(KEY) ?? 0) < WAIT_MS) return;
      sessionStorage.setItem(KEY, String(Date.now()));
    } catch { return; /* cannot remember the attempt, so do not risk a loop */ }
    event.preventDefault();
    reload();
  });
}
