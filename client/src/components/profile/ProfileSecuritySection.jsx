import { useState, useContext } from 'react';
import toast from 'react-hot-toast';
import {
  ShieldCheck,
  Lock,
  AlertCircle,
  CheckCircle2,
  KeyRound,
} from 'lucide-react';
import api from '../../services/api';
import { AuthContext } from '../../contexts/AuthContext';
import { evaluatePassword } from '../../utils/passwordPolicy';
import Button from '../ui/Button';
import PasswordStrengthMeter from '../ui/PasswordStrengthMeter';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '../ui/Card';

const INITIAL_STATE = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
};

const ProfileSecuritySection = () => {
  const { updateSession } = useContext(AuthContext);

  const [form, setForm] = useState(INITIAL_STATE);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.currentPassword) {
      setError('Please enter your current password.');
      return;
    }

    const strength = evaluatePassword(form.newPassword);
    if (!strength.isValid) {
      setError(strength.message);
      return;
    }

    if (form.currentPassword === form.newPassword) {
      setError('Your new password must be different from your current password.');
      return;
    }

    if (form.newPassword !== form.confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await api.put('/auth/change-password', {
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });

      const nextToken = data?.token;
      const nextUser =
        data?.user && typeof data.user === 'object'
          ? data.user
          : data?._id
            ? data
            : undefined;

      if (nextToken || nextUser) {
        updateSession(nextToken, nextUser);
      }

      setForm(INITIAL_STATE);
      toast.success(
        data?.message ||
          'Password updated successfully. All other active sessions have been signed out.'
      );
    } catch (err) {
      const message =
        err.response?.data?.message ||
        'Unable to update password. Please verify your current password and try again.';
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  const passwordsMatch =
    form.confirmPassword.length > 0 && form.newPassword === form.confirmPassword;
  const passwordsMismatch =
    form.confirmPassword.length > 0 && form.newPassword !== form.confirmPassword;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/60 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <CardTitle>Password &amp; Account Security</CardTitle>
            <CardDescription>
              Update your password regularly. Changing your password signs out all other active sessions.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent>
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

          {/* Current Password */}
          <div>
            <label
              htmlFor="security-current-password"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Current password
            </label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 dark:text-slate-500">
                <Lock className="h-4 w-4" aria-hidden="true" />
              </div>
              <input
                id="security-current-password"
                name="currentPassword"
                type="password"
                required
                autoComplete="current-password"
                spellCheck={false}
                autoCapitalize="none"
                autoCorrect="off"
                value={form.currentPassword}
                onChange={handleChange}
                disabled={submitting}
                placeholder="Enter your current password"
                className="block w-full rounded-lg border border-slate-300 dark:border-slate-700 py-2.5 pl-10 pr-3.5 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:border-indigo-500 dark:focus:border-indigo-400 focus:ring-indigo-500/25 dark:focus:ring-indigo-400/25 disabled:opacity-60 transition-colors"
              />
            </div>
          </div>

          {/* New Password + Live Strength Meter */}
          <div>
            <label
              htmlFor="security-new-password"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              New password
            </label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 dark:text-slate-500">
                <Lock className="h-4 w-4" aria-hidden="true" />
              </div>
              <input
                id="security-new-password"
                name="newPassword"
                type="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                spellCheck={false}
                autoCapitalize="none"
                autoCorrect="off"
                value={form.newPassword}
                onChange={handleChange}
                disabled={submitting}
                placeholder="Create a strong new password"
                className="block w-full rounded-lg border border-slate-300 dark:border-slate-700 py-2.5 pl-10 pr-3.5 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:border-indigo-500 dark:focus:border-indigo-400 focus:ring-indigo-500/25 dark:focus:ring-indigo-400/25 disabled:opacity-60 transition-colors"
              />
            </div>

            <PasswordStrengthMeter password={form.newPassword} className="mt-2.5" />
          </div>

          {/* Confirm New Password */}
          <div>
            <label
              htmlFor="security-confirm-password"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Confirm new password
            </label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 dark:text-slate-500">
                <Lock className="h-4 w-4" aria-hidden="true" />
              </div>
              <input
                id="security-confirm-password"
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
                disabled={submitting}
                placeholder="Re-enter your new password"
                aria-invalid={passwordsMismatch ? 'true' : undefined}
                className={`block w-full rounded-lg border py-2.5 pl-10 pr-3.5 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 disabled:opacity-60 transition-colors ${
                  passwordsMismatch
                    ? 'border-rose-400 dark:border-rose-500 focus:border-rose-500 focus:ring-rose-500/25'
                    : 'border-slate-300 dark:border-slate-700 focus:border-indigo-500 dark:focus:border-indigo-400 focus:ring-indigo-500/25 dark:focus:ring-indigo-400/25'
                }`}
              />
            </div>

            {passwordsMismatch && (
              <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                Passwords do not match.
              </p>
            )}
            {passwordsMatch && (
              <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Passwords match.
              </p>
            )}
          </div>

          {/* Action Row */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Your current session stays active while all other signed-in devices are revoked.
            </p>
            <Button
              type="submit"
              loading={submitting}
              className="w-full sm:w-auto shrink-0"
            >
              {!submitting && <KeyRound className="w-4 h-4" aria-hidden="true" />}
              {submitting ? 'Updating password...' : 'Update Password'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
};

export default ProfileSecuritySection;
