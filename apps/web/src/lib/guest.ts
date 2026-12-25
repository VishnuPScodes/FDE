/** Levels anyone can play before making an account. */
export const GUEST_LEVEL_LIMIT = 5;
export const guestLevelIds: string[] = Array.from({ length: GUEST_LEVEL_LIMIT }, (_, index) => `p0-w01-py-00${index + 1}`);
/** Where to carry on once a guest who finished those levels has an account. */
export const AFTER_GUEST_PATH = `/level/p0-w01-py-00${GUEST_LEVEL_LIMIT + 1}`;

const GUEST_PAGES = new Set(['/dashboard', '/learn', '/review', '/profile', ...guestLevelIds.map((id) => `/level/${id}`)]);

export function canGuestOpen(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, '');
  return GUEST_PAGES.has(path) || path.startsWith('/learn/');
}

// ─── Coming back after signing in ────────────────────────────────────────────

const APP_PATH = /^\/(dashboard|learn|level|review|profile|settings|admin)(\/|$)/;

/** The path to return to, or null unless it is a page of this app. Never trust the raw value: it comes from the URL. */
export function safeReturnPath(value: string | null | undefined): string | null {
  if (!value?.startsWith('/')) return null;
  try {
    const url = new URL(value, window.location.origin);
    return url.origin === window.location.origin && APP_PATH.test(url.pathname) ? url.pathname + url.search + url.hash : null;
  } catch {
    return null;
  }
}

/** Link to the sign-up form that comes back to `returnTo` afterwards. */
export function signUpPath(returnTo?: string): string {
  const next = safeReturnPath(returnTo);
  return `/sign-in?mode=signup${next ? `&next=${encodeURIComponent(next)}` : ''}`;
}

// Google sign-in and the link in the confirmation email open the app at a fixed
// address, so the page to return to waits in this browser.
const RETURN_KEY = 'fde-return-to';
const RETURN_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function rememberReturnPath(path: string | null): void {
  try {
    if (path) localStorage.setItem(RETURN_KEY, JSON.stringify({ path, at: Date.now() }));
    else localStorage.removeItem(RETURN_KEY);
  } catch { /* storage blocked */ }
}

/** Read and forget the remembered page. */
export function takeReturnPath(): string | null {
  try {
    const saved = JSON.parse(localStorage.getItem(RETURN_KEY) ?? 'null') as { path?: string; at?: number } | null;
    localStorage.removeItem(RETURN_KEY);
    return saved && Date.now() - (saved.at ?? 0) < RETURN_MAX_AGE_MS ? safeReturnPath(saved.path) : null;
  } catch {
    return null;
  }
}
