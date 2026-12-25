import { render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getProgressSnapshot, saveProgress, setProgressOwner } from '../lib/progress';
import { loadAllLevels } from '../lib/content-loader';
import { isCoreLevel } from '../lib/engagement';
import { PHASE_INFO } from '../prerender/phase-info';
import DashboardPage from './DashboardPage';
import LandingPage from './LandingPage';
import LearnPage from './LearnPage';
import ModulePage from './ModulePage';
import ProfilePage from './ProfilePage';

const review = vi.hoisted(() => ({ count: 0, ready: true }));
const phone = vi.hoisted(() => ({ value: false }));
vi.mock('../hooks/useDueReview', () => ({ useDueReview: () => review }));
vi.mock('../hooks/useMediaQuery', () => ({ useMediaQuery: () => phone.value }));
// A guest: no user, no profile.
vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ user: null, session: null, profile: null, isGuest: true, loading: false, saveDailyGoal: () => Promise.resolve(), saveTopicStart: () => Promise.resolve(), saveLearningState: () => Promise.resolve() }),
}));
vi.mock('../lib/missions', async (original) => ({
  ...(await original<object>()),
  loadMissions: () => Promise.resolve([
    { id: 'm1', module: 'python-basics', title: 'Say hello', customer: 'Meera', problem: 'Print names.', reply: 'It works, thank you.', levels: ['p0-w01-py-001', 'p0-w01-py-002'] },
    { id: 'm2', module: 'python-basics', title: 'Customer call: totals', customer: 'Meera', problem: 'Add it up.', reply: 'Done.', levels: ['p0-w01-py-003', 'p0-w01-py-004'], finale: true },
  ]),
}));

const pass = (id: string) => saveProgress(null, { level_id: id, status: 'passed', attempts: 1, hints_used: 0, time_spent_sec: 60 });
const show = (path: string) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/dashboard" element={<DashboardPage />} />
      <Route path="/learn" element={<LearnPage />} />
      <Route path="/learn/module/:moduleId" element={<ModulePage />} />
      <Route path="/profile" element={<ProfilePage />} />
    </Routes>
  </MemoryRouter>,
);

beforeEach(() => {
  localStorage.clear();
  setProgressOwner(null);
  getProgressSnapshot();
  review.count = 0;
  phone.value = false;
});

describe('Today for a guest', () => {
  it('starts at level 1 and does not mention everything still to do', async () => {
    show('/dashboard');
    expect((await screen.findByRole('link', { name: 'Start' })).getAttribute('href')).toBe('/level/p0-w01-py-001');
    expect(screen.queryByText(/to go/)).toBeNull();
    expect(screen.queryByRole('link', { name: /Start review/ })).toBeNull();
  });

  it('shows the mission, its progress and the goal in minutes', async () => {
    await pass('p0-w01-py-001');
    show('/dashboard');
    expect((await screen.findByRole('link', { name: 'Continue' })).getAttribute('href')).toBe('/level/p0-w01-py-002');
    const mission = await screen.findByRole('link', { name: /Say hello/ });
    expect(mission.getAttribute('href')).toBe('/learn/module/python-basics#m1');
    expect(mission.textContent).toContain('1 of 2');
    expect(screen.getByText(/of 10 min/)).toBeDefined();
    expect(screen.getByRole('button', { name: '30 minutes a day' })).toBeDefined();
  });

  it('puts a waiting review first on a phone only', async () => {
    review.count = 3;
    await pass('p0-w01-py-001');
    const order = () => screen.getAllByRole('link').map((link) => link.textContent).filter((text) => /Start review|Continue/.test(text));
    const { unmount } = show('/dashboard');
    await screen.findByRole('link', { name: 'Continue' });
    expect(order()).toEqual(['Continue', 'Start review']);
    unmount();
    phone.value = true;
    show('/dashboard');
    await screen.findByRole('link', { name: 'Continue' });
    expect(order()).toEqual(['Start review', 'Continue']);
  });
});

describe('missions on the path', () => {
  it('groups a topic, with a review stop between missions and every level reachable', async () => {
    await pass('p0-w01-py-001');
    await pass('p0-w01-py-002');
    show('/learn/module/python-basics');
    const first = await screen.findByRole('region', { name: 'Say hello' });
    expect(within(first).getAllByRole('link')).toHaveLength(2);
    expect(first.textContent).toContain('It works, thank you.');
    expect(screen.getByRole('region', { name: 'Customer call: totals' }).textContent).toContain('Finale');
    expect(screen.getAllByRole('link', { name: /Review stop/ })[0]!.getAttribute('href')).toBe('/review');
    // Levels no mission covers are still listed.
    const levels = new Set(screen.getAllByRole('link').map((link) => link.getAttribute('href')).filter((href) => href?.startsWith('/level/')));
    expect(levels.size).toBeGreaterThanOrEqual(15);
  });

  it('lists missions inside the topic on Learn', async () => {
    show('/learn');
    expect((await screen.findByRole('link', { name: /Customer call: totals/ })).getAttribute('href')).toBe('/learn/module/python-basics#m2');
  });
});

describe('Profile for a guest', () => {
  it('shows a phase once every core level in it is passed', async () => {
    const own = (await loadAllLevels()).filter((level) => level.phase === 0 && isCoreLevel(level));
    for (const level of own.slice(1)) await pass(level.id);
    const { unmount } = show('/profile');
    await screen.findByRole('heading', { name: 'Projects' });
    expect(screen.queryByRole('heading', { name: 'What you can do now' })).toBeNull();
    unmount();
    await pass(own[0]!.id);
    show('/profile');
    await screen.findByRole('heading', { name: 'What you can do now' });
    expect(screen.getByText(PHASE_INFO[0]!.promise)).toBeInTheDocument();
  });

  it('counts missions and days without an account', async () => {
    await pass('p0-w01-py-001');
    await pass('p0-w01-py-002');
    show('/profile');
    await screen.findByRole('heading', { name: 'Your progress' });
    await waitFor(() => expect(screen.getByText('Missions finished', { selector: 'dt' }).nextSibling?.textContent).toBe('1'));
    expect(screen.getByText('Days of learning').nextSibling?.textContent).toBe('1');
    expect(screen.getByRole('link', { name: /Python Basics/ })).toBeDefined();
    expect(screen.queryByText(/device/i)).toBeNull();
  });
});

describe('Home', () => {
  it('sends every start link to level 1 and keeps Sign in separate', () => {
    render(<LandingPage />);
    for (const link of screen.getAllByRole('link', { name: /^Start/ })) expect(link.getAttribute('href')).toBe('/level/p0-w01-py-001');
    expect(screen.getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe('/sign-in');
  });
});
