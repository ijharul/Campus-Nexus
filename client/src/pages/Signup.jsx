import { useState, useEffect, useContext } from 'react';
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
} from 'lucide-react';
import api from '../services/api';
import { ThemeContext } from '../contexts/ThemeContext';
import { safeHref } from '../utils/sanitizeUrl';
import { evaluatePassword } from '../utils/passwordPolicy';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import PasswordStrengthMeter from '../components/ui/PasswordStrengthMeter';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MIN_BATCH_YEAR = 1950;
const MAX_BATCH_YEAR = 2035;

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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const { isDark, toggleTheme } = useContext(ThemeContext);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    const fetchColleges = async () => {
      try {
        const res = await api.get('/colleges');
        if (active) {
          setColleges(Array.isArray(res.data) ? res.data : []);
        }
      } catch {
        if (active) {
          setColleges([]);
        }
      } finally {
        if (active) {
          setLoadingColleges(false);
        }
      }
    };

    fetchColleges();
    return () => {
      active = false;
    };
  }, []);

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
  };

  const handleRoleChange = (nextRole) => {
    setForm((prev) => ({
      ...prev,
      role: nextRole,
      batch: nextRole === 'student' ? '' : prev.batch,
    }));
    setError('');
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
      setError('Please enter your full name.');
      return;
    }

    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (!form.collegeId) {
      setError('Please select your college or choose "Add my college".');
      return;
    }

    if (form.collegeId === 'other') {
      if (!trimmedPendingCollege) {
        setError('Please enter your college name.');
        return;
      }
      if (!trimmedPendingAddress) {
        setError('Please enter your college city or address.');
        return;
      }
      if (trimmedPendingWebsite && !safeHref(trimmedPendingWebsite)) {
        setError('Please enter a valid college website starting with http:// or https://.');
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
        setError(
          `Please enter a valid graduation year between ${MIN_BATCH_YEAR} and ${MAX_BATCH_YEAR}.`
        );
        return;
      }
    }

    const passwordCheck = evaluatePassword(form.password);
    if (!passwordCheck.isValid) {
      setError(passwordCheck.message);
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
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
      if (res.status === 201 || res.data?._id) {
        toast.success('Account created successfully. Sign in to continue.');
        navigate('/login', { replace: true });
      } else {
        setError('Unexpected response from server. Please try again.');
      }
    } catch (err) {
      setError(
        err.response?.data?.message || 'Unable to create account. Please check your details.'
      );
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
                  Join Your Campus
                </span>
              </div>

              <p className="font-editorial text-3xl xl:text-[38px] leading-[1.15] font-medium tracking-[-0.02em] text-[#FAF8F5]">
                A lifelong network built around your campus.
              </p>

              <p className="mt-3 text-sm leading-relaxed text-[#E6E0D6]/90">
                Create your verified institutional profile to connect with mentors, peers, and career opportunities.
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
              to="/login"
              className="text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors"
            >
              Sign in
            </Link>
          </div>
        </header>

        {/* Centered Airy Form */}
        <main className="flex-1 flex items-center justify-center px-5 sm:px-8 py-5 sm:py-8">
          <div className="w-full max-w-[460px] space-y-5">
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
                  Join Your Campus
                </span>
                <p className="font-editorial text-xl font-medium tracking-[-0.01em] text-[#FAF8F5] leading-tight">
                  Campus Nexus
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <h1 className="font-editorial text-3xl font-medium tracking-[-0.02em] text-slate-900 dark:text-slate-50 leading-tight">
                Create your account
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Select your role and institution to join your campus network.
              </p>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-6 sm:p-7 shadow-sm dark:shadow-[inset_0_1px_0_rgba(255,248,238,0.04)] space-y-5">
              {/* Segmented Role Switcher */}
              <div>
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  I am registering as
                </span>
                <div
                  role="group"
                  aria-label="Account role"
                  className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800"
                >
                  <button
                    type="button"
                    aria-pressed={form.role === 'student'}
                    onClick={() => handleRoleChange('student')}
                    className={`flex items-center justify-center gap-2 py-2 px-3 text-sm font-medium rounded-lg transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                      form.role === 'student'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-700/80'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <GraduationCap className="w-4 h-4" aria-hidden="true" />
                    Student
                  </button>
                  <button
                    type="button"
                    aria-pressed={form.role === 'alumni'}
                    onClick={() => handleRoleChange('alumni')}
                    className={`flex items-center justify-center gap-2 py-2 px-3 text-sm font-medium rounded-lg transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                      form.role === 'alumni'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-700/80'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <Building2 className="w-4 h-4" aria-hidden="true" />
                    Alumni
                  </button>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 text-sm"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span className="leading-snug">{error}</span>
                  </div>
                )}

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

                {/* College Selection */}
                <div>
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
                      className="block w-full appearance-none rounded-lg border border-slate-300 dark:border-slate-700 py-2.5 pl-10 pr-9 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:border-indigo-500 dark:focus:border-indigo-400 focus:ring-indigo-500/25 dark:focus:ring-indigo-400/25 disabled:opacity-60 transition-colors"
                    >
                      <option value="">
                        {loadingColleges ? 'Loading institutions...' : 'Select your college'}
                      </option>
                      {colleges.map((c) => (
                        <option key={c._id} value={c._id}>
                          {c.name}
                        </option>
                      ))}
                      <option value="other">+ My college is not listed (Add new)</option>
                    </select>
                    <div className="pointer-events-none absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 dark:text-slate-500">
                      <ChevronDown className="h-4 w-4" aria-hidden="true" />
                    </div>
                  </div>
                </div>

                {/* New College Details */}
                {form.collegeId === 'other' && (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-3.5">
                    <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Provide your institution details so our team can onboard your college.
                    </p>
                    <Input
                      id="signup-pending-college"
                      name="pendingCollege"
                      type="text"
                      label="College name"
                      icon={Building2}
                      required
                      value={form.pendingCollege}
                      onChange={handleChange}
                      placeholder="e.g. National Institute of Technology"
                    />
                    <Input
                      id="signup-pending-address"
                      name="pendingCollegeAddress"
                      type="text"
                      label="City / Location"
                      icon={MapPin}
                      required
                      value={form.pendingCollegeAddress}
                      onChange={handleChange}
                      placeholder="e.g. Bengaluru, Karnataka"
                    />
                    <Input
                      id="signup-pending-website"
                      name="pendingCollegeWebsite"
                      type="url"
                      label="Official website (optional)"
                      icon={Globe}
                      value={form.pendingCollegeWebsite}
                      onChange={handleChange}
                      placeholder="https://www.college.edu"
                    />
                  </div>
                )}

                {/* Graduation Year (Alumni Only) */}
                {form.role === 'alumni' && (
                  <Input
                    id="signup-batch"
                    name="batch"
                    type="number"
                    label="Graduation year"
                    icon={GraduationCap}
                    required
                    min={MIN_BATCH_YEAR}
                    max={MAX_BATCH_YEAR}
                    value={form.batch}
                    onChange={handleChange}
                    placeholder="e.g. 2020"
                    hint={`Enter a graduation year between ${MIN_BATCH_YEAR} and ${MAX_BATCH_YEAR}.`}
                  />
                )}

                {/* Password */}
                <div>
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
                      placeholder="Create a strong password"
                      className="block w-full rounded-lg border border-slate-300 dark:border-slate-700 py-2.5 pl-10 pr-3.5 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:border-indigo-500 dark:focus:border-indigo-400 focus:ring-indigo-500/25 dark:focus:ring-indigo-400/25 transition-colors duration-150"
                    />
                  </div>

                  <PasswordStrengthMeter password={form.password} className="mt-2.5" />
                </div>

                {/* Confirm Password */}
                <div>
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
                      className="block w-full rounded-lg border border-slate-300 dark:border-slate-700 py-2.5 pl-10 pr-3.5 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:border-indigo-500 dark:focus:border-indigo-400 focus:ring-indigo-500/25 dark:focus:ring-indigo-400/25 transition-colors duration-150"
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  size="lg"
                  loading={isSubmitting}
                  className="w-full mt-1"
                >
                  {isSubmitting ? (
                    'Creating account...'
                  ) : (
                    <>
                      <span>Create account</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </Button>
              </form>
            </div>

            <p className="text-center text-sm text-slate-600 dark:text-slate-400">
              Already have an account?{' '}
              <Link
                to="/login"
                className="font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors"
              >
                Sign in
              </Link>
            </p>
          </div>
        </main>
      </div>
    </div>
  );
};

export default Signup;
