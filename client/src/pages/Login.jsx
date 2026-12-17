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
    <div className="relative min-h-screen flex flex-col overflow-x-hidden">
      {/* Full-Bleed Golden Hour Campus Photograph Background */}
      <div className="fixed inset-0 -z-10 bg-[#141311]">
        <img
          src="/assets/campus-hero-bg.jpg"
          alt=""
          aria-hidden="true"
          className="w-full h-full object-cover object-center select-none"
          loading="eager"
        />
        <div
          className="absolute inset-0 bg-gradient-to-br from-[#141311]/70 via-[#141311]/45 to-[#141311]/70 dark:from-[#141311]/82 dark:via-[#141311]/68 dark:to-[#141311]/86 transition-colors duration-300"
          aria-hidden="true"
        />
      </div>

      {/* Floating Header */}
      <header className="relative z-10 w-full max-w-6xl mx-auto flex items-center justify-between px-5 sm:px-8 py-5">
        <Link
          to="/login"
          className="inline-flex items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAF8F5]/70 rounded-xl"
        >
          <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center shadow-md ring-1 ring-[#FAF8F5]/20">
            <GraduationCap className="w-5 h-5 text-[#FAF8F5]" aria-hidden="true" />
          </div>
          <div className="leading-tight">
            <span className="block text-[15px] font-semibold tracking-tight text-[#FAF8F5] drop-shadow-sm">
              Campus Nexus
            </span>
            <span className="block text-[11px] font-medium tracking-wide text-[#FAF8F5]/80">
              Institutional Network
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="p-2.5 rounded-xl bg-[#141311]/45 hover:bg-[#141311]/65 text-[#FAF8F5] border border-[#FAF8F5]/20 backdrop-blur-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAF8F5]/70"
          >
            {isDark ? (
              <Sun className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          <Link
            to="/signup"
            className="px-4 py-2 rounded-xl text-sm font-medium text-[#FAF8F5] bg-[#141311]/45 hover:bg-[#141311]/65 border border-[#FAF8F5]/20 backdrop-blur-md transition-colors"
          >
            Create account
          </Link>
        </div>
      </header>

      {/* Main Hero & Floating Sign-In Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-5 sm:px-8 py-6 sm:py-10">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Floating Editorial Copy Over Full-Bleed Campus */}
          <div className="hidden lg:block lg:col-span-6 space-y-5 text-[#FAF8F5]">
            <div className="inline-flex items-center gap-2.5 px-3 py-1 rounded-full bg-[#141311]/45 border border-[#FAF8F5]/20 backdrop-blur-md">
              <span className="w-2 h-2 rounded-full bg-indigo-500" aria-hidden="true" />
              <span className="text-xs font-medium tracking-wide text-[#FAF8F5]/95">
                Official Alumni &amp; Student Community
              </span>
            </div>

            <h1 className="font-editorial text-4xl xl:text-[46px] font-medium leading-[1.12] tracking-[-0.02em] text-[#FAF8F5] drop-shadow-sm">
              Where graduates guide the next generation.
            </h1>

            <p className="text-[15px] leading-relaxed text-[#FAF8F5]/85 max-w-md drop-shadow-sm">
              Connect with verified alumni mentors, apply to campus placement drives, and grow together across every stage of your career.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              {['Verified Mentors', 'Campus Placements', 'Alumni Referrals'].map((tag) => (
                <span
                  key={tag}
                  className="px-3.5 py-1.5 rounded-full text-xs font-medium text-[#FAF8F5]/90 bg-[#141311]/40 border border-[#FAF8F5]/15 backdrop-blur-sm"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>

          {/* Right Floating Sign-In Card */}
          <div className="lg:col-span-6 w-full max-w-[440px] mx-auto lg:ml-auto lg:mr-0">
            <div className="rounded-2xl bg-[#FAF8F5]/[0.96] dark:bg-[#1A1815]/[0.94] backdrop-blur-md border border-white/70 dark:border-slate-700/80 shadow-[0_24px_60px_-15px_rgba(20,19,17,0.5)] p-7 sm:p-9">
              <div className="space-y-1.5 mb-6">
                <h2 className="font-editorial text-3xl font-medium tracking-[-0.02em] text-slate-900 dark:text-slate-50">
                  Welcome back
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Sign in with your institutional or registered email.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                {error && (
                  <div
                    role="alert"
                    className={`flex items-start gap-2.5 p-3.5 rounded-xl border text-sm ${
                      isLocked
                        ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/70 text-amber-800 dark:text-amber-200'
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
                  variant="primary"
                  size="lg"
                  loading={isSubmitting}
                  className="w-full"
                >
                  {isSubmitting ? 'Signing in...' : 'Sign in'}
                  {!isSubmitting && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
                </Button>
              </form>

              <p className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 text-center text-sm text-slate-600 dark:text-slate-400">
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

      {/* Subtle Footer */}
      <footer className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-8 py-4 text-center lg:text-left">
        <p className="text-xs text-[#FAF8F5]/70">
          Campus Nexus &middot; Institutional Student &amp; Alumni Network
        </p>
      </footer>
    </div>
  );
};

export default Login;
