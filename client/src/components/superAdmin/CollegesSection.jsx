import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Building2,
  Plus,
  X,
  Search,
  MapPin,
  Globe,
  User,
  Mail,
  Lock,
  Eye,
  PencilLine,
  UserCog,
  Trash2,
  UserPlus,
  AlertCircle,
} from 'lucide-react';
import api from '../../services/api';
import { getInitials } from '../../utils/sanitizeUrl';
import { evaluatePassword } from '../../utils/passwordPolicy';
import PageHeader from '../ui/PageHeader';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from '../ui/Card';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Badge from '../ui/Badge';
import EmptyState from '../ui/EmptyState';
import PasswordStrengthMeter from '../ui/PasswordStrengthMeter';
import ConfirmModal from './ConfirmModal';
import AdminManagementModal from './AdminManagementModal';
import InstitutionViewModal from './InstitutionViewModal';

const INITIAL_FORM = {
  name: '',
  location: '',
  domain: '',
  adminType: 'none',
  adminName: '',
  adminEmail: '',
  adminPassword: '',
};

const CollegesSection = ({ colleges = [], error, onRefresh }) => {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [manageTarget, setManageTarget] = useState(null);
  const [viewTarget, setViewTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const safeColleges = useMemo(
    () => (Array.isArray(colleges) ? colleges : []),
    [colleges]
  );

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(INITIAL_FORM);
    setFormError('');
  };

  const openCreateForm = () => {
    setEditingId(null);
    setForm(INITIAL_FORM);
    setFormError('');
    setShowForm(true);
  };

  const openEditForm = (college) => {
    setEditingId(college._id);
    setForm({
      ...INITIAL_FORM,
      name: college.name || '',
      location: college.location || '',
      domain: college.domain || '',
    });
    setFormError('');
    setShowForm(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');

    const trimmedName = form.name.trim();
    const trimmedLocation = form.location.trim();
    const trimmedDomain = form.domain.trim();

    if (!trimmedName) {
      setFormError('Institution name is required.');
      return;
    }

    if (!editingId && form.adminType === 'create') {
      if (!form.adminName.trim()) {
        setFormError('Administrator name is required.');
        return;
      }
      if (!form.adminEmail.trim()) {
        setFormError('Administrator email is required.');
        return;
      }
      const passwordCheck = evaluatePassword(form.adminPassword);
      if (!passwordCheck.isValid) {
        setFormError(
          passwordCheck.message ||
            'Password must be 8–128 characters with uppercase, lowercase, number, and symbol.'
        );
        return;
      }
    }

    setBusy(true);
    try {
      if (editingId) {
        await api.put(`/colleges/${editingId}`, {
          name: trimmedName,
          location: trimmedLocation,
          domain: trimmedDomain,
        });
        toast.success('Institution details updated.');
      } else {
        const payload = {
          name: trimmedName,
          location: trimmedLocation,
          domain: trimmedDomain,
          adminType: form.adminType,
          ...(form.adminType === 'create'
            ? {
                adminData: {
                  name: form.adminName.trim(),
                  email: form.adminEmail.trim(),
                  password: form.adminPassword,
                },
              }
            : {}),
        };
        await api.post('/colleges', payload);
        toast.success(
          form.adminType === 'create'
            ? 'Institution and administrator registered.'
            : 'Institution registered successfully.'
        );
      }
      closeForm();
      await onRefresh?.();
    } catch (err) {
      const message =
        err.response?.data?.message || 'Failed to save institution.';
      setFormError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget?._id) return;

    const targetId = deleteTarget._id;
    const targetName = deleteTarget.name || 'Institution';
    setDeletingId(targetId);

    try {
      await api.delete(`/colleges/${targetId}`);
      toast.success(`"${targetName}" removed successfully.`);
      setDeleteTarget(null);
      await onRefresh?.();
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Failed to delete institution.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return safeColleges;
    return safeColleges.filter((c) => {
      const name = (c?.name || '').toLowerCase();
      const location = (c?.location || '').toLowerCase();
      const domain = (c?.domain || '').toLowerCase();
      return (
        name.includes(query) ||
        location.includes(query) ||
        domain.includes(query)
      );
    });
  }, [safeColleges, search]);

  const adminPasswordEval = useMemo(
    () => evaluatePassword(form.adminPassword),
    [form.adminPassword]
  );
  const showPasswordError =
    !editingId &&
    form.adminType === 'create' &&
    form.adminPassword.length > 0 &&
    !adminPasswordEval.isValid;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Partner Institutions"
        description="Register, edit, and assign administrators for colleges across the Campus Nexus network."
        badge={`${safeColleges.length} ${safeColleges.length === 1 ? 'Institution' : 'Institutions'}`}
        actions={
          showForm ? (
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => !busy && closeForm()}
            >
              <X className="w-4 h-4" aria-hidden="true" />
              Cancel
            </Button>
          ) : (
            <Button variant="primary" onClick={openCreateForm}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add Institution
            </Button>
          )
        }
      />

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-sm text-rose-700 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onRefresh?.()}
          >
            Retry
          </Button>
        </div>
      )}

      {showForm && (
        <Card className="animate-in slide-in-from-bottom-4">
          <CardHeader>
            <CardTitle>
              {editingId ? 'Edit Institution' : 'Add Partner Institution'}
            </CardTitle>
            <CardDescription>
              {editingId
                ? 'Update institutional profile details. Use the administrator menu to assign or replace an admin.'
                : 'Enter campus details and optionally provision a primary administrator account.'}
            </CardDescription>
          </CardHeader>

          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-6">
              {formError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs font-medium text-rose-700 dark:text-rose-300"
                >
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Input
                  label="Institution Name *"
                  icon={Building2}
                  required
                  disabled={busy}
                  value={form.name}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="e.g. National Institute of Technology"
                />
                <Input
                  label="Location"
                  icon={MapPin}
                  disabled={busy}
                  value={form.location}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, location: e.target.value }))
                  }
                  placeholder="e.g. Bengaluru, Karnataka"
                />
                <Input
                  label="Official Domain"
                  icon={Globe}
                  disabled={busy}
                  value={form.domain}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, domain: e.target.value }))
                  }
                  placeholder="e.g. nit.edu.in"
                />
              </div>

              {!editingId && (
                <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Administrator Setup
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Choose whether to create an institution administrator now
                        or assign one later.
                      </p>
                    </div>

                    <div
                      className="tab-switcher"
                      role="group"
                      aria-label="Administrator setup option"
                    >
                      <button
                        type="button"
                        disabled={busy}
                        aria-pressed={form.adminType === 'none'}
                        onClick={() =>
                          setForm((prev) => ({ ...prev, adminType: 'none' }))
                        }
                        className={`tab-btn ${
                          form.adminType === 'none'
                            ? 'tab-btn-active'
                            : 'tab-btn-inactive'
                        }`}
                      >
                        Add admin later
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        aria-pressed={form.adminType === 'create'}
                        onClick={() =>
                          setForm((prev) => ({ ...prev, adminType: 'create' }))
                        }
                        className={`tab-btn ${
                          form.adminType === 'create'
                            ? 'tab-btn-active'
                            : 'tab-btn-inactive'
                        }`}
                      >
                        Create administrator now
                      </button>
                    </div>
                  </div>

                  {form.adminType === 'create' && (
                    <div className="space-y-4 pt-1">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <Input
                          label="Administrator Name *"
                          icon={User}
                          required
                          disabled={busy}
                          value={form.adminName}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              adminName: e.target.value,
                            }))
                          }
                          placeholder="Full name"
                        />
                        <Input
                          label="Administrator Email *"
                          icon={Mail}
                          type="email"
                          required
                          disabled={busy}
                          value={form.adminEmail}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              adminEmail: e.target.value,
                            }))
                          }
                          placeholder="admin@institution.edu"
                        />
                        <Input
                          label="Temporary Password *"
                          icon={Lock}
                          type="password"
                          required
                          minLength={8}
                          maxLength={128}
                          autoComplete="new-password"
                          spellCheck={false}
                          autoCapitalize="none"
                          autoCorrect="off"
                          disabled={busy}
                          value={form.adminPassword}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              adminPassword: e.target.value,
                            }))
                          }
                          placeholder="Create a strong password"
                          hint="8–128 chars: upper, lower, number & symbol"
                          error={
                            showPasswordError
                              ? adminPasswordEval.message
                              : undefined
                          }
                        />
                      </div>
                      <PasswordStrengthMeter password={form.adminPassword} />
                    </div>
                  )}
                </div>
              )}
            </CardContent>

            <CardFooter className="flex items-center justify-end gap-2.5">
              <Button variant="secondary" disabled={busy} onClick={closeForm}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={busy}>
                {editingId ? 'Save Changes' : 'Register Institution'}
              </Button>
            </CardFooter>
          </form>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="w-full sm:max-w-sm">
            <Input
              icon={Search}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, location, or domain..."
              aria-label="Search institutions"
            />
          </div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
            Showing {filtered.length} of {safeColleges.length}{' '}
            {safeColleges.length === 1 ? 'institution' : 'institutions'}
          </p>
        </div>

        {filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Building2}
              title={
                safeColleges.length === 0
                  ? 'No institutions registered'
                  : 'No matching institutions'
              }
              description={
                safeColleges.length === 0
                  ? 'Add your first partner institution to begin onboarding campus administrators and members.'
                  : 'Try adjusting your search query to find an institution.'
              }
              action={
                safeColleges.length === 0 ? (
                  <Button variant="primary" size="sm" onClick={openCreateForm}>
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    Add Institution
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setSearch('')}
                  >
                    Clear Search
                  </Button>
                )
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800">
                  <th className="px-6 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Institution
                  </th>
                  <th className="px-6 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Location
                  </th>
                  <th className="px-6 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Domain
                  </th>
                  <th className="px-6 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Administrator
                  </th>
                  <th className="px-6 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {filtered.map((c) => {
                  const adminObj =
                    c.adminId && typeof c.adminId === 'object'
                      ? c.adminId
                      : null;
                  const hasAdmin = Boolean(c.adminId);
                  const isDeleting = deletingId === c._id;

                  return (
                    <tr
                      key={c._id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center text-xs font-bold shrink-0">
                            {getInitials(c.name)}
                          </div>
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => setViewTarget(c)}
                              className="text-left font-semibold text-slate-900 dark:text-slate-100 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors truncate block max-w-[240px]"
                            >
                              {c.name || 'Unnamed Institution'}
                            </button>
                            <p className="text-xs font-mono text-slate-400 dark:text-slate-500">
                              Ref: {String(c._id || '').slice(-8).toUpperCase()}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {c.location || '—'}
                      </td>

                      <td className="px-6 py-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {c.domain || '—'}
                      </td>

                      <td className="px-6 py-4">
                        {hasAdmin ? (
                          <div className="space-y-1">
                            <Badge tone="emerald">Assigned</Badge>
                            {adminObj && (
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate max-w-[180px]">
                                  {adminObj.name || 'College Admin'}
                                </p>
                                {adminObj.email && (
                                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[180px]">
                                    {adminObj.email}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="flex flex-col items-start gap-1.5">
                            <Badge tone="amber">Unassigned</Badge>
                            <button
                              type="button"
                              onClick={() => setManageTarget(c)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                            >
                              <UserPlus
                                className="w-3.5 h-3.5"
                                aria-hidden="true"
                              />
                              Assign Admin
                            </button>
                          </div>
                        )}
                      </td>

                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewTarget(c)}
                            title="View Insights"
                            aria-label={`View insights for ${c.name || 'institution'}`}
                            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors"
                          >
                            <Eye className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditForm(c)}
                            title="Edit Institution"
                            aria-label={`Edit ${c.name || 'institution'}`}
                            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors"
                          >
                            <PencilLine className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setManageTarget(c)}
                            title="Assign / Replace Admin"
                            aria-label="Assign / Replace Admin"
                            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:border-emerald-300 dark:hover:border-emerald-700 transition-colors"
                          >
                            <UserCog className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => setDeleteTarget(c)}
                            title="Delete Institution"
                            aria-label={`Delete ${c.name || 'institution'}`}
                            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-300 dark:hover:border-rose-700 transition-colors disabled:opacity-50"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {manageTarget && (
        <AdminManagementModal
          college={manageTarget}
          onClose={() => setManageTarget(null)}
          onRefresh={onRefresh}
        />
      )}

      {viewTarget && (
        <InstitutionViewModal
          college={viewTarget}
          onClose={() => setViewTarget(null)}
          onAssignAdmin={(targetCollege) => {
            setViewTarget(null);
            setManageTarget(targetCollege);
          }}
        />
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Institution"
        description={
          deleteTarget
            ? `Are you sure you want to permanently remove "${deleteTarget.name}"? Any associated administrator account will also be deleted, and linked members will be detached from this institution.`
            : ''
        }
        confirmLabel="Delete Institution"
        confirmVariant="danger"
        loading={Boolean(deleteTarget && deletingId === deleteTarget._id)}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!deletingId) {
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};

export default CollegesSection;
