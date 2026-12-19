import { useState, useContext, useRef, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Mail,
  Lock,
  Sun,
  Moon,
  GraduationCap,
  ShieldAlert,
  ArrowRight,
  AlertCircle,
  WifiOff,
  Clock,
} from 'lucide-react';
import { AuthContext } from '../contexts/AuthContext';
import { ThemeContext } from '../contexts/ThemeContext';
import { getRoleHome } from '../components/ProtectedRoute';
import { extractApiError } from '../utils/apiError';
import { safeInternalPath } from '../utils/sanitizeUrl';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const AUTH_PATHS = ['/login', '/signup', '/forgot-password', '/reset-password'];

const formatWaitTime = (seconds) => {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) {
    return null;
  }
  if (seconds < 60) {
    const secs = Math.ceil(seconds);
    return `${secs} second${secs === 1 ? '' : 's'}`;
  }
  const mins = Math.ceil(seconds / 60);
  return `${mins} minute${mins === 1 ? '' : 's'}`;
};

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [isLocked, setIsLocked] = useState(false);
  const [errorType, setErrorType] = useState('error');
  const [retryAfterSeconds, setRetryAfterSeconds] = useState(null);

  const alertRef = useRef(null);
  const { login } = useContext(AuthContext);
  const { isDark, toggleTheme } = useContext(ThemeContext);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (error && alertRef.current) {
      alertRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      alertRef.current.focus();
    }
  }, [error]);

  const clearErrorState = () => {
    if (error) setError('');
    if (isLocked) setIsLocked(false);
    if (errorType !== 'error') setErrorType('error');
    if (retryAfterSeconds !== null) setRetryAfterSeconds(null);
  };

  const resolveRedirectPath = (role) => {
    const rawFrom = location.state?.from;
    const fromPathname = typeof rawFrom === 'string' ? rawFrom : rawFrom?.pathname;
    const safePath = safeInternalPath(fromPathname);
    const isAuthPath = safePath
      ? AUTH_PATHS.some((path) => safePath === path || safePath.startsWith(`${path}/`))
      : false;

    if (safePath && !isAuthPath && safePath !== '/') {
      const search = typeof rawFrom === 'object' && typeof rawFrom?.search === 'string' ? rawFrom.search : '';
      const hash = typeof rawFrom === 'object' && typeof rawFrom?.hash === 'string' ? rawFrom.hash : '';
      const combined = safeInternalPath(`${safePath}${search}${hash}`);
      if (combined) return combined;
    }

    return getRoleHome(role);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLocked(false);
    setErrorType('error');
    setRetryAfterSeconds(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      const msg = 'Please enter both your email address and password.';
      setErrorType('error');
      setError(msg);
      toast.error(msg, { id: 'auth-login-error' });
      return;
    }

    if (!EMAIL_REGEX.test(trimmedEmail)) {
      const msg = 'Please enter a valid email address.';
      setErrorType('error');
      setError(msg);
      toast.error(msg, { id: 'auth-login-error' });
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await login(trimmedEmail, password);
      if (result.success) {
        navigate(resolveRedirectPath(result.user?.role), { replace: true });
      } else {
        const locked = result.status === 423 || Boolean(result.isLocked);
        const rateLimited = result.status === 429 || Boolean(result.isRateLimited);
        const suspended =
          Boolean(result.isSuspended) ||
          (result.status === 403 &&
            (result.errorCode === 'ACCOUNT_SUSPENDED' ||
              /suspended/i.test(result.message || '')));
        const networkIssue = Boolean(result.isNetworkError || result.isTimeout);

        const nextType = locked
          ? 'locked'
          : suspended
          ? 'suspended'
          : rateLimited
          ? 'rateLimit'
          : networkIssue
          ? 'network'
          : 'error';

        const message =
          result.message ||
          (locked
            ? 'Your account is temporarily locked due to too many failed sign-in attempts. Please wait a few minutes and try again, or reset your password.'
            : 'Sign in failed. Please check your credentials.');

        setIsLocked(locked);
        setErrorType(nextType);
        setRetryAfterSeconds(result.retryAfterSeconds ?? null);
        setError(message);
        toast.error(message, { id: 'auth-login-error' });
      }
    } catch (err) {
      const parsed = extractApiError(
        err,
        'Unable to reach the server. Please check your connection and try again.'
      );
      const nextType = parsed.isLocked
        ? 'locked'
        : parsed.isSuspended
        ? 'suspended'
        : parsed.isRateLimited
        ? 'rateLimit'
        : parsed.isNetworkError || parsed.isTimeout
        ? 'network'
        : 'error';

      setIsLocked(parsed.isLocked);
      setErrorType(nextType);
      setRetryAfterSeconds(parsed.retryAfterSeconds ?? null);
      setError(parsed.message);
      toast.error(parsed.message, { id: 'auth-login-error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const isAmberAlert =
    errorType === 'locked' || errorType === 'rateLimit' || errorType === 'network';
  const waitTimeLabel = formatWaitTime(retryAfterSeconds);

  return (
    <div className="relative min-h-screen flex flex-col justify-between overflow-x-hidden bg-[#141311]">
      {/* Crisp Low-Opacity Full-Bleed Campus Backdrop (Identical Rich Dimming in Light & Dark Mode) */}
      <div className="fixed inset-0 z-0 pointer-events-none bg-[#141311]">
        <img
          src="/assets/campus-hero-bg.jpg"
          alt=""
          aria-hidden="true"
          className="w-full h-full object-cover object-center opacity-35 select-none"
          loading="eager"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(135deg, rgba(20,19,17,0.62) 0%, rgba(20,19,17,0.28) 50%, rgba(20,19,17,0.58) 100%)',
          }}
          aria-hidden="true"
        />
      </div>

      {/* Compact Top Bar */}
      <header className="relative z-10 w-full max-w-5xl mx-auto flex items-center justify-between px-5 sm:px-6 py-3.5">
        <Link
          to="/login"
          className="inline-flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAF8F5]/70 rounded-xl"
        >
          <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center shadow-sm ring-1 ring-[#FAF8F5]/20">
            <GraduationCap className="w-4.5 h-4.5 text-[#FAF8F5]" aria-hidden="true" />
          </div>
          <div className="leading-tight">
            <span className="block text-sm font-semibold tracking-tight text-[#FAF8F5]">
              Campus Nexus
            </span>
            <span className="block text-[11px] font-medium text-[#FAF8F5]/75">
              Institutional Network
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="p-2 rounded-lg bg-[#141311]/50 hover:bg-[#141311]/70 text-[#FAF8F5] border border-[#FAF8F5]/15 backdrop-blur-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAF8F5]/70"
          >
            {isDark ? (
              <Sun className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          <Link
            to="/signup"
            className="px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium text-[#FAF8F5] bg-[#141311]/50 hover:bg-[#141311]/70 border border-[#FAF8F5]/15 backdrop-blur-md transition-colors"
          >
            Create account
          </Link>
        </div>
      </header>

      {/* Main Tightly Fitted Content */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-5 sm:px-6 py-3">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Floating Editorial Copy */}
          <div className="hidden lg:block lg:col-span-6 space-y-4 text-[#FAF8F5]">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#141311]/55 border border-[#FAF8F5]/15 backdrop-blur-md">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" aria-hidden="true" />
              <span className="text-xs font-medium tracking-wide text-[#FAF8F5]/90">
                Alumni &amp; Student Community
              </span>
            </div>

            <h1 className="font-editorial text-4xl xl:text-[42px] font-medium leading-[1.14] tracking-[-0.02em] text-[#FAF8F5]">
              Where graduates guide the next generation.
            </h1>

            <p className="text-sm leading-relaxed text-[#FAF8F5]/80 max-w-md">
              Connect with verified alumni mentors, apply to campus placement drives, and grow across every stage of your career.
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-2">
              {['Verified Mentors', 'Campus Placements', 'Alumni Referrals'].map((tag) => (
                <span
                  key={tag}
                  className="px-3 py-1 rounded-full text-xs font-medium text-[#FAF8F5]/85 bg-[#141311]/45 border border-[#FAF8F5]/15"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>

          {/* Right Compact Floating Card */}
          <div className="lg:col-span-6 w-full max-w-[410px] mx-auto lg:ml-auto lg:mr-0">
            <div className="rounded-2xl bg-[#FAF8F5]/[0.97] dark:bg-[#1C1A17]/[0.96] backdrop-blur-md border border-white/75 dark:border-slate-800 shadow-[0_20px_50px_-15px_rgba(20,19,17,0.55)] p-6 sm:p-7">
              <div className="space-y-1 mb-5">
                <h2 className="font-editorial text-[26px] leading-tight font-medium tracking-[-0.02em] text-slate-900 dark:text-slate-50">
                  Welcome back
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                  Sign in with your institutional or registered email.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {error && (
                  <div
                    ref={alertRef}
                    tabIndex={-1}
                    role="alert"
                    className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs sm:text-sm outline-none ${
                      isAmberAlert
                        ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/70 text-amber-800 dark:text-amber-200'
                        : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {errorType === 'locked' ? (
                      <ShieldAlert
                        className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400"
                        aria-hidden="true"
                      />
                    ) : errorType === 'rateLimit' ? (
                      <Clock
                        className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400"
                        aria-hidden="true"
                      />
                    ) : errorType === 'network' ? (
                      <WifiOff
                        className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400"
                        aria-hidden="true"
                      />
                    ) : errorType === 'suspended' ? (
                      <ShieldAlert
                        className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400"
                        aria-hidden="true"
                      />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    )}
                    <div className="space-y-0.5 min-w-0">
                      {errorType === 'locked' && (
                        <p className="font-semibold text-amber-900 dark:text-amber-100">
                          Account temporarily locked
                        </p>
                      )}
                      {errorType === 'rateLimit' && (
                        <p className="font-semibold text-amber-900 dark:text-amber-100">
                          Too many sign-in attempts
                        </p>
                      )}
                      {errorType === 'network' && (
                        <p className="font-semibold text-amber-900 dark:text-amber-100">
                          Connection issue
                        </p>
                      )}
                      {errorType === 'suspended' && (
                        <p className="font-semibold text-rose-900 dark:text-rose-100">
                          Account suspended
                        </p>
                      )}
                      <p className="leading-snug">{error}</p>
                      {isLocked && waitTimeLabel && (
                        <p className="text-xs font-medium text-amber-900/85 dark:text-amber-200/90">
                          Try again in approximately {waitTimeLabel}.
                        </p>
                      )}
                      {isLocked && (
                        <Link
                          to="/forgot-password"
                          className="inline-block pt-0.5 text-xs font-semibold text-amber-800 dark:text-amber-300 underline underline-offset-2"
                        >
                          Reset your password instead
                        </Link>
                      )}
                    </div>
                  </div>
                )}

                <Input
                  id="login-email"
                  name="email"
                  type="email"
                  label="Email address"
                  icon={Mail}
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    clearErrorState();
                  }}
                  placeholder="you@college.edu"
                />

                <div className="w-full">
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Password
                    </label>
                    <Link
                      to="/forgot-password"
                      className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors"
                    >
                      Forgot password?
                    </Link>
                  </div>

                  <div className="relative">
                    <div className="pointer-events-none absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 dark:text-slate-500">
                      <Lock className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <input
                      id="login-password"
                      name="password"
                      type="password"
                      required
                      autoComplete="current-password"
                      spellCheck={false}
                      autoCapitalize="none"
                      autoCorrect="off"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        clearErrorState();
                      }}
                      placeholder="Enter your password"
                      className="block w-full rounded-lg border border-slate-300 dark:border-slate-700 py-2 pl-10 pr-3.5 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:border-indigo-500 dark:focus:border-indigo-400 focus:ring-indigo-500/25 dark:focus:ring-indigo-400/25 transition-colors duration-150"
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  loading={isSubmitting}
                  className="w-full py-2.5"
                >
                  {isSubmitting ? 'Signing in...' : 'Sign in'}
                  {!isSubmitting && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
                </Button>
              </form>

              <p className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 text-center text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                New to Campus Nexus?{' '}
                <Link
                  to="/signup"
                  className="font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors"
                >
                  Create an account
                </Link>
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Compact Footer */}
      <footer className="relative z-10 w-full max-w-5xl mx-auto px-5 sm:px-6 py-2.5 text-center lg:text-left">
        <p className="text-[11px] text-[#FAF8F5]/60">
          Campus Nexus &middot; Institutional Student &amp; Alumni Network
        </p>
      </footer>
    </div>
  );
};

export default Login;
