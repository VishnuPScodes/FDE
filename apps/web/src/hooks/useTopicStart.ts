import { useCallback, useSyncExternalStore } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { parseTopicStarts } from '../lib/topic-start';
import type { TopicStart } from '../lib/topic-start';

const KEY = 'fde-topic-starts';
const EVENT = 'fde-topic-starts-changed';

function readRaw(): string {
  try { return localStorage.getItem(KEY) ?? ''; } catch { return ''; }
}

function parseRaw(raw: string): Record<string, TopicStart> {
  try { return parseTopicStarts(JSON.parse(raw || '{}')); } catch { return {}; }
}

function subscribe(callback: () => void): () => void {
  window.addEventListener(EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

/**
 * The learner's starting point for a topic, stored on their profile. The
 * browser copy is only written when the profile has no topic_starts field (mock
 * sign-in, or the migration is not applied yet), and saved answers win over it.
 */
export function useTopicStart(moduleId: string): [TopicStart | undefined, (value: TopicStart) => Promise<void>] {
  const { profile, saveTopicStart } = useAuth();
  const localRaw = useSyncExternalStore(subscribe, readRaw);
  const stored = profile?.topic_starts;
  const starts = { ...parseRaw(localRaw), ...parseTopicStarts(stored) };

  const choose = useCallback((value: TopicStart) => {
    if (stored !== undefined) return saveTopicStart(moduleId, value);
    try { localStorage.setItem(KEY, JSON.stringify({ ...parseRaw(readRaw()), [moduleId]: value })); } catch { /* storage blocked */ }
    window.dispatchEvent(new Event(EVENT));
    return Promise.resolve();
  }, [moduleId, saveTopicStart, stored]);

  return [starts[moduleId], choose];
}
