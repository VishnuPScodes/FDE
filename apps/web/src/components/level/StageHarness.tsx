import type { ReactNode } from 'react';
import CheckResultsPanel from '../CheckResultsPanel';
import { StageProvider, useStage } from './stage';

/** Test stand-in for the player: a workspace's main button, results and reset, without the rest of the screen. */
function Controls() {
  const { state, actions, resetWorkspace } = useStage();
  return (
    <>
      <button type="button" disabled={!state || state.disabled} aria-busy={state?.busy ?? false} onClick={() => void actions.current?.run()}>{state?.label ?? 'Loading'}</button>
      {resetWorkspace && <button type="button" onClick={resetWorkspace}>Reset level</button>}
      <CheckResultsPanel results={state?.results ?? null} status={state?.status} stats={state?.stats} />
    </>
  );
}

export default function StageHarness({ children }: { children: ReactNode }) {
  return <StageProvider>{children}<Controls /></StageProvider>;
}
