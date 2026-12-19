import { useState, useEffect, useRef, useContext } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Lock,
  ShieldCheck,
  ArrowLeft,
  Sun,
  Moon,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import api from '../services/api';
import { ThemeContext } from '../contexts/ThemeContext';
import { evaluatePassword } from '../utils/passwordPolicy';
import { extractApiError } from '../utils/apiError';
import Button from '../components/ui/Button';
import PasswordStrengthMeter from '../components/ui/PasswordStrengthMeter';
import { Card, CardContent } from '../components/ui/Card';

const ResetPassword = () => {
  const { token } = useParams();
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useContext(ThemeContext);

  const [form, setForm] = useState({
    password: '',
    confirmPassword: '',
  });
  const [loading, setLoading] = useState(false);
  const [succeeded, setSucceeded] = useState(false);
  const [error, setError] = useState('');

  const redirectTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (succeeded) return;
    setError('');

    const trimmedToken = token?.trim();
    if (!trimmedToken) {
      const message = 'This reset link is invalid. Please request a new password reset email.';
      setError(message);
      toast.error(message, { id: 'auth-reset-error' });
      return;
    }

    const passwordCheck = evaluatePassword(form.password);
    if (!passwordCheck.isValid) {
      setError(passwordCheck.message);
      toast.error(passwordCheck.message, { id: 'auth-reset-error' });
      return;
    }

    if (form.password !== form.confirmPassword) {
      const message = 'Passwords do not match.';
      setError(message);
      toast.error(message, { id: 'auth-reset-error' });
      return;
    }

    setLoading(true);
    try {
      await api.put(`/auth/resetpassword/${encodeURIComponent(trimmedToken)}`, {
        password: form.password,
      });
      setSucceeded(true);
      toast.success('Password updated successfully. Redirecting to sign in...');
      redirectTimerRef.current = setTimeout(() => {
        navigate('/login', { replace: true });
      }, 2000);
    } catch (err) {
      const parsed = extractApiError(
        err,
        'Unable to reset password. Your link may have expired.'
      );
      setError(parsed.message);
      toast.error(parsed.message, { id: 'auth-reset-error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-50 transition-colors duration-200">
      {/* Top Bar */}
      <header className="flex items-center justify-between px-4 sm:px-8 py-4">
        <Link
          to="/login"
          className="inline-flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg"
        >
          <div className="w-9 h-9 rounded-lg bg-indigo-600 flex items-center justify-center shadow-sm">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="w-5 h-5 text-white"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path d="M12 4L4 8L12 12L20 8L12 4Z" fill="currentColor" />
              <path
                d="M4 12.5L12 16.5L20 12.5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <span className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Campus Nexus
          </span>
        </Link>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          {isDark ? (
            <Sun className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Moon className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </header>

      {/* Centered Card */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-8">
        <div className="w-full max-w-md">
          <Card>
            <CardContent className="p-6 sm:p-8 space-y-6">
              <div className="text-center space-y-2">
                <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto">
                  <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
                  Set a new password
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Choose a strong password with uppercase, lowercase, a number, and a symbol.
                </p>
              </div>

              {succeeded ? (
                <div
                  role="status"
                  className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-center space-y-2"
                >
                  <CheckCircle2
                    className="w-6 h-6 text-emerald-600 dark:text-emerald-400 mx-auto"
                    aria-hidden="true"
                  />
                  <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                    Password updated
                  </p>
                  <p className="text-xs text-emerald-700 dark:text-emerald-400">
                    Redirecting you to sign in shortly...
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                  {error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 text-sm"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{error}</span>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="reset-password"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      New password
                    </label>
                    <div className="relative">
                      <div className="pointer-events-none absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 dark:text-slate-500">
                        <Lock className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <input
                        id="reset-password"
                        name="password"
                        type="password"
                        required
                        minLength={8}
                        maxLength={128}
                        autoComplete="new-password"
                        spellCheck={false}
                        autoCapitalize="none"
                        autoCorrect="off"
                        value={form.password}
                        onChange={(e) => {
                          setForm((prev) => ({ ...prev, password: e.target.value }));
                          if (error) setError('');
                        }}
                        placeholder="Create a strong password"
                        disabled={loading || succeeded}
                        className="block w-full rounded-lg border border-slate-300 dark:border-slate-700 py-2.5 pl-10 pr-3.5 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:border-indigo-500 dark:focus:border-indigo-400 focus:ring-indigo-500/25 dark:focus:ring-indigo-400/25 disabled:opacity-60 transition-colors"
                      />
                    </div>

                    <PasswordStrengthMeter password={form.password} className="mt-2.5" />
                  </div>

                  <div>
                    <label
                      htmlFor="reset-confirm-password"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Confirm new password
                    </label>
                    <div className="relative">
                      <div className="pointer-events-none absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 dark:text-slate-500">
                        <Lock className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <input
                        id="reset-confirm-password"
                        name="confirmPassword"
                        type="password"
                        required
                        minLength={8}
                        maxLength={128}
                        autoComplete="new-password"
                        spellCheck={false}
                        autoCapitalize="none"
                        autoCorrect="off"
                        value={form.confirmPassword}
                        onChange={(e) => {
                          setForm((prev) => ({ ...prev, confirmPassword: e.target.value }));
                          if (error) setError('');
                        }}
                        placeholder="Re-enter your new password"
                        disabled={loading || succeeded}
                        className="block w-full rounded-lg border border-slate-300 dark:border-slate-700 py-2.5 pl-10 pr-3.5 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:border-indigo-500 dark:focus:border-indigo-400 focus:ring-indigo-500/25 dark:focus:ring-indigo-400/25 disabled:opacity-60 transition-colors"
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    size="lg"
                    loading={loading}
                    disabled={loading || succeeded}
                    className="w-full"
                  >
                    {loading ? 'Updating password...' : 'Update password'}
                  </Button>
                </form>
              )}

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-sm">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  Back to sign in
                </Link>
                <Link
                  to="/forgot-password"
                  className="font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors"
                >
                  Request new link
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
};

export default ResetPassword;
