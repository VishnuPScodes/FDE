import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';

// Layouts
import AppLayout from './layouts/AppLayout';

// Public pages
import LandingPage from './pages/LandingPage';
const SignInPage = lazy(() => import('./pages/SignInPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'));
const TermsPage = lazy(() => import('./pages/TermsPage'));
const ConsentPage = lazy(() => import('./pages/ConsentPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

// Protected pages
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const LearnPage = lazy(() => import('./pages/LearnPage'));
const ModulePage = lazy(() => import('./pages/ModulePage'));
const LevelPage = lazy(() => import('./pages/LevelPage'));
const ReviewPage = lazy(() => import('./pages/ReviewPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));

// Guards
import ProtectedRoute from './components/ProtectedRoute';
import { takeReturnPath } from './lib/guest';

// Read once, before Supabase clears it from the address bar. Only this tab was opened from the email.
const OPENED_FROM_RESET_LINK = /[#&](type=recovery|error_code=otp_expired)\b/.test(window.location.hash);

/** Take people who follow a password-reset link to the form, even if the link opened another page. */
function RecoveryRedirect() {
  const { passwordRecovery, user, loading } = useAuth();
  const { pathname } = useLocation();
  const needed = OPENED_FROM_RESET_LINK && (passwordRecovery || (!loading && !user && pathname === '/'));
  return needed && pathname !== '/reset-password' ? <Navigate to="/reset-password" replace /> : null;
}

/** Google sign-in and confirmation links always open the dashboard; carry on to the page that asked for an account. */
function ReturnRedirect() {
  const { user, loading, needsConsent } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const ready = !loading && user !== null && !needsConsent;
  useEffect(() => {
    // Consent first: it opens the dashboard itself, and only then is it time to carry on.
    if (!ready || pathname === '/consent') return;
    const next = takeReturnPath();
    if (next && pathname === '/dashboard') void navigate(next, { replace: true });
  }, [ready, pathname, navigate]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <RecoveryRedirect />
          <ReturnRedirect />
          <Suspense fallback={null}>
          <Routes>
            {/* ── Public routes ── */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/sign-in" element={<SignInPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/consent" element={<ConsentPage />} />

            {/* ── Protected routes (inside AppLayout) ── */}
            <Route
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/learn" element={<LearnPage />} />
              <Route path="/learn/module/:moduleId" element={<ModulePage />} />
              <Route path="/level/:levelId" element={<LevelPage />} />
              <Route path="/review" element={<ReviewPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/admin" element={<AdminPage />} />
            </Route>

            {/* ── 404 ── */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
          </Suspense>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
