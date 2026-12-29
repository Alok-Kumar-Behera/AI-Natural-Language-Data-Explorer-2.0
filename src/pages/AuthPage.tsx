import React, { useEffect, useState } from 'react';
import { ArrowLeft, BarChart3, CheckCircle2, Eye, EyeOff, KeyRound, Mail, ShieldCheck } from 'lucide-react';
import { authApi } from '../services/api';
import { AuthMode, UserProfile } from '../types/analytics';
import { isValidEmail, validatePasswordStrength } from '../utils/previewAnalytics';

interface AuthPageProps {
  onAuthenticated: (user: UserProfile, token: string) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const resetMessages = () => {
    setError('');
    setNotice('');
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (!isValidEmail(email)) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setLoading(true);
    try {
      const resp = await authApi.login({ email: email.trim().toLowerCase(), password });
      onAuthenticated(resp.user, resp.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (name.trim().length < 2) {
      setError('Enter your full name.');
      return;
    }
    if (!isValidEmail(email)) {
      setError('Enter a valid email address.');
      return;
    }
    const strength = validatePasswordStrength(password);
    if (!strength.valid) {
      setError(strength.message);
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const resp = await authApi.register({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
      });
      setOtp('');
      setResendCooldown(60);
      setNotice(
        resp.previewOtp
          ? `${resp.message} (Development OTP: ${resp.previewOtp})`
          : resp.message,
      );
      setMode('verify-otp');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifySignupOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (otp.trim().length !== 6) {
      setError('Enter the 6-digit verification code.');
      return;
    }

    setLoading(true);
    try {
      const resp = await authApi.verifyOtp({
        email: email.trim().toLowerCase(),
        otp: otp.trim(),
      });
      onAuthenticated(resp.user, resp.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (!isValidEmail(email)) {
      setError('Enter your registered email address.');
      return;
    }

    setLoading(true);
    try {
      const resp = await authApi.forgotPassword({ email: email.trim().toLowerCase() });
      setOtp('');
      setPassword('');
      setConfirmPassword('');
      setResendCooldown(60);
      setNotice(
        resp.previewOtp
          ? `${resp.message} (Development OTP: ${resp.previewOtp})`
          : resp.message,
      );
      setMode('reset-otp');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to request reset OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (otp.trim().length !== 6) {
      setError('Enter the 6-digit reset OTP.');
      return;
    }
    const strength = validatePasswordStrength(password);
    if (!strength.valid) {
      setError(strength.message);
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const resp = await authApi.resetPassword({
        email: email.trim().toLowerCase(),
        otp: otp.trim(),
        newPassword: password,
      });
      setNotice(resp.message);
      setPassword('');
      setConfirmPassword('');
      setMode('login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async (purpose: 'signup' | 'reset') => {
    if (resendCooldown > 0 || loading) return;
    resetMessages();
    setLoading(true);
    try {
      const resp = await authApi.resendOtp({ email: email.trim().toLowerCase(), purpose });
      setResendCooldown(60);
      setNotice(
        resp.previewOtp
          ? `${resp.message} (Development OTP: ${resp.previewOtp})`
          : resp.message,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resend OTP.');
    } finally {
      setLoading(false);
    }
  };


  return (
    <div className="min-h-screen bg-slate-50 lg:grid lg:grid-cols-12">
      <div className="flex flex-col justify-between border-b border-slate-200 bg-white px-6 py-10 sm:px-12 lg:col-span-5 lg:border-b-0 lg:border-r lg:py-12">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-700 text-white">
              <BarChart3 className="h-5 w-5" aria-hidden="true" />
            </div>
            <span className="text-lg font-semibold tracking-tight text-slate-900">
              AI Natural-Language Data Explorer 2.0
            </span>
          </div>

          <h1
            className="mt-10 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl"
            style={{ textWrap: 'balance' }}
          >
            Verified data math paired with clear natural-language analysis.
          </h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-slate-600">
            Upload CSV or Excel workbooks, inspect missing values and outliers, ask questions in plain English, and export reproducible analytical reports.
          </p>

          <dl className="mt-10 space-y-5 border-t border-slate-200 pt-8">
            <div>
              <dt className="text-sm font-semibold text-slate-900">Deterministic Calculations First</dt>
              <dd className="mt-1 text-sm text-slate-600">
                Aggregations, correlations, and outlier fences are calculated directly on your rows before AI interpretation begins.
              </dd>
            </div>
            <div>
              <dt className="text-sm font-semibold text-slate-900">Dual-Provider AI Resilience</dt>
              <dd className="mt-1 text-sm text-slate-600">
                Server-side Gemini orchestration with automatic Groq failover keeps insights responsive under rate limits.
              </dd>
            </div>
            <div>
              <dt className="text-sm font-semibold text-slate-900">Strict Account & Data Isolation</dt>
              <dd className="mt-1 text-sm text-slate-600">
                OTP-verified email onboarding, expiring reset tokens, and per-user ownership checks on every dataset.
              </dd>
            </div>
          </dl>
        </div>

        <p className="mt-10 text-xs text-slate-500">
          Secure server-side authentication · All keys remain protected on the server.
        </p>
      </div>

      <div className="flex items-center justify-center px-6 py-12 sm:px-10 lg:col-span-7">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-7 sm:p-8">
          {(mode === 'login' || mode === 'register') && (
            <div className="mb-6 grid grid-cols-2 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  resetMessages();
                  setMode('login');
                }}
                className={`rounded-md py-2 text-sm font-medium transition-colors ${
                  mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  resetMessages();
                  setMode('register');
                }}
                className={`rounded-md py-2 text-sm font-medium transition-colors ${
                  mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          {error && (
            <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              {error}
            </div>
          )}

          {notice && (
            <div role="status" className="mb-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{notice}</span>
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4" noValidate>
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Sign in to your workspace</h2>
                <p className="mt-1 text-sm text-slate-500">Access your datasets, saved sessions, and reports.</p>
              </div>

              <div>
                <label htmlFor="login-email" className="block text-sm font-medium text-slate-700">
                  Email address
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden="true" />
                  <input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="login-password" className="block text-sm font-medium text-slate-700">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      resetMessages();
                      setMode('forgot-password');
                    }}
                    className="text-xs font-medium text-blue-700 hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative mt-1.5">
                  <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden="true" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-10 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:bg-slate-400"
              >
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-4" noValidate>
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Create analyst account</h2>
                <p className="mt-1 text-sm text-slate-500">
                  We verify every account with a 6-digit email OTP before activation.
                </p>
              </div>

              <div>
                <label htmlFor="reg-name" className="block text-sm font-medium text-slate-700">
                  Full name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Elena Lin"
                  required
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-sm font-medium text-slate-700">
                  Work or personal email
                </label>
                <input
                  id="reg-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  required
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label htmlFor="reg-password" className="block text-sm font-medium text-slate-700">
                  Password
                </label>
                <input
                  id="reg-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="8+ chars, upper, lower, and number"
                  required
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label htmlFor="reg-confirm" className="block text-sm font-medium text-slate-700">
                  Confirm password
                </label>
                <input
                  id="reg-confirm"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat password"
                  required
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:bg-slate-400"
              >
                {loading ? 'Sending OTP...' : 'Send Verification OTP'}
              </button>
            </form>
          )}

          {mode === 'verify-otp' && (
            <form onSubmit={handleVerifySignupOtp} className="space-y-4">
              <button
                type="button"
                onClick={() => setMode('register')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to registration</span>
              </button>

              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-5 w-5 text-blue-700" aria-hidden="true" />
                <h2 className="text-xl font-semibold text-slate-900">Verify your email</h2>
              </div>
              <p className="text-sm text-slate-600">
                Enter the 6-digit code sent to <span className="font-medium text-slate-900">{email}</span>. Accounts remain inactive until verified.
              </p>

              <div>
                <label htmlFor="signup-otp" className="block text-sm font-medium text-slate-700">
                  6-digit verification code
                </label>
                <input
                  id="signup-otp"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-center font-mono text-lg tracking-widest text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:bg-slate-400"
              >
                {loading ? 'Verifying...' : 'Verify & Activate Account'}
              </button>

              <div className="text-center">
                <button
                  type="button"
                  disabled={resendCooldown > 0 || loading}
                  onClick={() => handleResendOtp('signup')}
                  className="text-xs font-medium text-blue-700 disabled:text-slate-400"
                >
                  {resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : 'Resend verification OTP'}
                </button>
              </div>
            </form>
          )}

          {mode === 'forgot-password' && (
            <form onSubmit={handleForgotSubmit} className="space-y-4" noValidate>
              <button
                type="button"
                onClick={() => {
                  resetMessages();
                  setMode('login');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Sign In</span>
              </button>

              <div>
                <h2 className="text-xl font-semibold text-slate-900">Reset your password</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Enter your registered email to receive a single-use password reset OTP.
                </p>
              </div>

              <div>
                <label htmlFor="forgot-email" className="block text-sm font-medium text-slate-700">
                  Registered email
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  required
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:bg-slate-400"
              >
                {loading ? 'Sending Reset OTP...' : 'Send Password Reset OTP'}
              </button>
            </form>
          )}

          {mode === 'reset-otp' && (
            <form onSubmit={handleResetPasswordSubmit} className="space-y-4" noValidate>
              <button
                type="button"
                onClick={() => setMode('forgot-password')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Change email</span>
              </button>

              <div>
                <h2 className="text-xl font-semibold text-slate-900">Create new password</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Verify your reset OTP and set a strong new password.
                </p>
              </div>

              <div>
                <label htmlFor="reset-otp-input" className="block text-sm font-medium text-slate-700">
                  6-digit reset OTP
                </label>
                <input
                  id="reset-otp-input"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-base tracking-widest text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label htmlFor="new-pw" className="block text-sm font-medium text-slate-700">
                  New password
                </label>
                <input
                  id="new-pw"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="8+ chars, upper, lower, and number"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label htmlFor="confirm-new-pw" className="block text-sm font-medium text-slate-700">
                  Confirm new password
                </label>
                <input
                  id="confirm-new-pw"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:bg-slate-400"
              >
                {loading ? 'Updating Password...' : 'Reset Password'}
              </button>

              <div className="text-center">
                <button
                  type="button"
                  disabled={resendCooldown > 0 || loading}
                  onClick={() => handleResendOtp('reset')}
                  className="text-xs font-medium text-blue-700 disabled:text-slate-400"
                >
                  {resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : 'Resend reset OTP'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
