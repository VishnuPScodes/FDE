import { act, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../contexts/ThemeContext';
import AppLayout from './AppLayout';

const auth = vi.hoisted(() => ({ isGuest: true, profile: null, session: null, signOut: vi.fn() }));
const progress = vi.hoisted(() => ({ getProgress: vi.fn(), flushProgress: vi.fn() }));
vi.mock('../contexts/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../lib/progress', async (original) => ({ ...await original<object>(), ...progress }));

const show = () => render(<MemoryRouter initialEntries={['/dashboard']}><ThemeProvider><AppLayout /></ThemeProvider></MemoryRouter>);
const goes = (online: boolean) => act(() => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online);
  window.dispatchEvent(new Event(online ? 'online' : 'offline'));
});

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  progress.getProgress.mockResolvedValue([]);
  progress.flushProgress.mockResolvedValue(undefined);
  Object.assign(auth, { isGuest: true, profile: null, session: null });
});

describe('AppLayout', () => {
  it('works for guests and hides what they cannot use', () => {
    show();
    expect(screen.getByRole('link', { name: 'Save progress' })).toHaveAttribute('href', '/sign-in?mode=signup&next=%2Fdashboard');
    expect(screen.getByRole('link', { name: 'Learn' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Settings' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull();
    expect(progress.getProgress).not.toHaveBeenCalled();
  });

  it('sends unsent progress on load and again when the connection returns, even if loading fails', async () => {
    Object.assign(auth, { isGuest: false, profile: { full_name: 'Ada', role: 'learner' }, session: { access_token: 't' } });
    progress.getProgress.mockRejectedValue(new Error('down'));
    show();
    await waitFor(() => expect(progress.flushProgress).toHaveBeenCalledTimes(1));
    goes(false);
    expect(screen.getByText(/will sync when you reconnect/)).toBeInTheDocument();
    goes(true);
    await waitFor(() => expect(progress.flushProgress).toHaveBeenCalledTimes(2));
  });
});
