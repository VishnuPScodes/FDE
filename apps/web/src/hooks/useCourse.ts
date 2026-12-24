import { useEffect, useState } from 'react';
import { loadAllLevels, loadCurriculum } from '../lib/content-loader';
import type { Curriculum, LevelMeta } from '../lib/content-loader';

/** Curriculum and level index, loaded once and cached by the content loader. */
export function useCourse(): { curriculum: Curriculum | null; levels: LevelMeta[]; loading: boolean; error: string | null } {
  const [curriculum, setCurriculum] = useState<Curriculum | null>(null);
  const [levels, setLevels] = useState<LevelMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([loadCurriculum(), loadAllLevels()])
      .then(([loadedCurriculum, loadedLevels]) => {
        if (!active) return;
        setCurriculum(loadedCurriculum);
        setLevels(loadedLevels);
      })
      .catch((err: unknown) => { if (active) setError(err instanceof Error ? err.message : String(err)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return { curriculum, levels, loading, error };
}
