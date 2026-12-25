import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { adoptGuestFiles, loadWorkspaceFiles, saveWorkspaceFiles } from '../virtual-files';

describe('adoptGuestFiles', () => {
  it('moves a guest’s files into their account without replacing any', async () => {
    await saveWorkspaceFiles('guest:p0-w01-py-001', { 'main.py': 'print("guest")' });
    await saveWorkspaceFiles('guest:p0-w01-py-002', { 'main.py': 'print("guest")' });
    await saveWorkspaceFiles('me:p0-w01-py-002', { 'main.py': 'print("mine")' });
    await adoptGuestFiles('me');
    expect(await loadWorkspaceFiles('me:p0-w01-py-001', {})).toEqual({ 'main.py': 'print("guest")' });
    expect(await loadWorkspaceFiles('me:p0-w01-py-002', {})).toEqual({ 'main.py': 'print("mine")' });
    // The next person to sign in on this browser gets nothing.
    expect(await loadWorkspaceFiles('guest:p0-w01-py-001', {})).toEqual({});
  });
  it('also moves files kept in localStorage', async () => {
    localStorage.setItem('fde-files:guest:a', '{"main.py":"guest"}');
    await adoptGuestFiles('me');
    expect(localStorage.getItem('fde-files:me:a')).toBe('{"main.py":"guest"}');
    expect(localStorage.getItem('fde-files:guest:a')).toBeNull();
  });
});
