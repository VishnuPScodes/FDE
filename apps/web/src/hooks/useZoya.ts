import { useSyncExternalStore } from 'react';

const KEY = 'fde-zoya';
const EVENT = 'fde-zoya-changed';

function read(): boolean {
  try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; }
}

function subscribe(callback: () => void): () => void {
  window.addEventListener(EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

function save(on: boolean): void {
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* storage blocked */ }
  window.dispatchEvent(new Event(EVENT));
}

/** Whether Zoya is shown (a display choice kept in this browser, like the theme). */
export function useZoya(): [boolean, (on: boolean) => void] {
  return [useSyncExternalStore(subscribe, read), save];
}
