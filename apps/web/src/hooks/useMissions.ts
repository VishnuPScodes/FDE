import { useEffect, useState } from 'react';
import { loadMissions } from '../lib/missions';
import type { Mission } from '../lib/missions';

/** Every published mission; empty until loaded, and for weeks that have none yet. */
export function useMissions(): Mission[] {
  const [missions, setMissions] = useState<Mission[]>([]);
  useEffect(() => {
    let active = true;
    void loadMissions().then((loaded) => { if (active) setMissions(loaded); });
    return () => { active = false; };
  }, []);
  return missions;
}
