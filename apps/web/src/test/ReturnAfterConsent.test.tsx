import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import App from '../App';
import { rememberReturnPath } from '../lib/guest';

const fake = vi.hoisted((): { profile: Record<string, unknown> | null } => ({ profile: null }));
vi.mock('../lib/mock-auth', () => ({ MOCK_AUTH_ENABLED: false, MOCK_ACCESS_TOKEN: 'mock', createMockSession: vi.fn() }));
vi.mock('../lib/supabase', () => {
  const single = () => Promise.resolve({ data: fake.profile && { ...fake.profile }, error: null });
  const update = (values: object) => ({ eq: () => { fake.profile = { ...fake.profile, ...values }; return Promise.resolve({ error: null }); } });
  return {
    supabase: {
      from: () => ({ select: () => ({ single, eq: () => ({ single }) }), update }),
      auth: {
        getSession: () => Promise.resolve({ data: { session: { user: { id: 'new' }, access_token: 'x.y.z' } } }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
      },
    },
  };
});
vi.mock('../layouts/AppLayout', () => ({ default: () => <p>app</p> }));

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('fetch', () => Promise.resolve(new Response('{}')));
  fake.profile = { id: 'new', full_name: 'Ada', consent_version: null };
  window.history.replaceState(null, '', '/dashboard'); // where Google and the email link always open
});

it('goes on to the page that asked for an account, after consent', async () => {
  rememberReturnPath('/level/p0-w01-py-006');
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Agree and start learning' }, { timeout: 5000 }));
  await waitFor(() => expect(window.location.pathname).toBe('/level/p0-w01-py-006'));
});

it('offers another try when the account cannot be loaded', async () => {
  const saved = { ...fake.profile, consent_version: '1.0' };
  fake.profile = null;
  render(<App />);
  const retry = await screen.findByRole('button', { name: 'Try again' }, { timeout: 5000 });
  fake.profile = saved;
  fireEvent.click(retry);
  await waitFor(() => expect(window.location.pathname).toBe('/dashboard'));
});
