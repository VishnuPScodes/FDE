import 'fake-indexeddb/auto';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LevelMeta } from '../lib/content-loader';
import { getGitSnapshot } from '../lib/git-runtime';
import GitWorkspace from './GitWorkspace';
import RealWorldWorkspace from './RealWorldWorkspace';
import StageHarness from './level/StageHarness';
import WritingWorkspace from './WritingWorkspace';

vi.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'me' }, session: { access_token: 'token' }, profile: null }) }));
// A connection so slow that saving never ends.
vi.mock('../lib/progress', async (original) => ({ ...(await original<object>()), saveProgress: () => new Promise(() => undefined), getProgress: () => Promise.resolve([]) }));

const base = { title: 'Level', phase: 0, week: 1, module: 'm', order: 1, difficulty: 1, estimated_minutes: 5, task: '', hints: [] };
const show = (level: object, Workspace: typeof GitWorkspace) => render(<StageHarness><Workspace level={{ ...base, ...level } as unknown as LevelMeta} hintsUsed={0} onPassed={() => undefined} /></StageHarness>);

beforeEach(() => { Element.prototype.scrollTo = vi.fn() as never; });

describe('workspaces on a slow connection', () => {
  it('shows a graded answer without waiting for it to be saved', async () => {
    show({ id: 'p4-w16-write-001', environment: 'writing', type: 'writing', starter_files: [{ path: 'answer.md', content: 'Hello' }], checks: [{ kind: 'file_contains', path: 'answer.md', expected: 'Bye' }] }, WritingWorkspace);
    const submit = await screen.findByRole<HTMLButtonElement>('button', { name: 'Submit' });
    await waitFor(() => expect(submit.disabled).toBe(false));
    fireEvent.click(submit);
    expect(await screen.findByText('0 of 1 checks passed')).toBeInTheDocument();
    await waitFor(() => expect(submit.getAttribute('aria-busy')).toBe('false'));
  });
});

describe('the Git workspace', () => {
  const run = (command: string) => { fireEvent.change(screen.getByRole('textbox', { name: /learner@fde/ }), { target: { value: command } }); fireEvent.click(screen.getByRole('button', { name: 'Run' })); };

  it('keeps unsaved typing when a command runs', async () => {
    show({ id: 'p0-w01-git-902', environment: 'git', type: 'terminal', starter_files: [{ path: 'a.md', content: 'one' }], checks: [] }, GitWorkspace);
    fireEvent.change(await screen.findByLabelText('Edit a.md'), { target: { value: 'typed' } });
    run('git status');
    await waitFor(async () => expect((await getGitSnapshot('me:p0-w01-git-902')).files[0]?.content).toBe('typed'));
    expect(screen.getByLabelText<HTMLTextAreaElement>('Edit a.md').value).toBe('typed');
  });

  it('keeps unsaved typing when another file is opened', async () => {
    show({ id: 'p0-w01-git-903', environment: 'git', type: 'terminal', starter_files: [{ path: 'a.md', content: 'one' }, { path: 'b.md', content: 'two' }], checks: [] }, GitWorkspace);
    fireEvent.change(await screen.findByLabelText('Edit a.md'), { target: { value: 'typed' } });
    fireEvent.click(screen.getByRole('button', { name: 'b.md' }));
    await waitFor(async () => expect((await getGitSnapshot('me:p0-w01-git-903')).files[0]?.content).toBe('typed'));
    fireEvent.click(screen.getByRole('button', { name: 'a.md' }));
    await waitFor(() => expect(screen.getByLabelText<HTMLTextAreaElement>('Edit a.md').value).toBe('typed'));
  });
});

describe('the real-world workspace', () => {
  it('does not count an empty form as an attempt', () => {
    const request = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}'));
    show({ id: 'p5-w21-cap-909', environment: 'realworld', type: 'realworld', checks: [{ kind: 'live_url' }] }, RealWorldWorkspace);
    const valid = vi.spyOn(HTMLFormElement.prototype, 'reportValidity');
    fireEvent.click(screen.getByRole('button', { name: 'Run checks' }));
    expect(valid).toHaveReturnedWith(false);
    expect(request).not.toHaveBeenCalled();
  });
});
