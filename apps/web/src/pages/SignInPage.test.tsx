import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SignInPage from './SignInPage';
import { takeReturnPath } from '../lib/guest';
import { AuthError } from '../contexts/AuthContext';
import type * as AuthContextModule from '../contexts/AuthContext';

const auth = {
  user: null as unknown,
  loading: false,
  googleEnabled: false,
  signInWithGoogle: vi.fn(),
  signInWithPassword: vi.fn(),
  signUpWithPassword: vi.fn(),
  resendConfirmation: vi.fn(),
  verifyEmailCode: vi.fn(),
  sendPasswordReset: vi.fn(),
};

vi.mock('../contexts/AuthContext', async (orig) => {
  const actual = await orig<typeof AuthContextModule>();
  return { ...actual, useAuth: () => auth };
});

function Where() { return <p data-testid="where">{useLocation().pathname}</p>; }

const renderPage = (path = '/sign-in') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/sign-in" element={<SignInPage />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label, { exact: true }), { target: { value } });

describe('SignInPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.googleEnabled = false;
    auth.user = null;
    localStorage.clear();
    auth.signInWithPassword.mockResolvedValue(undefined);
    auth.signUpWithPassword.mockResolvedValue('confirm_email');
    auth.resendConfirmation.mockResolvedValue(undefined);
    auth.verifyEmailCode.mockResolvedValue(undefined);
    auth.sendPasswordReset.mockResolvedValue(undefined);
  });

  it('signs in with email and password', async () => {
    renderPage();
    type('Email', 'a@b.co');
    type('Password', 'secret123');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(auth.signInWithPassword).toHaveBeenCalledWith('a@b.co', 'secret123'));
  });

  it('validates the email before calling Supabase', () => {
    renderPage();
    type('Email', 'not-an-email');
    type('Password', 'x');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByRole('alert').textContent).toContain('valid email');
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it('registers and then asks for the emailed verification code', async () => {
    renderPage();
    fireEvent.click(screen.getByRole('tab', { name: 'Create account' }));
    type('Name', 'Ada');
    type('Email', 'ada@b.co');
    type('Password', 'longenough');
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(auth.signUpWithPassword).toHaveBeenCalledWith('ada@b.co', 'longenough', 'Ada'));
    expect(await screen.findByText('Check your email')).toBeTruthy();

    type('Verification code', '12');
    fireEvent.click(screen.getByRole('button', { name: 'Verify and continue' }));
    expect(screen.getByRole('alert').textContent).toContain('Enter the code');
    expect(auth.verifyEmailCode).not.toHaveBeenCalled();

    type('Verification code', '123456');
    fireEvent.click(screen.getByRole('button', { name: 'Verify and continue' }));
    await waitFor(() => expect(auth.verifyEmailCode).toHaveBeenCalledWith('ada@b.co', '123456'));

    fireEvent.click(screen.getByRole('button', { name: 'Send a new code' }));
    await waitFor(() => expect(auth.resendConfirmation).toHaveBeenCalledWith('ada@b.co'));
  });

  it('shows an error when the verification code is wrong', async () => {
    auth.verifyEmailCode.mockRejectedValue(new AuthError('That code is wrong or has expired.', 'invalid_code'));
    renderPage();
    fireEvent.click(screen.getByRole('tab', { name: 'Create account' }));
    type('Name', 'Ada');
    type('Email', 'ada@b.co');
    type('Password', 'longenough');
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    await screen.findByText('Check your email');
    type('Verification code', '000000');
    fireEvent.click(screen.getByRole('button', { name: 'Verify and continue' }));
    expect((await screen.findByRole('alert')).textContent).toContain('wrong or has expired');
  });

  it('rejects short passwords on sign-up', () => {
    renderPage();
    fireEvent.click(screen.getByRole('tab', { name: 'Create account' }));
    type('Name', 'Ada');
    type('Email', 'ada@b.co');
    type('Password', 'short');
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(screen.getByRole('alert').textContent).toContain('at least 8');
    expect(auth.signUpWithPassword).not.toHaveBeenCalled();
  });

  it('offers a verification code when sign-in says the email is unconfirmed', async () => {
    auth.signInWithPassword.mockRejectedValue(new AuthError('Please confirm your email first.', 'email_not_confirmed'));
    renderPage();
    type('Email', 'a@b.co');
    type('Password', 'secret123');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Email me a verification code' }));
    await waitFor(() => expect(auth.resendConfirmation).toHaveBeenCalledWith('a@b.co'));
    expect(await screen.findByLabelText('Verification code')).toBeTruthy();
  });

  it('sends a password reset link', async () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }));
    type('Email', 'a@b.co');
    fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
    await waitFor(() => expect(auth.sendPasswordReset).toHaveBeenCalledWith('a@b.co'));
    expect(await screen.findByText(/we sent a link to set a new password/)).toBeTruthy();
  });

  it('hides the Google button until the provider is enabled', () => {
    const { unmount } = renderPage();
    expect(screen.queryByRole('button', { name: /Continue with Google/ })).toBeNull();
    unmount();
    auth.googleEnabled = true;
    renderPage();
    expect(screen.getByRole('button', { name: /Continue with Google/ })).toBeTruthy();
  });

  it('opens Create account from a "Start free" link and remembers where to go next', async () => {
    renderPage('/sign-in?mode=signup&next=%2Flevel%2Fp0-w01-py-006');
    expect(screen.getByRole('tab', { name: 'Create account' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByLabelText('Confirm password')).toBeNull();
    expect(screen.getByRole('link', { name: 'Not now, back to the course' })).toHaveAttribute('href', '/learn');
    type('Name', 'Ada');
    type('Email', 'ada@b.co');
    type('Password', 'longenough');
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    await screen.findByText('Check your email');
    expect(takeReturnPath()).toBe('/level/p0-w01-py-006');
  });

  it('shows and hides the password', () => {
    renderPage();
    type('Password', 'secret123');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text');
    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
  });

  it('returns to the page that asked, but only inside this app', () => {
    auth.user = { id: 'a' };
    const first = renderPage('/sign-in?next=%2Flevel%2Fp0-w01-py-006');
    expect(screen.getByTestId('where')).toHaveTextContent('/level/p0-w01-py-006');
    first.unmount();
    renderPage('/sign-in?next=%2F%2Fevil.test%2Flevel');
    expect(screen.getByTestId('where')).toHaveTextContent('/dashboard');
  });
});
