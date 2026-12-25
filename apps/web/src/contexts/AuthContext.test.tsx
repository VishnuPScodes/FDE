import { act, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProtectedRoute from '../components/ProtectedRoute';
import { useProgress } from '../hooks/useProgress';
import { getLearningSnapshot, saveLearningLocally, withCheckpoint, EMPTY_LEARNING_STATE } from '../lib/learning-state';
import { saveProgress, setProgressOwner } from '../lib/progress';
import { AuthProvider, useAuth } from './AuthContext';

type Listener = (event: string, session: unknown) => unknown;
interface Fake {
  listener: Listener | null;
  session: { user: { id: string }; access_token: string } | null;
  profiles: Record<string, Record<string, unknown>>;
  updates: { id: string; values: Record<string, unknown> }[];
  signOutError: Error | null;
}
const fake = vi.hoisted((): Fake => ({ listener: null, session: null, profiles: {}, updates: [], signOutError: null }));

vi.mock('../lib/supabase', () => {
  const single = () => Promise.resolve({ data: fake.session ? { ...fake.profiles[fake.session.user.id] } : null, error: null });
  const select = () => ({ single, eq: () => ({ single }) });
  const update = (values: Record<string, unknown>) => ({
    eq: (_col: string, id: string) => {
      fake.updates.push({ id, values });
      Object.assign(fake.profiles[id] ?? {}, values);
      return Promise.resolve({ error: null });
    },
  });
  return {
    supabase: {
      from: () => ({ select, update }),
      auth: {
        getSession: () => Promise.resolve({ data: { session: fake.session } }),
        onAuthStateChange: (listener: Listener) => { fake.listener = listener; return { data: { subscription: { unsubscribe: () => undefined } } }; },
        signOut: () => Promise.resolve({ error: fake.signOutError }),
      },
    },
  };
});

vi.mock('../lib/mock-auth', () => ({ MOCK_AUTH_ENABLED: false, MOCK_ACCESS_TOKEN: 'mock', createMockSession: vi.fn() }));

const seen: string[] = [];
let auth: ReturnType<typeof useAuth>;

function Probe() {
  auth = useAuth();
  const { rows } = useProgress();
  const { pathname, search } = useLocation();
  // Everything this user's screen ever showed.
  seen.push(`${auth.user?.id ?? 'guest'}:${auth.profile?.id ?? '-'}:${rows.map((row) => row.level_id).join()}`);
  return <p data-testid="where">{pathname + search}</p>;
}

const session = (id: string) => ({ user: { id }, access_token: `x.${btoa(JSON.stringify({ sub: id }))}.y` });
const change = async (id: string | null) => {
  fake.session = id ? session(id) : null;
  await act(async () => { await fake.listener!(id ? 'SIGNED_IN' : 'SIGNED_OUT', fake.session); });
};
const row = (level_id: string) => ({ level_id, status: 'passed' as const, attempts: 1, hints_used: 0, time_spent_sec: 1 });

async function open(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Probe />
        <Routes>
          <Route path="/sign-in" element={<p>sign in</p>} />
          <Route path="/consent" element={<p>consent</p>} />
          <Route path="*" element={<ProtectedRoute><p>page</p></ProtectedRoute>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
  await waitFor(() => expect(auth.loading).toBe(false));
}

beforeEach(() => {
  vi.stubGlobal('fetch', () => Promise.resolve(new Response('{}')));
  localStorage.clear();
  setProgressOwner(null);
  seen.length = 0;
  fake.session = null;
  fake.signOutError = null;
  fake.updates.length = 0;
  fake.profiles = {
    ana: { id: 'ana', consent_version: '1.0', learning_state: {} },
    ben: { id: 'ben', consent_version: '1.0', learning_state: {} },
    new: { id: 'new', consent_version: null },
  };
});

describe('changing account in one browser', () => {
  it('never renders the second account with the first one’s progress or profile', async () => {
    await open('/dashboard');
    await change('ana');
    await act(() => saveProgress(null, row('ana-level')));
    act(() => { saveLearningLocally(withCheckpoint(EMPTY_LEARNING_STATE, 'x', 'One', 5)); });
    localStorage.setItem('fde-last-level', 'ana-level');
    await change('ben'); // straight from one account to the other
    expect(auth.profile?.id).toBe('ben');
    expect(getLearningSnapshot().checkpoints).toEqual({});
    expect(localStorage.getItem('fde-last-level')).toBeNull();
    await change(null);
    expect(auth.isGuest).toBe(true);
    const others = seen.filter((entry) => !entry.startsWith('ana:'));
    expect(others.some((entry) => entry.includes('ana-level') || entry.includes(':ana:'))).toBe(false);
  });

  it('moves guest progress and learning state into the account that signs in', async () => {
    await open('/dashboard');
    await act(() => saveProgress(null, row('guest-level')));
    act(() => { saveLearningLocally(withCheckpoint(EMPTY_LEARNING_STATE, 'x', 'One', 5)); });
    await change('ana');
    expect(seen.at(-1)).toBe('ana:ana:guest-level');
    expect(getLearningSnapshot().checkpoints).toEqual({ x: ['One'] });
    await change(null);
    expect(seen.at(-1)).toBe('guest:-:');
    expect(getLearningSnapshot().checkpoints).toEqual({});
  });

  it('stays signed in, and says so, when signing out fails', async () => {
    fake.session = session('ana');
    await open('/dashboard');
    fake.signOutError = new Error('offline');
    await expect(auth.signOut()).rejects.toThrow('Could not sign you out');
    expect(auth.user?.id).toBe('ana');
  });
});

describe('looking at the tab again', () => {
  it('does not count as another sign-in', async () => {
    const calls: string[] = [];
    vi.stubGlobal('fetch', (url: string) => { calls.push(url); return Promise.resolve(new Response('{}')); });
    await open('/dashboard');
    await change('ana');
    await change('ana'); // Supabase sends SIGNED_IN each time the tab is shown
    await change('ana');
    expect(fake.updates.filter(({ values }) => 'last_login_at' in values)).toHaveLength(1);
    expect(calls.filter((url) => url.endsWith('/session/login-event')).length).toBeLessThanOrEqual(1);
    await change('ben');
    expect(fake.updates.filter(({ values }) => 'last_login_at' in values)).toHaveLength(2);
  });
});

describe('learning state on the profile', () => {
  it('sends changes made together as one save, so none overwrites another', async () => {
    fake.session = session('ana');
    await open('/dashboard');
    const one = withCheckpoint(EMPTY_LEARNING_STATE, 'x', 'One', 5);
    await act(async () => { await Promise.all([auth.saveLearningState(one), auth.saveLearningState(withCheckpoint(one, 'x', 'Two', 5))]); });
    expect(fake.updates).toHaveLength(1);
    expect(fake.profiles.ana!.learning_state).toMatchObject({ checkpoints: { x: ['One', 'Two'] } });
  });
  it('merges with what another device saved', async () => {
    fake.session = session('ana');
    await open('/dashboard');
    fake.profiles.ana!.learning_state = withCheckpoint(EMPTY_LEARNING_STATE, 'other', 'Two', 5);
    await act(() => auth.saveLearningState(withCheckpoint(EMPTY_LEARNING_STATE, 'x', 'One', 5)));
    expect(fake.updates.at(-1)).toMatchObject({ id: 'ana', values: { learning_state: { checkpoints: { x: ['One'], other: ['Two'] } } } });
  });
  it('is left in the browser while the database has no such column', async () => {
    delete fake.profiles.ana!.learning_state;
    fake.session = session('ana');
    await open('/dashboard');
    await auth.saveLearningState(EMPTY_LEARNING_STATE);
    expect(fake.updates).toEqual([]);
  });
});

describe('ProtectedRoute', () => {
  it('lets guests into the first levels without consent', async () => {
    await open('/level/p0-w01-py-001');
    expect(screen.getByText('page')).toBeInTheDocument();
  });
  it('sends guests elsewhere to sign up, remembering the page', async () => {
    await open('/level/p1-w05-sql-001');
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/sign-in?mode=signup&next=%2Flevel%2Fp1-w05-sql-001'));
  });
  it('still asks new accounts for consent, remembering the page', async () => {
    fake.session = session('new');
    await open('/level/p1-w05-sql-001');
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/consent?next=%2Flevel%2Fp1-w05-sql-001'));
  });
});
