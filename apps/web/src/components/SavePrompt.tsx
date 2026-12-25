import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { AFTER_GUEST_PATH, GUEST_LEVEL_LIMIT, signUpPath } from '../lib/guest';
import styles from './SavePrompt.module.css';

const DISMISSED_KEY = 'fde-save-prompt-dismissed';
const OFFER_AFTER = 2;

function readDismissed(): boolean {
  try { return localStorage.getItem(DISMISSED_KEY) === '1'; } catch { return false; }
}

/** Offers guests an account: once, dismissibly, after two levels, then again when the free levels run out. */
export default function SavePrompt({ passedCount }: { passedCount: number }) {
  const { isGuest } = useAuth();
  const { pathname } = useLocation();
  const [dismissed, setDismissed] = useState(readDismissed);
  const firm = passedCount >= GUEST_LEVEL_LIMIT;

  if (!isGuest || passedCount < OFFER_AFTER || (dismissed && !firm)) return null;

  const dismiss = () => {
    setDismissed(true);
    try { localStorage.setItem(DISMISSED_KEY, '1'); } catch { /* storage blocked */ }
  };
  const signUp = signUpPath(firm ? AFTER_GUEST_PATH : pathname);

  return (
    <section className={styles.prompt} aria-labelledby="save-prompt-title">
      <div>
        <h2 id="save-prompt-title" className={styles.title}>{firm ? 'Create a free account to keep going' : 'Save your progress?'}</h2>
        <p className={styles.text}>
          {firm
            ? `You have finished the ${GUEST_LEVEL_LIMIT} levels you can play without an account. Your progress comes with you, and the rest of the course is free too.`
            : `You have passed ${passedCount} levels. They are only in this browser for now. A free account keeps them safe and lets you carry on from any device.`}
        </p>
      </div>
      <div className={styles.actions}>
        <Link to={signUp} className="btn btn-primary">Create free account</Link>
        {firm
          ? <Link to={signUp.replace('mode=signup', 'mode=signin')} className={styles.quiet}>I have an account</Link>
          : <button type="button" className={styles.quiet} onClick={dismiss}>Not now</button>}
      </div>
    </section>
  );
}
