import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getLearningSnapshot, localDay, setLearningOwner } from '../lib/learning-state';
import type { ReviewQuestion } from '../lib/review';
import ReviewPage from './ReviewPage';

const course = vi.hoisted(() => ({ levels: [] as unknown[], loading: false }));
const progress = vi.hoisted(() => ({ rows: [] as { level_id: string; status: string; passed_at: string | null }[], passed: new Set<string>() }));
const content = vi.hoisted(() => ({ questions: [] as unknown[] }));
vi.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ profile: null, saveLearningState: vi.fn() }) }));
vi.mock('../hooks/useCourse', () => ({ useCourse: () => course }));
vi.mock('../hooks/useProgress', () => ({ useProgress: () => progress }));
vi.mock('../lib/review', async (original) => ({ ...await original<object>(), questionsForLessons: () => Promise.resolve(content.questions) }));

const lesson = 'phases/phase-0-foundations/week-01/lessons/01.md';
const question = (n: number): ReviewQuestion => ({ id: `q${n}`, lesson, prompt: `Prompt ${n} with \`code\``, options: ['Right', 'Wrong', 'Other'], answer: 0, why: `Reason ${n}` });
const today = localDay(new Date());
const show = async () => {
  const view = render(<MemoryRouter><ReviewPage /></MemoryRouter>);
  await act(async () => { await Promise.resolve(); });
  return view;
};
const pass = (passed_at: string | null) => {
  progress.passed = new Set(['p0-w01-py-001']);
  progress.rows = [{ level_id: 'p0-w01-py-001', status: 'passed', passed_at }];
};
const option = (name: RegExp) => screen.getByRole('button', { name });
const press = (key: string, init = {}) => fireEvent.keyDown(document.body, { key, ...init });

describe('ReviewPage', () => {
  beforeEach(() => {
    localStorage.clear();
    setLearningOwner(null);
    course.levels = [{ id: 'p0-w01-py-001', lesson: '../../lessons/01.md' }];
    pass(null);
    content.questions = [question(1), question(2)];
  });

  it('explains each answer at once, then sums up and saves', async () => {
    await show();
    fireEvent.click(option(/Right/));
    expect(screen.getByRole('status')).toHaveTextContent('That’s it.Reason 1');
    expect(option(/Continue/)).toHaveFocus();
    fireEvent.click(option(/Wrong/)); // too late to change
    expect(getLearningSnapshot().days).toEqual({});
    fireEvent.click(option(/Continue/));
    fireEvent.click(option(/Wrong/));
    expect(screen.getByRole('status')).toHaveTextContent('Not that one.Reason 2');
    expect(option(/Right.*right answer/)).toBeInTheDocument();
    fireEvent.click(option(/Continue/));
    expect(screen.getByRole('heading', { name: 'Review done' })).toHaveFocus();
    expect(screen.getByText(/You got 1 of 2 right/)).toBeInTheDocument();
    expect(getLearningSnapshot().days).toEqual({ [today]: 1 });
    expect(Object.keys(getLearningSnapshot().reviews)).toEqual(['q1', 'q2']);
    expect(screen.queryByRole('button', { name: 'Review more' })).toBeNull();
  });

  it('works with number keys and Enter, and ignores a held Enter or shortcuts', async () => {
    await show();
    press('4');
    press('1', { metaKey: true });
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
    press('3');
    press('Enter', { repeat: true });
    expect(screen.getByText('1 of 2')).toBeInTheDocument();
    press('Enter');
    expect(screen.getByText('2 of 2')).toBeInTheDocument();
  });

  it('keeps answered questions when the learner leaves early', async () => {
    const { unmount } = await show();
    press('1');
    unmount();
    expect(Object.keys(getLearningSnapshot().reviews)).toEqual(['q1']);
  });

  it('keeps answered questions when the tab is closed', async () => {
    await show();
    press('1');
    act(() => { window.dispatchEvent(new Event('pagehide')); });
    expect(Object.keys(getLearningSnapshot().reviews)).toEqual(['q1']);
  });

  it('never saves one account’s answers for the next person', async () => {
    setLearningOwner('ana');
    const { unmount } = await show();
    press('1');
    act(() => setLearningOwner(null)); // signed out in another tab
    expect(screen.getByText('1 of 2')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
    unmount();
    expect(getLearningSnapshot().reviews).toEqual({});
  });

  it('gives a guest’s answers to the account they sign in to', async () => {
    await show();
    press('1');
    act(() => setLearningOwner('ana'));
    expect(Object.keys(getLearningSnapshot().reviews)).toEqual(['q1']);
  });

  it('says the first review comes tomorrow on the day of the first level', async () => {
    pass(new Date().toISOString());
    await show();
    expect(screen.getByRole('heading', { name: 'Your first review is ready tomorrow' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to Today' })).toHaveAttribute('href', '/dashboard');
  });

  it('has a way on when nothing is due, content is missing or nothing is passed', async () => {
    content.questions = [];
    const { unmount } = await show();
    expect(screen.getByRole('heading', { name: 'Nothing to review right now' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to Today' })).toHaveAttribute('href', '/dashboard');
    unmount();
    progress.passed = new Set();
    progress.rows = [];
    await show();
    expect(screen.getByRole('link', { name: 'See the levels' })).toHaveAttribute('href', '/learn');
  });
});
