import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import type { ReactNode } from 'react';
import type { User, Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { collectDeviceInfo } from '../lib/device-info';
import { adoptGuestLearningState, localDay, mergeLearningState, parseLearningState, setLearningOwner } from '../lib/learning-state';
import type { LearningState } from '../lib/learning-state';
import { adoptGuestProgress, setProgressOwner } from '../lib/progress';
import { adoptGuestFiles } from '../lib/virtual-files';
import { MOCK_AUTH_ENABLED, createMockSession } from '../lib/mock-auth';

const API_URL = import.meta.env.VITE_API_URL ?? '';
const MOCK_CONSENT_KEY = 'fde-mock-consent';

interface UserProfile {
  id: string;
  google_email: string;
  full_name: string;
  avatar_url: string | null;
  created_at: string;
  last_login_at: string;
  consent_version: string | null;
  consent_at: string | null;
  role: string;
  /** Admin-set override: every level is open for this user. */
  unlock_all_levels?: boolean;
  /** Levels per day; null until chosen, undefined when the database has no such column yet. */
  daily_goal?: number | null;
  /** Starting point per topic; undefined when the database has no such column yet. */
  topic_starts?: Record<string, string>;
  /** Reviews, checkpoints and minutes; undefined when the database has no such column yet. */
  learning_state?: unknown;
}

const LAST_USER_KEY = 'fde-last-user';

/** Settings this browser keeps without a name on them must not reach a different account. */
function forgetOtherAccount(userId: string): void {
  try {
    const last = localStorage.getItem(LAST_USER_KEY);
    if (last === userId) return;
    if (last) {
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith('fde-hints:') || ['fde-last-level', 'fde-topic-starts', 'fde-daily-goal'].includes(key)) localStorage.removeItem(key);
      }
    }
    localStorage.setItem(LAST_USER_KEY, userId);
  } catch { /* storage blocked */ }
}

const LOGIN_KEY = 'fde-login-recorded';

/**
 * Supabase reports SIGNED_IN in every open tab each time one is looked at again.
 * True only for a real sign-in, or the first use on a new day.
 */
function isNewLogin(user: User): boolean {
  const login = `${user.id}:${user.last_sign_in_at ?? ''}:${localDay(new Date())}`;
  try {
    if (localStorage.getItem(LOGIN_KEY) === login) return false;
    localStorage.setItem(LOGIN_KEY, login);
  } catch { /* storage blocked */ }
  return true;
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  loading: boolean;
  /** Nobody is signed in: progress stays in this browser. */
  isGuest: boolean;
  signInWithGoogle: () => Promise<void>;
  /** True once Supabase reports the Google provider as enabled; the button stays hidden until then. */
  googleEnabled: boolean;
  signUpWithPassword: (email: string, password: string, fullName: string) => Promise<SignUpResult>;
  signInWithPassword: (email: string, password: string) => Promise<void>;
  resendConfirmation: (email: string) => Promise<void>;
  /** Confirms a new account with the code from the sign-up email; signs the user in on success. */
  verifyEmailCode: (email: string, code: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  /** True after the user arrives from a password-reset email link (PASSWORD_RECOVERY event). */
  passwordRecovery: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  needsConsent: boolean;
  acceptConsent: (version: string) => Promise<void>;
  /** Saves the daily goal to the learner's profile; rejects (and undoes it) if that fails. */
  saveDailyGoal: (goal: number) => Promise<void>;
  /** Saves the starting point chosen for one topic; rejects (and undoes it) if that fails. */
  saveTopicStart: (moduleId: string, start: string) => Promise<void>;
  /** Merges reviews, checkpoints and minutes into the profile; does nothing until the database has the column. */
  saveLearningState: (state: LearningState) => Promise<void>;
}

export type SignUpResult = 'confirm_email' | 'signed_in';

/** Error with a message safe to show in the UI. */
export class AuthError extends Error {
  constructor(
    message: string,
    readonly code: 'email_not_confirmed' | 'invalid_credentials' | 'weak_password' | 'rate_limited' | 'invalid_code' | 'other' = 'other',
  ) {
    super(message);
    this.name = 'AuthError';
  }
}

function toAuthError(err: { message?: string; code?: string; status?: number } | null | undefined): AuthError {
  const code = err?.code ?? '';
  const msg = err?.message ?? 'Something went wrong. Please try again.';
  if (code === 'email_not_confirmed' || /email not confirmed/i.test(msg)) {
    return new AuthError('Please confirm your email first with the code we emailed you.', 'email_not_confirmed');
  }
  if (code === 'invalid_credentials' || /invalid login credentials/i.test(msg)) {
    return new AuthError('Incorrect email or password.', 'invalid_credentials');
  }
  if (code === 'weak_password' || /password/i.test(msg) && /(weak|short|at least|characters)/i.test(msg)) {
    return new AuthError(msg, 'weak_password');
  }
  if (code === 'otp_expired' || /token has expired|otp.*(expired|invalid)|invalid.*(otp|token)/i.test(msg)) {
    return new AuthError('That code is wrong or has expired. Check it, or send a new code.', 'invalid_code');
  }
  if (err?.status === 429 || code.includes('rate_limit') || /rate limit/i.test(msg)) {
    return new AuthError('Too many attempts or emails sent. Please wait a few minutes and try again.', 'rate_limited');
  }
  return new AuthError(msg);
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? '';
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

const CONSENT_VERSION = '1.0';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileChecked, setProfileChecked] = useState(false);
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [passwordRecovery, setPasswordRecovery] = useState(false);

  // Show "Continue with Google" only when the provider is actually enabled in Supabase.
  useEffect(() => {
    if (MOCK_AUTH_ENABLED || !SUPABASE_URL || !SUPABASE_KEY) return;
    let cancelled = false;
    fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY } })
      .then((r) => (r.ok ? (r.json() as Promise<{ external?: Record<string, boolean> }>) : null))
      .then((d) => {
        if (!cancelled) setGoogleEnabled(Boolean(d?.external?.google));
      })
      .catch(() => {
        /* offline or blocked: keep the Google button hidden */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const userIdRef = useRef<string | null>(null);

  /** The one way a session enters or leaves the app: local progress changes hands before anything renders for the new user. */
  const applySession = useCallback((next: Session | null) => {
    const id = next?.user.id ?? null;
    if (id) forgetOtherAccount(id);
    setProgressOwner(id);
    setLearningOwner(id);
    if (id) {
      adoptGuestProgress(id);
      adoptGuestLearningState(id);
      void adoptGuestFiles(id);
    }
    if (userIdRef.current !== id) {
      userIdRef.current = id;
      setProfile(null);
      setProfileChecked(id === null);
    }
    setSession(next);
    setUser(next?.user ?? null);
  }, []);

  const fetchProfile = useCallback(async () => {
    const id = userIdRef.current;
    try {
      const { data }: { data: unknown } = await supabase
        .from('profiles')
        .select('*')
        .single();
      if (data && userIdRef.current === id) setProfile(data as UserProfile);
    } finally {
      if (userIdRef.current === id) setProfileChecked(true);
    }
  }, []);

  const recordLoginEvent = useCallback(async (accessToken: string) => {
    if (!API_URL) return;
    try {
      const deviceInfo = collectDeviceInfo();
      await fetch(`${API_URL}/session/login-event`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(deviceInfo),
      });
    } catch (err) {
      console.warn('Failed to record login event:', err);
    }
  }, []);

  // Initialize auth state
  useEffect(() => {
    let mounted = true;

    if (MOCK_AUTH_ENABLED) {
      const mock = createMockSession();
      applySession(mock);
      setProfile({
        id: mock.user.id,
        google_email: mock.user.email ?? '',
        full_name: 'Test Learner',
        avatar_url: null,
        created_at: mock.user.created_at,
        last_login_at: new Date().toISOString(),
        consent_version: (() => { try { return localStorage.getItem(MOCK_CONSENT_KEY); } catch { return null; } })(),
        consent_at: null,
        role: 'admin', // dev-only mock: lets the admin page render sample data
      });
      setProfileChecked(true);
      setLoading(false);
      return () => { mounted = false; };
    }

    void supabase.auth.getSession().then(({ data: { session: s } }) => {
      if (!mounted) return;
      applySession(s);
      if (s?.user) {
        void fetchProfile();
      } else {
        setProfileChecked(true);
      }
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, s) => {
      if (!mounted) return;
      if (_event === 'PASSWORD_RECOVERY') setPasswordRecovery(true);
      applySession(s);
      if (s?.user) {
        await fetchProfile();
        if (_event === 'SIGNED_IN' && s.access_token && isNewLogin(s.user)) {
          void recordLoginEvent(s.access_token);
          // Update last_login_at
          await supabase
            .from('profiles')
            .update({ last_login_at: new Date().toISOString() })
            .eq('id', s.user.id);
        }
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [applySession, fetchProfile, recordLoginEvent]);

  const signInWithGoogle = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/dashboard`,
      },
    });
  };

  const authRedirect = (path: string) => `${window.location.origin}${path}`;

  const signUpWithPassword = async (email: string, password: string, fullName: string): Promise<SignUpResult> => {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: fullName.trim() },
        emailRedirectTo: authRedirect('/dashboard'),
      },
    });
    if (error) throw toAuthError(error);
    // With "Confirm email" on, Supabase returns no session until the link is clicked.
    // (For an address that is already registered it also returns no session, on purpose,
    // so the UI shows the same "check your email" message and does not reveal accounts.)
    return data.session ? 'signed_in' : 'confirm_email';
  };

  const signInWithPassword = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw toAuthError(error);
  };

  const resendConfirmation = async (email: string) => {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: { emailRedirectTo: authRedirect('/dashboard') },
    });
    if (error) throw toAuthError(error);
  };

  const verifyEmailCode = async (email: string, code: string) => {
    // type 'email' matches both sign-up confirmation codes and sign-in codes.
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
    if (error) throw toAuthError(error);
  };

  const sendPasswordReset = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: authRedirect('/reset-password'),
    });
    if (error) throw toAuthError(error);
  };

  const updatePassword = async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw toAuthError(error);
    setPasswordRecovery(false);
  };

  const signOut = async () => {
    if (MOCK_AUTH_ENABLED) {
      applySession(null);
      return;
    }
    const { error } = await supabase.auth.signOut();
    if (error) throw new AuthError('Could not sign you out. Check your connection and try again.');
    applySession(null);
  };

  // Consent is required until a profile proves it was given. A missing profile
  // (e.g. a failed fetch) must not silently bypass the consent screen.
  const needsConsent = user !== null && profileChecked && profile?.consent_version !== CONSENT_VERSION;

  const acceptConsent = async (version: string) => {
    if (MOCK_AUTH_ENABLED) {
      try { localStorage.setItem(MOCK_CONSENT_KEY, version); } catch { /* storage blocked */ }
      setProfile((previous) => previous ? { ...previous, consent_version: version, consent_at: new Date().toISOString() } : previous);
      return;
    }
    if (!session?.access_token || !user) throw new Error('You need to be signed in to accept the privacy notice.');
    // Record consent through the API when it is configured (it also logs the
    // consent event); otherwise fall back to the RLS-protected profile row.
    if (API_URL) {
      const response = await fetch(`${API_URL}/consent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ version }),
      });
      if (!response.ok) throw new Error('Could not record your consent. Please try again.');
    }
    const { error } = await supabase
      .from('profiles')
      .update({ consent_version: version, consent_at: new Date().toISOString() })
      .eq('id', user.id);
    if (error) throw new Error('Could not record your consent. Please try again.');
    await fetchProfile();
  };

  const saveDailyGoal = async (goal: number) => {
    if (MOCK_AUTH_ENABLED || !user) return;
    const previousGoal = profile?.daily_goal;
    setProfile((current) => current ? { ...current, daily_goal: goal } : current);
    const { error } = await supabase.from('profiles').update({ daily_goal: goal }).eq('id', user.id);
    if (error) {
      setProfile((current) => current?.daily_goal === goal ? { ...current, daily_goal: previousGoal } : current);
      throw new Error('Could not save your daily goal. Please try again.');
    }
  };

  const saveTopicStart = async (moduleId: string, start: string) => {
    if (MOCK_AUTH_ENABLED || !user) return;
    const previous = profile?.topic_starts;
    setProfile((current) => current ? { ...current, topic_starts: { ...current.topic_starts, [moduleId]: start } } : current);
    // Merge into the latest saved answers so another device's choices are kept.
    const latest = await supabase.from('profiles').select('topic_starts').eq('id', user.id).single<{ topic_starts: Record<string, string> }>();
    const { error } = latest.error ? latest : await supabase.from('profiles').update({ topic_starts: { ...latest.data.topic_starts, [moduleId]: start } }).eq('id', user.id);
    if (error) {
      setProfile((current) => current ? { ...current, topic_starts: previous } : current);
      throw new Error('Could not save your answer. Please try again.');
    }
  };

  /** What still has to be sent, and the save that is running. Overlapping saves would overwrite each other. */
  const unsavedLearning = useRef<{ id: string; state: LearningState } | null>(null);
  const learningQueue = useRef<Promise<void>>(Promise.resolve());

  const saveLearningState = (state: LearningState): Promise<void> => {
    if (MOCK_AUTH_ENABLED || !user || profile?.learning_state === undefined) return Promise.resolve();
    const { id } = user;
    const waiting = unsavedLearning.current;
    unsavedLearning.current = { id, state: waiting?.id === id ? mergeLearningState(waiting.state, state) : state };
    const send = async () => {
      const next = unsavedLearning.current;
      if (next?.id !== id) return; // an earlier save took this change along
      unsavedLearning.current = null;
      // Merge into the latest saved state so another device's reviews are kept.
      const latest = await supabase.from('profiles').select('learning_state').eq('id', id).single<{ learning_state: unknown }>();
      const merged = latest.error ? next.state : mergeLearningState(parseLearningState(latest.data.learning_state), next.state);
      const { error } = latest.error ? latest : await supabase.from('profiles').update({ learning_state: merged }).eq('id', id);
      if (error) throw new Error('Could not save this to your account. It is still saved in this browser.');
      setProfile((current) => current?.id === id ? { ...current, learning_state: merged } : current);
    };
    const saving = learningQueue.current.then(send, send);
    learningQueue.current = saving;
    return saving;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        isGuest: !loading && user === null,
        loading: loading || (user !== null && !profileChecked),
        signInWithGoogle,
        googleEnabled,
        signUpWithPassword,
        signInWithPassword,
        resendConfirmation,
        verifyEmailCode,
        sendPasswordReset,
        updatePassword,
        passwordRecovery,
        signOut,
        refreshProfile: fetchProfile,
        needsConsent,
        acceptConsent,
        saveDailyGoal,
        saveTopicStart,
        saveLearningState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
