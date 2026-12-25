import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useLevelSubmission } from '../../hooks/useLevelSubmission';
import type { LevelMeta } from '../../lib/content-loader';
import BuildStep from './BuildStep';
import CheckStep from './CheckStep';
import { StageProvider, useWorkspaceStage } from './stage';

vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null, session: null, isGuest: false }) }));
const save = vi.hoisted((): { finish: () => void } => ({ finish: () => undefined }));
vi.mock('../../lib/progress', async (original) => ({ ...(await original<object>()), saveProgress: () => new Promise<void>((resolve) => { save.finish = resolve; }) }));
/** A workspace that grades at once and, like the real ones, drops its results when the learner types. */
vi.mock('./workspaces', () => ({
  workspaceKind: () => 'ai',
  default: function Fake({ level, onPassed }: { level: LevelMeta; onPassed: () => void }) {
    const { submit, results, status, clearResults } = useLevelSubmission({ levelId: level.id, hintsUsed: 0, onPassed });
    useWorkspaceStage({ run: () => submit([{ kind: 'x', label: 'Bucket exists', passed: false, actual: '', expected: '' }]), results, status });
    return <textarea aria-label="Work" onChange={clearResults} onKeyDown={(event) => { if (event.key === 'Tab') event.preventDefault(); }} />;
  },
}));

const level = { id: 'p3-w10-llm-001', title: 'Level', task: 'Do it', environment: 'ai', hints: ['First hint', 'Second hint', 'Third hint'], checks: [{ kind: 'x' }] } as unknown as LevelMeta;
const show = (hintsUsed = 0) => render(<StageProvider><BuildStep level={level} passed={false} firstPass={false} passedCount={0} onPassed={vi.fn()} hintsUsed={hintsUsed} onHint={vi.fn()} suggestLesson={false} onLesson={vi.fn()} onContinue={vi.fn()} /></StageProvider>);
const bar = () => within(screen.getByRole('contentinfo')).getByRole('status').textContent;

beforeEach(() => { window.matchMedia = vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }); });

describe('BuildStep', () => {
  it('keeps the reason on screen when the attempt is saved after the learner started typing', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(bar()).toContain('Bucket exists');
    fireEvent.change(screen.getByLabelText('Work'), { target: { value: 'a' } });
    await act(async () => { save.finish(); await Promise.resolve(); });
    expect(bar()).toContain('Bucket exists');
  });

  it('checks again with the keyboard while the last attempt is still being saved', () => {
    show();
    fireEvent.keyDown(window, { key: 'Enter', ctrlKey: true });
    const first = screen.getByRole('contentinfo').querySelector('[role=status] > div');
    fireEvent.keyDown(window, { key: 'Enter', ctrlKey: true });
    expect(screen.getByRole('contentinfo').querySelector('[role=status] > div')).not.toBe(first);
  });

  it('shows used hints again without spending the next one', () => {
    show(1);
    fireEvent.click(screen.getByRole('button', { name: 'Earlier hints' }));
    const sheet = screen.getByRole('region', { name: 'Hints' });
    expect(within(sheet).getByText('First hint')).toBeInTheDocument();
    expect(within(sheet).queryByText('Second hint')).toBeNull();
  });

  it('does not offer an answer the level cannot show', () => {
    show(3);
    expect(screen.getByRole('button', { name: 'Hints' })).toBeInTheDocument();
  });

  it('lets Tab leave an editor after Escape', () => {
    show();
    const work = screen.getByLabelText('Work');
    expect(fireEvent.keyDown(work, { key: 'Tab' })).toBe(false);
    fireEvent.keyDown(work, { key: 'Escape' });
    expect(fireEvent.keyDown(work, { key: 'Tab' })).toBe(true);
    expect(fireEvent.keyDown(work, { key: 'Tab' })).toBe(false);
  });
});

describe('CheckStep', () => {
  it('does not take digits typed in a text box for an answer', () => {
    const question = { id: 'q', lesson: 'l', prompt: 'Which?', options: ['a', 'b', 'c'], answer: 0, why: 'Because.' };
    render(<><textarea aria-label="Feedback" /><CheckStep question={question} onDone={vi.fn()} /></>);
    fireEvent.keyDown(screen.getByLabelText('Feedback'), { key: '1' });
    expect(bar()).toBe('Tap an answer.');
    fireEvent.keyDown(document.body, { key: '1' });
    expect(bar()).not.toBe('Tap an answer.');
  });
});
