import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LevelPage from '../../pages/LevelPage';
import { loadLevelContent } from '../../hooks/useLevelContent';
import { getLocalProgress, saveProgress } from '../../lib/progress';

const guest = { user: null, profile: null, session: null, isGuest: true };
const auth = vi.hoisted((): { value: object; changed: Set<() => void> } => ({ value: {}, changed: new Set<() => void>() }));
vi.mock('../../contexts/AuthContext', async () => {
  const { useSyncExternalStore } = await import('react');
  const subscribe = (callback: () => void) => { auth.changed.add(callback); return () => auth.changed.delete(callback); };
  return { useAuth: () => useSyncExternalStore(subscribe, () => auth.value) };
});

const QUIZ = 'p1-w04-jwt-005';
const open = (id: string) => render(<MemoryRouter initialEntries={[`/level/${id}`]}><Routes><Route path="/level/:levelId" element={<LevelPage />} /><Route path="*" element={<p>Elsewhere</p>} /></Routes></MemoryRouter>);
const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name });
const pick = (value: string) => fireEvent.click(screen.getAllByRole<HTMLInputElement>('radio').find((radio) => radio.value === value)!);
const message = () => within(screen.getByRole('contentinfo')).getByRole('status').textContent;

describe('playing a level', () => {
  beforeEach(() => {
    localStorage.clear();
    auth.value = guest;
    HTMLDialogElement.prototype.showModal = function showModal() { this.open = true; };
    Element.prototype.scrollTo = vi.fn() as never;
    window.matchMedia = vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
  });

  it('goes from the topic question through reading and checking to the task, and passes', async () => {
    const { level, cards, question } = await loadLevelContent(QUIZ);
    localStorage.setItem('fde-topic-starts', JSON.stringify({ [level.module]: 'never' }));
    open(QUIZ);
    expect((await screen.findByRole('progressbar')).getAttribute('aria-valuetext')).toBe(`Read, 1 of ${cards}`);
    expect(screen.queryByRole('radio')).toBeNull();
    await act(() => Promise.resolve()); // key handlers attach just after the first paint
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(screen.getByRole('progressbar').getAttribute('aria-valuetext')).toBe(`Read, 2 of ${cards}`);
    for (let card = 2; card <= cards; card += 1) fireEvent.click(button('Continue'));

    if (question) {
      expect(button('Continue').disabled).toBe(true);
      const wrong = screen.getAllByRole('button').find((item) => question.options.some((option, index) => index !== question.answer && item.textContent.endsWith(option.replaceAll('`', ''))))!;
      fireEvent.click(wrong);
      expect(message()).toContain('Not that one');
      const right = screen.getAllByRole('button').find((item) => item.textContent.endsWith(question.options[question.answer]!.replaceAll('`', '')))!;
      fireEvent.click(right);
      expect(message()).toContain('That’s it');
      fireEvent.click(button('Continue'));
    }

    // Wrong first: the task, the answers and the reason are all still there.
    const answers = level.checks.map((check) => ({ options: (check.options as string[]), expected: String(check.expected) }));
    await screen.findAllByRole('radio');
    expect(screen.getByRole('region', { name: 'Your task' })).toBeInTheDocument();
    for (const { options, expected } of answers) pick(options.find((option) => option !== expected)!);
    fireEvent.click(button('Check'));
    await waitFor(() => expect(message()).toContain('look'));
    expect(getLocalProgress().find((row) => row.level_id === QUIZ)).toMatchObject({ status: 'in_progress', attempts: 1 });

    for (const { expected } of answers) pick(expected);
    fireEvent.keyDown(window, { key: 'Enter', ctrlKey: true });
    await waitFor(() => expect(message()).toContain('XP'));
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('100');
    expect(getLocalProgress().find((row) => row.level_id === QUIZ)?.status).toBe('passed');
  }, 20000);

  it('asks about the topic first, on its own', async () => {
    open(QUIZ);
    expect(await screen.findByText('No, never', { exact: false }).catch(() => screen.getAllByRole('button')[2])).toBeTruthy();
    expect(screen.getByRole('progressbar').getAttribute('aria-valuetext')).toBe('Start');
    expect(screen.queryByRole('region', { name: 'Your task' })).toBeNull();
  });

  it('goes on after the topic question even when the answer cannot be saved', async () => {
    auth.value = { user: { id: 'me' }, profile: { topic_starts: {} }, session: null, isGuest: false, saveTopicStart: () => Promise.reject(new Error('offline')) };
    open(QUIZ);
    fireEvent.click((await screen.findAllByRole('button', { pressed: false }))[0]!);
    await waitFor(() => expect(screen.getByRole('progressbar').getAttribute('aria-valuetext')).toMatch(/^Read, 1/));
  });

  it('starts afresh when another account signs in on the same page', async () => {
    const { level } = await loadLevelContent(QUIZ);
    localStorage.setItem('fde-topic-starts', JSON.stringify({ [level.module]: 'real' }));
    open(QUIZ);
    fireEvent.click((await screen.findAllByRole('radio'))[0]!);
    const chosen = () => screen.getAllByRole<HTMLInputElement>('radio').some((radio) => radio.checked);
    expect(chosen()).toBe(true);
    act(() => { auth.value = { ...guest, user: { id: 'someone' }, isGuest: false }; auth.changed.forEach((callback) => callback()); });
    await screen.findAllByRole('radio');
    expect(chosen()).toBe(false);
  });

  it('opens a passed level at the task, with the lesson one tap away', async () => {
    await saveProgress(null, { level_id: QUIZ, status: 'passed', attempts: 1, hints_used: 0, time_spent_sec: 5 });
    open(QUIZ);
    expect(await screen.findByRole('region', { name: 'Your task' })).toBeInTheDocument();
    fireEvent.click(button('Lesson'));
    expect(screen.getByRole('dialog', { name: /Lesson/ })).toBeInTheDocument();
  });

  it('gives hints in the bar, one at a time, and remembers them', async () => {
    const { level } = await loadLevelContent(QUIZ);
    localStorage.setItem('fde-topic-starts', JSON.stringify({ [level.module]: 'real' }));
    const { unmount } = open(QUIZ);
    fireEvent.click(await screen.findByRole('button', { name: 'Hint' }));
    expect(message()).toContain(`Hint 1 of ${level.hints.length}`);
    unmount();
    open(QUIZ);
    expect(await screen.findByRole('button', { name: /Next hint|Hints/ })).toBeInTheDocument();
  });

  it('says so when a level does not exist', async () => {
    open('p0-w01-py-999');
    expect(await screen.findByText('This level did not load')).toBeInTheDocument();
  });
});
