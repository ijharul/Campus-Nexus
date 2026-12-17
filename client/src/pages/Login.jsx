import { useState, useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Mail,
  Lock,
  Sun,
  Moon,
  GraduationCap,
  ShieldAlert,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import { AuthContext } from '../contexts/AuthContext';
import { ThemeContext } from '../contexts/ThemeContext';
import { getRoleHome } from '../components/ProtectedRoute';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';

const BrandLogo = () => (
  <Link
    to="/login"
    className="inline-flex items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg"
  >
    <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center shadow-sm">
      <GraduationCap className="w-5 h-5 text-[#FAF8F5]" aria-hidden="true" />
    </div>
    <span className="text-[15px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">
      Campus Nexus
    </span>
  </Link>
);

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [isLocked, setIsLocked] = useState(false);

  const { login } = useContext(AuthContext);
  const { isDark, toggleTheme } = useContext(ThemeContext);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLocked(false);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await login(trimmedEmail, password);
      if (result.success) {
        navigate(getRoleHome(result.user?.role), { replace: true });
      } else {
        const locked = result.status === 423 || Boolean(result.isLocked);
        setIsLocked(locked);
        setError(
          result.message ||
            (locked
              ? 'Your account is temporarily locked due to too many failed sign-in attempts. Please wait a few minutes and try again, or reset your password.'
              : 'Sign in failed. Please check your credentials.')
        );
      }
    } catch {
      setError('Unable to reach the server. Please check your connection and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-50 transition-colors duration-200">
      {/* Left Editorial Artwork Panel */}
      <aside className="hidden lg:flex lg:w-[48%] xl:w-[50%] lg:sticky lg:top-0 lg:h-screen p-4 xl:p-5 shrink-0">
        <div className="relative w-full h-full overflow-hidden rounded-[20px] border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between bg-[#141311]">
          <img
            src="/assets/campus-editorial.jpg"
            alt="Sunlit university campus courtyard"
            className="absolute inset-0 w-full h-full object-cover object-center select-none"
            loading="eager"
          />

          {/* Subtle top espresso gradient scrim */}
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-[#141311]/85 via-[#141311]/40 to-transparent"
            aria-hidden="true"
          />

          {/* Top Bar Over Artwork */}
          <div className="relative z-10 px-7 pt-7 xl:px-9 xl:pt-8">
            <Link
              to="/login"
              className="inline-flex items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded-xl"
            >
              <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center shadow-sm ring-1 ring-[#FAF8F5]/15">
                <GraduationCap className="w-5 h-5 text-[#FAF8F5]" aria-hidden="true" />
              </div>
              <div className="leading-tight">
                <span className="block text-[15px] font-semibold tracking-tight text-[#FAF8F5]">
                  Campus Nexus
                </span>
                <span className="block text-[11px] font-medium tracking-wide text-[#FAF8F5]/90">
                  Institutional Network
                </span>
              </div>
            </Link>
          </div>

          {/* Bottom Editorial Copy Over Espresso Scrim */}
          <div className="relative z-10 mt-auto bg-gradient-to-t from-[#141311]/[0.92] via-[#141311]/65 to-transparent pt-28 px-7 pb-7 xl:px-9 xl:pb-9">
            <div className="max-w-lg">
              <div className="inline-flex items-center gap-2.5 mb-3">
                <span className="h-0.5 w-5 rounded-full bg-indigo-500" aria-hidden="true" />
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F5C4AD]">
                  Alumni &amp; Student Network
                </span>
              </div>

              <p className="font-editorial text-3xl xl:text-[38px] leading-[1.15] font-medium tracking-[-0.02em] text-[#FAF8F5]">
                Where graduates guide the next generation.
              </p>

              <p className="mt-3 text-sm leading-relaxed text-[#E6E0D6]/90">
                Sign in to connect with verified alumni mentors, campus placement drives, and peer referrals.
              </p>

              <div className="border-t border-[#FAF8F5]/15 pt-4 mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium tracking-wide text-[#E6E0D6]/85">
                <span>Mentorship</span>
                <span className="text-indigo-400" aria-hidden="true">&middot;</span>
                <span>Referrals</span>
                <span className="text-indigo-400" aria-hidden="true">&middot;</span>
                <span>Placement Drives</span>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Right Minimal Focused Form Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="flex items-center justify-between px-5 sm:px-8 py-4 sm:py-5">
          <div className="lg:hidden">
            <BrandLogo />
          </div>
          <div className="hidden lg:block" />

          <div className="flex items-center gap-3">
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

            <Link
              to="/signup"
              className="text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors"
            >
              Create account
            </Link>
          </div>
        </header>

        {/* Centered Airy Form */}
        <main className="flex-1 flex items-center justify-center px-5 sm:px-8 py-6 sm:py-10">
          <div className="w-full max-w-[420px] space-y-6">
            {/* Compact Mobile Editorial Banner */}
            <div className="lg:hidden relative h-28 rounded-xl overflow-hidden border border-slate-200/80 dark:border-slate-800 shadow-sm bg-[#141311]">
              <img
                src="/assets/campus-editorial.jpg"
                alt="Sunlit university campus courtyard"
                className="absolute inset-0 w-full h-full object-cover object-center select-none"
                loading="eager"
              />
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#141311]/85 via-[#141311]/35 to-[#141311]/10"
                aria-hidden="true"
              />
              <div className="relative z-10 h-full flex flex-col justify-end p-4">
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F5C4AD]">
                  Alumni &amp; Student Network
                </span>
                <p className="font-editorial text-xl font-medium tracking-[-0.01em] text-[#FAF8F5] leading-tight">
                  Campus Nexus
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <h1 className="font-editorial text-3xl font-medium tracking-[-0.02em] text-slate-900 dark:text-slate-50 leading-tight">
                Welcome back
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Sign in with your institutional or registered email address.
              </p>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-6 sm:p-7 shadow-sm dark:shadow-[inset_0_1px_0_rgba(255,248,238,0.04)]">
              <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                {error && (
                  <div
                    role="alert"
                    className={`flex items-start gap-2.5 p-3.5 rounded-xl border text-sm ${
                      isLocked
                        ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/70 text-amber-800 dark:text-amber-200'
                        : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {isLocked ? (
                      <ShieldAlert
                        className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400"
                        aria-hidden="true"
                      />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    )}
                    <div className="space-y-1 min-w-0">
                      {isLocked && (
                        <p className="font-semibold text-amber-900 dark:text-amber-100">
                          Account temporarily locked
                        </p>
                      )}
                      <p className="leading-snug">{error}</p>
                      {isLocked && (
                        <Link
                          to="/forgot-password"
                          className="inline-block pt-0.5 text-xs font-semibold text-amber-800 dark:text-amber-300 underline underline-offset-2 hover:text-amber-950 dark:hover:text-amber-100 transition-colors"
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
                    if (isLocked) setIsLocked(false);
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
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="block w-full rounded-lg border border-slate-300 dark:border-slate-700 py-2.5 pl-10 pr-3.5 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:border-indigo-500 dark:focus:border-indigo-400 focus:ring-indigo-500/25 dark:focus:ring-indigo-400/25 transition-colors duration-150"
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  size="lg"
                  loading={isSubmitting}
                  className="w-full"
                >
                  {isSubmitting ? (
                    'Signing in...'
                  ) : (
                    <>
                      <span>Sign in</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </Button>
              </form>
            </div>

            <p className="text-center text-sm text-slate-600 dark:text-slate-400">
              New to Campus Nexus?{' '}
              <Link
                to="/signup"
                className="font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors"
              >
                Create an account
              </Link>
            </p>
          </div>
        </main>
      </div>
    </div>
  );
};

export default Login;
