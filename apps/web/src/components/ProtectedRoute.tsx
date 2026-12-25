import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { canGuestOpen, signUpPath } from '../lib/guest';
import type { ReactNode } from 'react';

/**
 * Wraps the app's own pages.
 * Guests may open the pages in canGuestOpen; anything else asks them to sign up, then comes back.
 * Signed-in users go to /consent until they have accepted it.
 */
export default function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading, needsConsent } = useAuth();
  const { pathname, search, hash } = useLocation();
  const here = pathname + search + hash;

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div
          style={{
            width: 32,
            height: 32,
            border: '3px solid var(--border-default)',
            borderTopColor: 'var(--color-brand-500)',
            borderRadius: '50%',
            animation: 'spin 0.8s linear infinite',
          }}
          aria-label="Loading"
        />
      </div>
    );
  }

  if (!user) {
    if (canGuestOpen(pathname)) return <>{children}</>;
    return <Navigate to={signUpPath(here)} replace />;
  }

  if (needsConsent) {
    return <Navigate to={`/consent?next=${encodeURIComponent(here)}`} replace />;
  }

  return <>{children}</>;
}
