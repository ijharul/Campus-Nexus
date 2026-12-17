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
        toast.success(
          form.collegeId === 'other'
            ? 'Account created and college onboarding request submitted. Please sign in.'
            : 'Account created successfully! Please sign in.'
        );
        navigate('/login', { replace: true });
      } else {
        setError('Registration could not be completed. Please try again.');
      }
    } catch (err) {
      setError(
        err.response?.data?.message || 'Registration failed. Please review your details and try again.'
      );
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
          className="absolute inset-0 bg-gradient-to-br from-[#141311]/72 via-[#141311]/48 to-[#141311]/74 dark:from-[#141311]/84 dark:via-[#141311]/70 dark:to-[#141311]/88 transition-colors duration-300"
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
            to="/login"
            className="px-4 py-2 rounded-xl text-sm font-medium text-[#FAF8F5] bg-[#141311]/45 hover:bg-[#141311]/65 border border-[#FAF8F5]/20 backdrop-blur-md transition-colors"
          >
            Sign in
          </Link>
        </div>
      </header>

      {/* Main Hero & Floating Registration Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-5 sm:px-8 py-4 sm:py-8">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Floating Editorial Copy */}
          <div className="hidden lg:block lg:col-span-5 space-y-5 text-[#FAF8F5]">
            <div className="inline-flex items-center gap-2.5 px-3 py-1 rounded-full bg-[#141311]/45 border border-[#FAF8F5]/20 backdrop-blur-md">
              <span className="w-2 h-2 rounded-full bg-indigo-500" aria-hidden="true" />
              <span className="text-xs font-medium tracking-wide text-[#FAF8F5]/95">
                {form.role === 'alumni' ? 'Alumni Registration' : 'Student Registration'}
              </span>
            </div>

            <h1 className="font-editorial text-4xl xl:text-[44px] font-medium leading-[1.12] tracking-[-0.02em] text-[#FAF8F5] drop-shadow-sm">
              A lifelong network built around your campus.
            </h1>

            <p className="text-[15px] leading-relaxed text-[#FAF8F5]/85 drop-shadow-sm">
              Create your verified institutional profile to connect with mentors, explore placement drives, and support your campus community.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              {['Verified Network', 'Direct Messaging', 'Career Growth'].map((tag) => (
                <span
                  key={tag}
                  className="px-3.5 py-1.5 rounded-full text-xs font-medium text-[#FAF8F5]/90 bg-[#141311]/40 border border-[#FAF8F5]/15 backdrop-blur-sm"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>

          {/* Right Floating Registration Card */}
          <div className="lg:col-span-7 w-full max-w-[490px] mx-auto lg:ml-auto lg:mr-0">
            <div className="rounded-2xl bg-[#FAF8F5]/[0.96] dark:bg-[#1A1815]/[0.94] backdrop-blur-md border border-white/70 dark:border-slate-700/80 shadow-[0_24px_60px_-15px_rgba(20,19,17,0.5)] p-6 sm:p-8">
              <div className="space-y-1 mb-5">
                <h2 className="font-editorial text-3xl font-medium tracking-[-0.02em] text-slate-900 dark:text-slate-50">
                  Create your account
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Select your role and institution to join your campus network.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-sm text-rose-700 dark:text-rose-300"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                )}

                {/* Role Selector */}
                <div>
                  <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    I am registering as
                  </span>
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => handleRoleChange('student')}
                      aria-pressed={form.role === 'student'}
                      className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-sm font-medium transition-colors ${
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
                      className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-sm font-medium transition-colors ${
                        form.role === 'alumni'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      <Building2 className="w-4 h-4" aria-hidden="true" />
                      Alumni
                    </button>
                  </div>
                </div>

                {/* Name & Email Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
                      style={{ WebkitAppearance: 'none', MozAppearance: 'none', appearance: 'none' }}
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
                  <div className="p-4 rounded-xl bg-slate-100/70 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-3">
                    <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Submit your institution details for administrator onboarding.
                    </p>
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
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        id="signup-pending-address"
                        name="pendingCollegeAddress"
                        type="text"
                        label="City / Address"
                        icon={MapPin}
                        required
                        value={form.pendingCollegeAddress}
                        onChange={handleChange}
                        placeholder="e.g., Bengaluru, India"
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

                {/* Alumni Graduation Year */}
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
                    placeholder="e.g., 2022"
                  />
                )}

                {/* Password Fields (Strictly Masked — Zero Reveal Toggles) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
                        className="block w-full rounded-lg border border-slate-300 dark:border-slate-700 py-2.5 pl-10 pr-3.5 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:border-indigo-500 dark:focus:border-indigo-400 focus:ring-indigo-500/25 dark:focus:ring-indigo-400/25 transition-colors duration-150"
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
                        className="block w-full rounded-lg border border-slate-300 dark:border-slate-700 py-2.5 pl-10 pr-3.5 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:border-indigo-500 dark:focus:border-indigo-400 focus:ring-indigo-500/25 dark:focus:ring-indigo-400/25 transition-colors duration-150"
                      />
                    </div>
                  </div>
                </div>

                <PasswordStrengthMeter password={form.password} />

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={isSubmitting}
                  className="w-full mt-1"
                >
                  {isSubmitting ? 'Creating account...' : 'Create account'}
                  {!isSubmitting && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
                </Button>
              </form>

              <p className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 text-center text-sm text-slate-600 dark:text-slate-400">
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

      {/* Subtle Footer */}
      <footer className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-8 py-4 text-center lg:text-left">
        <p className="text-xs text-[#FAF8F5]/70">
          Campus Nexus &middot; Institutional Student &amp; Alumni Network
        </p>
      </footer>
    </div>
  );
};

export default Signup;
