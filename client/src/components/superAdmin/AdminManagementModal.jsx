import { useEffect, useId, useState } from 'react';
import toast from 'react-hot-toast';
import { UserCog, X, User, Mail, Lock, ShieldCheck, AlertCircle } from 'lucide-react';
import api from '../../services/api';
import { evaluatePassword } from '../../utils/passwordPolicy';
import Button from '../ui/Button';
import Input from '../ui/Input';
import PasswordStrengthMeter from '../ui/PasswordStrengthMeter';

const INITIAL_ADMIN_FORM = {
  name: '',
  email: '',
  password: '',
};

const AdminManagementModal = ({ college, onClose, onRefresh }) => {
  const titleId = useId();
  const [form, setForm] = useState(INITIAL_ADMIN_FORM);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState('');

  const collegeId = college?._id || null;

  useEffect(() => {
    setForm(INITIAL_ADMIN_FORM);
    setFormError('');
  }, [collegeId]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !loading) {
        onClose?.();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [loading, onClose]);

  if (!college) return null;

  const existingAdmin =
    college.adminId && typeof college.adminId === 'object' ? college.adminId : null;
  const hasExistingAdmin = Boolean(college.adminId);

  const handleBackdropClick = (event) => {
    if (!loading && event.target === event.currentTarget) {
      onClose?.();
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');

    const trimmedName = form.name.trim();
    const trimmedEmail = form.email.trim();

    if (!trimmedName) {
      setFormError('Administrator name is required.');
      return;
    }
    if (!trimmedEmail) {
      setFormError('Administrator email address is required.');
      return;
    }
    const passwordCheck = evaluatePassword(form.password);
    if (!passwordCheck.isValid) {
      setFormError(
        passwordCheck.message ||
          'Password must be 8–128 characters with uppercase, lowercase, number, and symbol.'
      );
      return;
    }

    setLoading(true);
    try {
      await api.post(`/colleges/${college._id}/create-admin`, {
        name: trimmedName,
        email: trimmedEmail,
        password: form.password,
      });
      toast.success(`Administrator assigned for ${college.name}.`);
      await onRefresh?.();
      onClose?.();
    } catch (err) {
      const message =
        err.response?.data?.message || 'Failed to assign administrator.';
      setFormError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const passwordEval = evaluatePassword(form.password);
  const showPasswordError = form.password.length > 0 && !passwordEval.isValid;

  return (
    <div
      onClick={handleBackdropClick}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden animate-in slide-in-from-bottom-4"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <UserCog className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3
                id={titleId}
                className="text-base font-semibold text-slate-900 dark:text-slate-50 truncate"
              >
                Assign / Replace Administrator
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {college.name}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => !loading && onClose?.()}
            disabled={loading}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="p-6 space-y-5">
            {hasExistingAdmin ? (
              <div className="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 flex items-start gap-3">
                <AlertCircle
                  className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                  Creating a new administrator will replace{' '}
                  <span className="font-semibold">
                    {existingAdmin?.name || 'the current administrator'}
                  </span>
                  {existingAdmin?.email ? ` (${existingAdmin.email})` : ''} as the
                  primary administrator for this institution.
                </p>
              </div>
            ) : (
              <div className="p-3.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900/60 flex items-start gap-3">
                <ShieldCheck
                  className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p className="text-xs text-indigo-900 dark:text-indigo-200 leading-relaxed">
                  Create a dedicated administrator account to manage members,
                  verifications, and placement drives for {college.name}.
                </p>
              </div>
            )}

            {formError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs font-medium text-rose-700 dark:text-rose-300"
              >
                {formError}
              </div>
            )}

            <div className="space-y-4">
              <Input
                label="Administrator Name"
                icon={User}
                required
                disabled={loading}
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="e.g. Priya Sharma"
              />

              <Input
                label="Email Address"
                icon={Mail}
                type="email"
                required
                disabled={loading}
                value={form.email}
                onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                placeholder="admin@institution.edu"
              />

              <Input
                label="Temporary Password"
                icon={Lock}
                type="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                spellCheck={false}
                autoCapitalize="none"
                autoCorrect="off"
                disabled={loading}
                value={form.password}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, password: e.target.value }))
                }
                placeholder="Create a strong temporary password"
                hint="8–128 chars: uppercase, lowercase, number & symbol"
                error={showPasswordError ? passwordEval.message : undefined}
              />

              <PasswordStrengthMeter password={form.password} />
            </div>
          </div>

          <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
            <Button
              variant="secondary"
              disabled={loading}
              onClick={() => onClose?.()}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={loading}>
              {hasExistingAdmin ? 'Replace Administrator' : 'Create Administrator'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AdminManagementModal;
