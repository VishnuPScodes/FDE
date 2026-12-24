import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useTopicStart } from './useTopicStart';

const auth = vi.hoisted((): { profile: { topic_starts?: Record<string, string> }; saveTopicStart: ReturnType<typeof vi.fn> } => ({ profile: {}, saveTopicStart: vi.fn(() => Promise.resolve()) }));
vi.mock('../contexts/AuthContext', () => ({ useAuth: () => auth }));

describe('useTopicStart', () => {
  beforeEach(() => { localStorage.clear(); auth.saveTopicStart.mockClear(); });

  it('keeps answers in the browser until the profile can store them, then lets saved ones win', async () => {
    auth.profile = {};
    const { result, rerender } = renderHook(() => useTopicStart('docker-basics'));
    await act(() => result.current[1]('some'));
    expect(auth.saveTopicStart).not.toHaveBeenCalled();
    auth.profile = { topic_starts: {} };
    rerender();
    expect(result.current[0]).toBe('some');
    auth.profile = { topic_starts: { 'docker-basics': 'real' } };
    rerender();
    expect(result.current[0]).toBe('real');
    await act(() => result.current[1]('never'));
    expect(auth.saveTopicStart).toHaveBeenCalledWith('docker-basics', 'never');
  });
});
