import { Suspense, useEffect, useRef } from 'react';
import { Link, Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import type { IconName } from '../components/Icon';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useDailyGoal } from '../hooks/useDailyGoal';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useProgress } from '../hooks/useProgress';
import { useScrollMemory } from '../hooks/useScrollMemory';
import { dayStreak, passedToday } from '../lib/engagement';
import { getProgress } from '../lib/progress';
import styles from './AppLayout.module.css';

const NAV_ITEMS: { to: string; id: string; icon: IconName; label: string }[] = [
  { to: '/dashboard', id: 'dashboard', icon: 'home', label: 'Today' },
  { to: '/learn', id: 'learn', icon: 'path', label: 'Learn' },
  { to: '/profile', id: 'profile', icon: 'person', label: 'Profile' },
  { to: '/settings', id: 'settings', icon: 'sliders', label: 'Settings' },
];

export default function AppLayout() {
  const { profile, session, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const online = useOnlineStatus();
  const { rows } = useProgress();
  const [goal] = useDailyGoal();
  const mainRef = useRef<HTMLElement>(null);
  useScrollMemory(mainRef);

  // Pull server progress into the local mirror; every page reads it from there.
  useEffect(() => {
    if (session?.access_token && online) void getProgress(session.access_token).catch(() => undefined);
  }, [session?.access_token, online]);

  const handleSignOut = async () => {
    await signOut();
    void navigate('/');
  };

  const focusMode = pathname.startsWith('/level/');
  const streak = dayStreak(rows);
  const today = passedToday(rows);
  const goalDone = today >= goal;
  const isActive = (to: string) => pathname.startsWith(to) || (to === '/learn' && focusMode);
  const items = profile?.role === 'admin' ? [...NAV_ITEMS, { to: '/admin', id: 'admin', icon: 'shield' as const, label: 'Admin' }] : NAV_ITEMS;

  return (
    <div className={`${styles.layout} ${focusMode ? styles.focus : ''}`}>
      {/* ── Header ── */}
      <header className={styles.header} id="app-header">
        <div className={styles.headerLeft}>
          <NavLink to="/dashboard" className={styles.logo} aria-label="FDE dashboard">
            <span className={styles.logoMark}>FDE</span>
          </NavLink>
        </div>
        <div className={styles.headerRight}>
          <Link to="/dashboard" className={`${styles.chip} ${streak > 0 && today > 0 ? styles.chipLit : ''}`} aria-label={`${streak} day streak`} title={streak === 0 ? 'Pass a level to start a streak' : today > 0 ? `${streak} day streak` : `${streak} day streak. Pass a level today to extend it`}>
            <Icon name="flame" size={20} />{streak}
          </Link>
          <Link to="/dashboard" className={`${styles.chip} ${goalDone ? styles.chipDone : ''}`} aria-label={`Daily goal: ${today} of ${goal} levels`} title="Levels passed today">
            <Icon name={goalDone ? 'check' : 'target'} size={20} />{today}/{goal}
          </Link>
          <button
            className={styles.themeToggle}
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            id="theme-toggle"
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={20} />
          </button>
          {profile && (
            <NavLink to="/profile" className={styles.avatar} id="user-avatar" aria-label="Your profile">
              {profile.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt=""
                  className={styles.avatarImg}
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className={styles.avatarFallback}>
                  {profile.full_name.charAt(0).toUpperCase()}
                </span>
              )}
            </NavLink>
          )}
        </div>
      </header>

      {!online && (
        <div className={styles.offlineBanner} role="status" id="offline-indicator">
          You are offline. Progress is saved in this browser and will sync when you reconnect.
        </div>
      )}

      {/* ── Navigation: sidebar on desktop, icon rail inside a level, bottom tabs on phones ── */}
      <nav className={styles.sidebar} aria-label="Main navigation" id="app-sidebar">
        <div className={styles.sidebarLinks}>
          {items.map((item) => (
            <Link
              key={item.id}
              to={item.to}
              className={`${styles.sidebarLink} ${isActive(item.to) ? styles.sidebarLinkActive : ''}`}
              aria-current={isActive(item.to) ? 'page' : undefined}
              id={`nav-${item.id}`}
            >
              <span className={styles.sidebarIcon}><Icon name={item.icon} /></span>
              <span className={styles.sidebarLabel}>{item.label}</span>
            </Link>
          ))}
        </div>
        <div className={styles.sidebarBottom}>
          <button className={styles.signOutBtn} onClick={() => void handleSignOut()} id="sign-out-btn">
            <span className={styles.sidebarIcon}><Icon name="out" /></span>
            <span className={styles.sidebarLabel}>Sign out</span>
          </button>
        </div>
      </nav>

      {/* ── Main Content ── */}
      <main className={styles.main} id="app-main" ref={mainRef}>
        <Suspense fallback={<div className={`skeleton ${styles.pageSkeleton}`} role="status" aria-label="Loading page" />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
