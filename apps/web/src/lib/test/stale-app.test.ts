import { expect, it, vi } from 'vitest';
import { reloadWhenStale } from '../stale-app';

it('reloads once when a file from an old release is missing, and never loops', () => {
  const reload = vi.fn();
  reloadWhenStale(reload);
  const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  window.dispatchEvent(new Event('vite:preloadError'));
  expect(reload).not.toHaveBeenCalled();
  online.mockReturnValue(true);
  window.dispatchEvent(new Event('vite:preloadError'));
  window.dispatchEvent(new Event('vite:preloadError'));
  expect(reload).toHaveBeenCalledTimes(1);
});
