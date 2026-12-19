import { useState, useContext } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Mail, ArrowLeft, Sun, Moon, CheckCircle2, AlertCircle } from 'lucide-react';
import api from '../services/api';
import { ThemeContext } from '../contexts/ThemeContext';
import { extractApiError } from '../utils/apiError';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import { Card, CardContent } from '../components/ui/Card';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const { isDark, toggleTheme } = useContext(ThemeContext);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedEmail = email.trim();
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      const message = 'Please enter a valid email address.';
      setError(message);
      toast.error(message, { id: 'auth-forgot-error' });
      return;
    }

    setLoading(true);
    try {
      await api.post('/auth/forgotpassword', { email: trimmedEmail });
      setSent(true);
      toast.success('If an account matches that email, reset instructions have been sent.');
    } catch (err) {
      const parsed = extractApiError(
        err,
        'Unable to process your request. Please try again.'
      );
      setError(parsed.message);
      toast.error(parsed.message, { id: 'auth-forgot-error' });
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

      {/* Main Centered Card */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-8">
        <div className="w-full max-w-md">
          <Card>
            <CardContent className="p-6 sm:p-8 space-y-6">
              <div className="text-center space-y-2">
                <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto">
                  <Mail className="w-5 h-5" aria-hidden="true" />
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
                  Forgot password?
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Enter your email address and we will send you a link to reset your password.
                </p>
              </div>

              {!sent ? (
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

                  <Input
                    id="forgot-email"
                    name="email"
                    type="email"
                    label="Email address"
                    icon={Mail}
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="you@college.edu"
                  />

                  <Button type="submit" size="lg" loading={loading} className="w-full">
                    {loading ? 'Sending reset link...' : 'Send reset link'}
                  </Button>
                </form>
              ) : (
                <div className="space-y-4">
                  <div
                    role="status"
                    className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-center space-y-2"
                  >
                    <CheckCircle2
                      className="w-6 h-6 text-emerald-600 dark:text-emerald-400 mx-auto"
                      aria-hidden="true"
                    />
                    <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                      Check your inbox
                    </p>
                    <p className="text-xs text-emerald-700 dark:text-emerald-400 leading-relaxed">
                      If an account exists for that email address, we have sent password reset instructions. Please check your inbox and spam folder.
                    </p>
                  </div>

                  <Button
                    type="button"
                    variant="secondary"
                    className="w-full"
                    onClick={() => {
                      setSent(false);
                      setEmail('');
                      setError('');
                    }}
                  >
                    Try another email address
                  </Button>
                </div>
              )}

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 text-center">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  Back to sign in
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
};

export default ForgotPassword;
