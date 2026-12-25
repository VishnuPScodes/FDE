import { useEffect, useState } from 'react';

/** True once `active` has lasted this long, so quick work does not flash a message. */
export function useDelayed(active: boolean, ms: number): boolean {
  const [reached, setReached] = useState(false);
  useEffect(() => {
    if (!active) { setReached(false); return; }
    const timer = window.setTimeout(() => setReached(true), ms);
    return () => window.clearTimeout(timer);
  }, [active, ms]);
  return active && reached;
}
