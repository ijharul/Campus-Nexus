import { useState, useEffect, useContext, useCallback, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Mail,
  Lock,
  User,
  Building2,
  GraduationCap,
  MapPin,
  Globe,
  Sun,
  Moon,
  ArrowRight,
  AlertCircle,
  ChevronDown,
  RefreshCw,
} from 'lucide-react';
import api from '../services/api';
import { ThemeContext } from '../contexts/ThemeContext';
import { safeHref } from '../utils/sanitizeUrl';
import { evaluatePassword } from '../utils/passwordPolicy';
import { extractApiError } from '../utils/apiError';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import PasswordStrengthMeter from '../components/ui/PasswordStrengthMeter';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MIN_BATCH_YEAR = 1950;
const MAX_BATCH_YEAR = 2035;

const Signup = () => {
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'student',
    batch: '',
    collegeId: '',
    pendingCollege: '',
    pendingCollegeAddress: '',
    pendingCollegeWebsite: '',
  });

  const [colleges, setColleges] = useState([]);
  const [loadingColleges, setLoadingColleges] = useState(true);
  const [collegesError, setCollegesError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const alertRef = useRef(null);
  const isMountedRef = useRef(true);
  const { isDark, toggleTheme } = useContext(ThemeContext);
  const navigate = useNavigate();

  const reportSignupError = useCallback((message) => {
    setError(message);
    toast.error(message, { id: 'auth-signup-error' });
    requestAnimationFrame(() => {
      alertRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }, []);

  const fetchColleges = useCallback(async (signal) => {
    setLoadingColleges(true);
    setCollegesError('');
    try {
      const res = await api.get('/colleges', signal ? { signal } : undefined);
      if (!isMountedRef.current) return;
      if (!Array.isArray(res.data)) {
        const msg = 'Unable to load colleges right now.';
        setColleges([]);
        setCollegesError(msg);
        toast.error(msg, { id: 'signup-colleges-error' });
        return;
      }
      setColleges(res.data);
    } catch (err) {
      if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') return;
      if (!isMountedRef.current) return;
      const msg = extractApiError(err, 'Unable to load colleges right now.').message;
      setColleges([]);
      setCollegesError(msg);
      toast.error(msg, { id: 'signup-colleges-error' });
    } finally {
      if (isMountedRef.current && !signal?.aborted) {
        setLoadingColleges(false);
      }
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    const controller = new AbortController();
    fetchColleges(controller.signal);
    return () => {
      isMountedRef.current = false;
      controller.abort();
    };
  }, [fetchColleges]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      if (name === 'collegeId' && value !== 'other') {
        next.pendingCollege = '';
        next.pendingCollegeAddress = '';
        next.pendingCollegeWebsite = '';
      }
      return next;
    });
    if (error) setError('');
  };

  const handleRoleChange = (nextRole) => {
    setForm((prev) => ({
      ...prev,
      role: nextRole,
      batch: nextRole === 'student' ? '' : prev.batch,
    }));
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedName = form.name.trim();
    const trimmedEmail = form.email.trim();
    const trimmedPendingCollege = form.pendingCollege.trim();
    const trimmedPendingAddress = form.pendingCollegeAddress.trim();
    const trimmedPendingWebsite = form.pendingCollegeWebsite.trim();

    if (!trimmedName) {
      reportSignupError('Please enter your full name.');
      return;
    }

    if (trimmedName.length > 100) {
      reportSignupError('Name must be 100 characters or fewer.');
      return;
    }

    if (!EMAIL_REGEX.test(trimmedEmail)) {
      reportSignupError('Please enter a valid email address.');
      return;
    }

    if (!form.collegeId) {
      reportSignupError('Please select your college or choose "+ Add new college".');
      return;
    }

    if (form.collegeId === 'other') {
      if (!trimmedPendingCollege) {
        reportSignupError('Please enter your college name.');
        return;
      }
      if (!trimmedPendingAddress) {
        reportSignupError('Please enter your college city or address.');
        return;
      }
      if (trimmedPendingWebsite && !safeHref(trimmedPendingWebsite)) {
        reportSignupError(
          'Please include http:// or https:// in the college website (e.g., https://college.edu).'
        );
        return;
      }
    }

    if (form.role === 'alumni') {
      const batchYear = Number(form.batch);
      if (
        !form.batch ||
        !Number.isInteger(batchYear) ||
        batchYear < MIN_BATCH_YEAR ||
        batchYear > MAX_BATCH_YEAR
      ) {
        reportSignupError(
          `Please enter a valid graduation year between ${MIN_BATCH_YEAR} and ${MAX_BATCH_YEAR}.`
        );
        return;
      }
    }

    const passwordCheck = evaluatePassword(form.password);
    if (!passwordCheck.isValid) {
      reportSignupError(passwordCheck.message);
      return;
    }

    if (form.password !== form.confirmPassword) {
      reportSignupError('Passwords do not match.');
      return;
    }

    const payload = {
      name: trimmedName,
      email: trimmedEmail,
      password: form.password,
      role: form.role,
      collegeId: form.collegeId,
    };

    if (form.role === 'alumni') {
      payload.batch = Number(form.batch);
    }

    if (form.collegeId === 'other') {
      payload.pendingCollege = trimmedPendingCollege;
      payload.pendingCollegeAddress = trimmedPendingAddress;
      if (trimmedPendingWebsite) {
        payload.pendingCollegeWebsite = trimmedPendingWebsite;
      }
    }

    setIsSubmitting(true);
    try {
      const res = await api.post('/auth/signup', payload);
      if (res.data && typeof res.data === 'object' && res.data._id) {
        const isPendingCollege =
          Boolean(res.data?.collegeRequestPending) || form.collegeId === 'other';
        toast.success(
          isPendingCollege
            ? 'Account created and college onboarding request submitted. Please sign in.'
            : 'Account created successfully! Please sign in.'
        );
        navigate('/login', { replace: true });
      } else {
        reportSignupError(
          'Unexpected response from server. Registration could not be verified — please try again.'
        );
      }
    } catch (err) {
      const parsed = extractApiError(
        err,
        'Registration failed. Please review your details and try again.'
      );
      reportSignupError(parsed.message);
    } finally {
      setIsSubmitting(false);
    }
  };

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
            to="/login"
            className="px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium text-[#FAF8F5] bg-[#141311]/50 hover:bg-[#141311]/70 border border-[#FAF8F5]/15 backdrop-blur-md transition-colors"
          >
            Sign in
          </Link>
        </div>
      </header>

      {/* Main Tightly Fitted Content */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-5 sm:px-6 py-2">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Floating Editorial Copy */}
          <div className="hidden lg:block lg:col-span-5 space-y-4 text-[#FAF8F5]">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#141311]/55 border border-[#FAF8F5]/15 backdrop-blur-md">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" aria-hidden="true" />
              <span className="text-xs font-medium tracking-wide text-[#FAF8F5]/90">
                {form.role === 'alumni' ? 'Alumni Registration' : 'Student Registration'}
              </span>
            </div>

            <h1 className="font-editorial text-4xl xl:text-[42px] font-medium leading-[1.14] tracking-[-0.02em] text-[#FAF8F5]">
              A lifelong network built around your campus.
            </h1>

            <p className="text-sm leading-relaxed text-[#FAF8F5]/80">
              Create your verified institutional profile to connect with mentors, explore placement drives, and support your campus community.
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-2">
              {['Verified Network', 'Direct Messaging', 'Career Growth'].map((tag) => (
                <span
                  key={tag}
                  className="px-3 py-1 rounded-full text-xs font-medium text-[#FAF8F5]/85 bg-[#141311]/45 border border-[#FAF8F5]/15"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>

          {/* Right Compact Floating Registration Card */}
          <div className="lg:col-span-7 w-full max-w-[465px] mx-auto lg:ml-auto lg:mr-0">
            <div className="rounded-2xl bg-[#FAF8F5]/[0.97] dark:bg-[#1C1A17]/[0.96] backdrop-blur-md border border-white/75 dark:border-slate-800 shadow-[0_20px_50px_-15px_rgba(20,19,17,0.55)] p-5 sm:p-6">
              <div className="space-y-0.5 mb-4">
                <h2 className="font-editorial text-[26px] leading-tight font-medium tracking-[-0.02em] text-slate-900 dark:text-slate-50">
                  Create your account
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                  Choose your role and institution to get started.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3" noValidate>
                {error && (
                  <div
                    ref={alertRef}
                    tabIndex={-1}
                    role="alert"
                    className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-xs sm:text-sm text-rose-700 dark:text-rose-300 outline-none"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                )}

                {/* Compact Role Selector */}
                <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => handleRoleChange('student')}
                    aria-pressed={form.role === 'student'}
                    className={`flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-md text-xs sm:text-sm font-medium transition-colors ${
                      form.role === 'student'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <GraduationCap className="w-4 h-4" aria-hidden="true" />
                    Student
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRoleChange('alumni')}
                    aria-pressed={form.role === 'alumni'}
                    className={`flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-md text-xs sm:text-sm font-medium transition-colors ${
                      form.role === 'alumni'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <Building2 className="w-4 h-4" aria-hidden="true" />
                    Alumni
                  </button>
                </div>

                {/* Name & Email */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    id="signup-name"
                    name="name"
                    type="text"
                    label="Full name"
                    icon={User}
                    required
                    autoComplete="name"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="Aarav Sharma"
                  />

                  <Input
                    id="signup-email"
                    name="email"
                    type="email"
                    label="Email address"
                    icon={Mail}
                    required
                    autoComplete="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder="you@college.edu"
                  />
                </div>

                {/* College & Optional Batch */}
                <div className={form.role === 'alumni' ? 'grid grid-cols-1 sm:grid-cols-3 gap-3' : ''}>
                  <div className={form.role === 'alumni' ? 'sm:col-span-2' : ''}>
                    <label
                      htmlFor="signup-college"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      College / Institution
                    </label>
                    <div className="relative">
                      <div className="pointer-events-none absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 dark:text-slate-500">
                        <Building2 className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <select
                        id="signup-college"
                        name="collegeId"
                        required
                        value={form.collegeId}
                        onChange={handleChange}
                        disabled={loadingColleges}
                        className="block w-full appearance-none rounded-lg border border-slate-300 dark:border-slate-700 py-2 pl-10 pr-8 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:border-indigo-500 dark:focus:border-indigo-400 focus:ring-indigo-500/25 dark:focus:ring-indigo-400/25 disabled:opacity-60 transition-colors"
                      >
                        <option value="">
                          {loadingColleges ? 'Loading institutions...' : 'Select your college'}
                        </option>
                        {colleges.map((c) => (
                          <option key={c._id} value={c._id}>
                            {c.name}
                          </option>
                        ))}
                        <option value="other">+ Add new college</option>
                      </select>
                      <div className="pointer-events-none absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 dark:text-slate-500">
                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      </div>
                    </div>
                    {collegesError && (
                      <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 px-2.5 py-1.5 text-xs text-amber-800 dark:text-amber-200">
                        <span className="leading-snug">{collegesError}</span>
                        <button
                          type="button"
                          onClick={() => fetchColleges()}
                          disabled={loadingColleges}
                          className="inline-flex items-center gap-1 shrink-0 font-semibold text-amber-900 dark:text-amber-100 hover:underline disabled:opacity-50"
                        >
                          <RefreshCw
                            className={`w-3 h-3 ${loadingColleges ? 'animate-spin' : ''}`}
                            aria-hidden="true"
                          />
                          Retry
                        </button>
                      </div>
                    )}
                  </div>

                  {form.role === 'alumni' && (
                    <Input
                      id="signup-batch"
                      name="batch"
                      type="number"
                      label="Batch year"
                      required
                      min={MIN_BATCH_YEAR}
                      max={MAX_BATCH_YEAR}
                      value={form.batch}
                      onChange={handleChange}
                      placeholder="2022"
                    />
                  )}
                </div>

                {/* New College Details */}
                {form.collegeId === 'other' && (
                  <div className="p-3 rounded-xl bg-slate-100/70 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-2.5">
                    <Input
                      id="signup-pending-college"
                      name="pendingCollege"
                      type="text"
                      label="Institution name"
                      icon={Building2}
                      required
                      value={form.pendingCollege}
                      onChange={handleChange}
                      placeholder="e.g., National Institute of Technology"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <Input
                        id="signup-pending-address"
                        name="pendingCollegeAddress"
                        type="text"
                        label="City / Address"
                        icon={MapPin}
                        required
                        value={form.pendingCollegeAddress}
                        onChange={handleChange}
                        placeholder="Bengaluru, India"
                      />
                      <Input
                        id="signup-pending-website"
                        name="pendingCollegeWebsite"
                        type="url"
                        label="Website (optional)"
                        icon={Globe}
                        value={form.pendingCollegeWebsite}
                        onChange={handleChange}
                        placeholder="https://college.edu"
                      />
                    </div>
                  </div>
                )}

                {/* Password Fields (Strictly Masked — Zero Reveal Toggles) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="w-full">
                    <label
                      htmlFor="signup-password"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <div className="pointer-events-none absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 dark:text-slate-500">
                        <Lock className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <input
                        id="signup-password"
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
                        onChange={handleChange}
                        placeholder="Min. 8 chars, mixed"
                        className="block w-full rounded-lg border border-slate-300 dark:border-slate-700 py-2 pl-10 pr-3 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:border-indigo-500 dark:focus:border-indigo-400 focus:ring-indigo-500/25 dark:focus:ring-indigo-400/25 transition-colors duration-150"
                      />
                    </div>
                  </div>

                  <div className="w-full">
                    <label
                      htmlFor="signup-confirm-password"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Confirm password
                    </label>
                    <div className="relative">
                      <div className="pointer-events-none absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 dark:text-slate-500">
                        <Lock className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <input
                        id="signup-confirm-password"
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
                        onChange={handleChange}
                        placeholder="Re-enter password"
                        className="block w-full rounded-lg border border-slate-300 dark:border-slate-700 py-2 pl-10 pr-3 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:border-indigo-500 dark:focus:border-indigo-400 focus:ring-indigo-500/25 dark:focus:ring-indigo-400/25 transition-colors duration-150"
                      />
                    </div>
                  </div>
                </div>

                <PasswordStrengthMeter password={form.password} />

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  loading={isSubmitting}
                  className="w-full py-2.5"
                >
                  {isSubmitting ? 'Creating account...' : 'Create account'}
                  {!isSubmitting && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
                </Button>
              </form>

              <p className="mt-4 pt-3.5 border-t border-slate-200 dark:border-slate-800 text-center text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                Already have an account?{' '}
                <Link
                  to="/login"
                  className="font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors"
                >
                  Sign in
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

export default Signup;
