import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { canGuestOpen, guestLevelIds, rememberReturnPath, safeReturnPath, signUpPath, takeReturnPath } from '../guest';

describe('what guests can open', () => {
  it('opens the app pages and the first five levels only', () => {
    expect(guestLevelIds).toEqual(['p0-w01-py-001', 'p0-w01-py-002', 'p0-w01-py-003', 'p0-w01-py-004', 'p0-w01-py-005']);
    for (const path of ['/dashboard', '/learn', '/learn/', '/learn/module/python-basics', '/review', '/profile', '/level/p0-w01-py-005']) expect(canGuestOpen(path)).toBe(true);
    for (const path of ['/', '/settings', '/admin', '/learning', '/level/p0-w01-py-006', '/level/p0-w01-py-0011', '/level/']) expect(canGuestOpen(path)).toBe(false);
  });
});

describe('the page to return to', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => { vi.useRealTimers(); });

  it('accepts pages of this app', () => {
    expect(safeReturnPath('/level/p1-w05-sql-001?tab=a#top')).toBe('/level/p1-w05-sql-001?tab=a#top');
  });
  it('rejects anything that could leave the site or loop', () => {
    for (const value of [null, '', 'level/x', 'https://evil.test/level/x', '//evil.test/level/x', '/\\evil.test', '/\t/evil.test', '/.//evil.test', '/level/../..//evil.test', 'javascript:alert(1)', '/sign-in', '/consent', '/']) {
      expect(safeReturnPath(value)).toBeNull();
    }
  });
  it('builds a sign-up link', () => {
    expect(signUpPath('/level/x')).toBe('/sign-in?mode=signup&next=%2Flevel%2Fx');
    expect(signUpPath('//evil.test')).toBe('/sign-in?mode=signup');
  });
  it('is remembered once, and not for ever', () => {
    rememberReturnPath('/level/x');
    expect(takeReturnPath()).toBe('/level/x');
    expect(takeReturnPath()).toBeNull();
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() });
    rememberReturnPath('/level/x');
    vi.setSystemTime(Date.now() + 8 * 24 * 60 * 60 * 1000);
    expect(takeReturnPath()).toBeNull();
    localStorage.setItem('fde-return-to', JSON.stringify({ path: 'https://evil.test', at: Date.now() }));
    expect(takeReturnPath()).toBeNull();
  });
});
