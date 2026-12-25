import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LevelMeta } from '../lib/content-loader';
import { saveProgress } from '../lib/progress';
import { PHASE_INFO } from '../prerender/phase-info';
import PassCelebration from './PassCelebration';

vi.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null, session: null, isGuest: true }) }));

const level = (id: string, order: number) => ({ id, title: `Title ${id}`, phase: 0, module: 'sql-foundations', order, difficulty: 1, estimated_minutes: 5 }) as LevelMeta;
const levels = [level('a', 1), level('b', 2), level('extra', 90)];
const show = (phase?: { id: number; title: string }) => render(<PassCelebration moment={{ topic: true, phase }} level={levels[1]!} levels={levels} onContinue={vi.fn()} onClose={vi.fn()} />);

describe('PassCelebration', () => {
  beforeEach(async () => {
    localStorage.clear();
    HTMLDialogElement.prototype.showModal = function showModal() { this.open = true; };
    vi.useFakeTimers({ toFake: ['Date'] });
    for (const [index, id] of ['extra', 'b', 'a'].entries()) {
      vi.setSystemTime(new Date(2026, 0, index + 1));
      await saveProgress(null, { level_id: id, status: 'passed', attempts: 1, hints_used: 0, time_spent_sec: 1 });
    }
    vi.useRealTimers();
  });

  it('shows where a finished phase began and what it was for', () => {
    show({ id: 0, title: 'Foundations' });
    expect(screen.getByRole('dialog', { name: 'Foundations finished' })).toBeInTheDocument();
    expect(screen.getByText('Title b')).toBeInTheDocument();
    expect(screen.getByText(PHASE_INFO[0]!.promise)).toBeInTheDocument();
  });

  it('says nothing about the phase when only a topic is finished', () => {
    show();
    expect(screen.queryByText(PHASE_INFO[0]!.promise)).toBeNull();
    expect(screen.getByText('Every level in it, passed.')).toBeInTheDocument();
  });
});
