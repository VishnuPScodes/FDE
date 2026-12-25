import { useState, type ReactNode } from 'react';
import { useWorkspaceReset } from './level/stage';

interface Props {
  /** Erase everything persisted for this level so the workspace reloads its starter state. */
  clear: () => Promise<void>;
  children: ReactNode;
}

/**
 * Lets "Reset level" in the player's menu restart a workspace from its starter
 * state. The workspace is unmounted first so any save-on-unmount finishes before
 * the stored state is erased.
 */
export default function ResettableWorkspace({ clear, children }: Props) {
  const [generation, setGeneration] = useState(0);
  const [resetting, setResetting] = useState(false);
  const [failed, setFailed] = useState(false);

  useWorkspaceReset(async () => {
    setResetting(true);
    setFailed(false);
    await new Promise((resolve) => setTimeout(resolve, 50));
    try { await clear(); } catch { setFailed(true); }
    setGeneration((value) => value + 1);
    setResetting(false);
  });

  return (
    <>
      {failed && <p role="alert">Could not fully reset this level. Reload the page and try again.</p>}
      {resetting ? null : <div key={generation} style={{ display: 'contents' }}>{children}</div>}
    </>
  );
}
