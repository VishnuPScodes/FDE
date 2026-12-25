import { useAuth } from '../contexts/AuthContext';
import { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { safeReturnPath } from '../lib/guest';
import styles from './ConsentPage.module.css';

const CONSENT_VERSION = '1.0';

export default function ConsentPage() {
  const { acceptConsent, profile, user, loading, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeReturnPath(params.get('next')) ?? '/dashboard';
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!loading && !user) return <Navigate to={`/sign-in?next=${encodeURIComponent(next)}`} replace />;
  if (profile?.consent_version === CONSENT_VERSION && !submitting) return <Navigate to={next} replace />;
  if (!profile && !loading) {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <p role="alert">We could not load your account. Check your connection and try again.</p>
          <button className={`btn btn-primary btn-lg ${styles.acceptBtn}`} onClick={() => void refreshProfile()}>Try again</button>
        </div>
      </div>
    );
  }
  if (!profile) {
    return <div className={styles.page}><div className={styles.card} role="status">Loading your account…</div></div>;
  }

  const firstName = (profile.full_name as string | null | undefined)?.trim().split(' ')[0] ?? '';

  const handleAccept = async () => {
    setSubmitting(true);
    setError('');
    try {
      await acceptConsent(CONSENT_VERSION);
      void navigate(next, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not record your consent. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <span className={styles.logoMark}>FDE</span>
        <h1 className={styles.title}>You’re in{firstName ? `, ${firstName}` : ''}. One quick thing.</h1>
        <p className={styles.subtitle}>
          We save your progress so you can pick up on any device. We also note the device and rough location you sign in
          from, to help keep your account safe.
        </p>
        <ul className={styles.promises}>
          <li>No ads, and we never sell your data</li>
          <li>Download or delete it any time in Settings</li>
        </ul>

        <button
          className={`btn btn-primary btn-lg ${styles.acceptBtn}`}
          onClick={() => void handleAccept()}
          disabled={submitting}
          id="consent-accept"
        >
          {submitting ? 'Saving…' : 'Agree and start learning'}
        </button>
        <p className={styles.fine}>
          By continuing you agree to the <a href="/privacy" target="_blank" rel="noopener">privacy notice</a> and{' '}
          <a href="/terms" target="_blank" rel="noopener">terms of use</a>.
        </p>
        <details className={styles.details}>
          <summary>What exactly do we save?</summary>
          <p><strong>Your account:</strong> name and email, plus your photo if you use Google sign-in.</p>
          <p><strong>Your sign-ins:</strong> browser, system, device type, screen size, language, time zone, IP address and the city it points to. You can see these in Settings.</p>
          <p><strong>Your learning:</strong> levels, attempts, hints, time spent, and your last 5 code submissions per level.</p>
        </details>
        {error && <p role="alert" className={styles.error}>{error}</p>}
      </div>
    </div>
  );
}
