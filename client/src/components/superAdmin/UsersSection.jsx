import { useContext, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Users,
  Search,
  UserX,
  UserCheck,
  Trash2,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { AuthContext } from '../../contexts/AuthContext';
import api from '../../services/api';
import { getInitials } from '../../utils/sanitizeUrl';
import PageHeader from '../ui/PageHeader';
import { Card } from '../ui/Card';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Badge from '../ui/Badge';
import EmptyState from '../ui/EmptyState';
import ConfirmModal from './ConfirmModal';

const ROLE_FILTERS = [
  { key: 'All', label: 'All Roles' },
  { key: 'student', label: 'Students' },
  { key: 'alumni', label: 'Alumni' },
  { key: 'collegeAdmin', label: 'College Admins' },
];

const ROLE_BADGE_MAP = {
  student: { label: 'Student', tone: 'sky' },
  alumni: { label: 'Alumni', tone: 'emerald' },
  collegeAdmin: { label: 'College Admin', tone: 'indigo' },
  superAdmin: { label: 'Super Admin', tone: 'amber' },
};

const UsersSection = ({ allUsers = [], currentUser, error, onRefresh }) => {
  const authContext = useContext(AuthContext);
  const activeUser = currentUser || authContext?.user || null;

  const [search, setSearch] = useState('');
  const [role, setRole] = useState('All');
  const [busyKey, setBusyKey] = useState(null);
  const [confirmState, setConfirmState] = useState(null);

  const safeUsers = useMemo(
    () => (Array.isArray(allUsers) ? allUsers : []),
    [allUsers]
  );

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return safeUsers.filter((u) => {
      if (role !== 'All' && u.role !== role) {
        return false;
      }
      if (!query) return true;

      const name = (u.name || '').toLowerCase();
      const email = (u.email || '').toLowerCase();
      const institution = (
        u.collegeId?.name ||
        u.pendingCollege ||
        ''
      ).toLowerCase();

      return (
        name.includes(query) ||
        email.includes(query) ||
        institution.includes(query)
      );
    });
  }, [safeUsers, search, role]);

  const closeConfirmModal = () => {
    if (busyKey) return;
    setConfirmState(null);
  };

  const handleConfirmAction = async () => {
    if (!confirmState?.user?._id) return;

    const { type, user: target } = confirmState;
    if (target.role === 'superAdmin' || target._id === activeUser?._id) {
      setConfirmState(null);
      return;
    }

    const actionKey = `${target._id}:${type}`;
    setBusyKey(actionKey);

    try {
      if (type === 'block') {
        await api.put(`/users/${target._id}/block`);
        toast.success(
          target.isBlocked
            ? `Access restored for ${target.name}.`
            : `Account suspended for ${target.name}.`
        );
      } else {
        await api.delete(`/users/${target._id}`);
        toast.success(`User "${target.name}" deleted.`);
      }

      setConfirmState(null);
      await onRefresh?.();
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          (type === 'block'
            ? 'Failed to update account status.'
            : 'Failed to delete user account.')
      );
    } finally {
      setBusyKey(null);
    }
  };

  const isConfirmLoading = Boolean(
    confirmState &&
      busyKey === `${confirmState.user?._id}:${confirmState.type}`
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="User Directory"
        description="Search accounts, review roles and subscription plans, and manage platform access."
        badge={`${safeUsers.length} ${safeUsers.length === 1 ? 'User' : 'Users'}`}
        actions={
          <div className="tab-switcher flex-wrap" role="tablist" aria-label="Filter users by role">
            {ROLE_FILTERS.map((item) => (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={role === item.key}
                onClick={() => setRole(item.key)}
                className={`tab-btn ${
                  role === item.key ? 'tab-btn-active' : 'tab-btn-inactive'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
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

      <Card className="overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="w-full sm:max-w-sm">
            <Input
              icon={Search}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, or institution..."
              aria-label="Search users"
            />
          </div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
            Showing {filtered.length} of {safeUsers.length}{' '}
            {safeUsers.length === 1 ? 'user' : 'users'}
          </p>
        </div>

        {filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title="No matching users"
              description="No user accounts match the current search and role filters."
              action={
                search.trim() || role !== 'All' ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setSearch('');
                      setRole('All');
                    }}
                  >
                    Reset Filters
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800">
                  <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    User
                  </th>
                  <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Role
                  </th>
                  <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Plan
                  </th>
                  <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Institution
                  </th>
                  <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Status
                  </th>
                  <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {filtered.map((u) => {
                  const roleMeta = ROLE_BADGE_MAP[u.role] || {
                    label: u.role || 'Member',
                    tone: 'slate',
                  };
                  const isProtected =
                    u.role === 'superAdmin' || u._id === activeUser?._id;
                  const blockBusy = busyKey === `${u._id}:block`;
                  const deleteBusy = busyKey === `${u._id}:delete`;
                  const planLabel =
                    u.planName && u.planName.toLowerCase() !== 'none'
                      ? u.planName
                      : 'None';

                  return (
                    <tr
                      key={u._id}
                      className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors ${
                        u.isBlocked ? 'opacity-70' : ''
                      }`}
                    >
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3 min-w-0">
                          {u.profilePicture ? (
                            <img
                              src={u.profilePicture}
                              alt={u.name || 'User avatar'}
                              className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center text-xs font-bold shrink-0">
                              {getInitials(u.name)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[200px]">
                              {u.name || 'Unnamed User'}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[200px]">
                              {u.email || '—'}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4 whitespace-nowrap">
                        <Badge tone={roleMeta.tone}>{roleMeta.label}</Badge>
                      </td>

                      <td className="px-4 py-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {planLabel}
                      </td>

                      <td className="px-4 py-4 text-slate-600 dark:text-slate-300">
                        <span className="block truncate max-w-[200px]">
                          {u.collegeId?.name || u.pendingCollege || 'Platform'}
                        </span>
                      </td>

                      <td className="px-4 py-4 whitespace-nowrap">
                        {u.isBlocked ? (
                          <Badge tone="rose">
                            <span
                              className="w-1.5 h-1.5 rounded-full bg-rose-500"
                              aria-hidden="true"
                            />
                            Suspended
                          </Badge>
                        ) : (
                          <Badge tone="emerald">
                            <span
                              className="w-1.5 h-1.5 rounded-full bg-emerald-500"
                              aria-hidden="true"
                            />
                            Active
                          </Badge>
                        )}
                      </td>

                      <td className="px-4 py-4 text-right whitespace-nowrap">
                        {isProtected ? (
                          <Badge tone="slate">Protected</Badge>
                        ) : (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={Boolean(busyKey)}
                              onClick={() =>
                                setConfirmState({ type: 'block', user: u })
                              }
                              title={
                                u.isBlocked
                                  ? 'Restore Access'
                                  : 'Suspend Account'
                              }
                              aria-label={
                                u.isBlocked
                                  ? `Restore access for ${u.name || 'user'}`
                                  : `Suspend account for ${u.name || 'user'}`
                              }
                              className={`p-2 rounded-lg border transition-colors disabled:opacity-50 ${
                                u.isBlocked
                                  ? 'border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:border-amber-300 dark:hover:border-amber-700'
                              }`}
                            >
                              {blockBusy ? (
                                <Loader2
                                  className="w-4 h-4 animate-spin"
                                  aria-hidden="true"
                                />
                              ) : u.isBlocked ? (
                                <UserCheck
                                  className="w-4 h-4"
                                  aria-hidden="true"
                                />
                              ) : (
                                <UserX className="w-4 h-4" aria-hidden="true" />
                              )}
                            </button>

                            <button
                              type="button"
                              disabled={Boolean(busyKey)}
                              onClick={() =>
                                setConfirmState({ type: 'delete', user: u })
                              }
                              title="Delete Account"
                              aria-label={`Delete account for ${u.name || 'user'}`}
                              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-300 dark:hover:border-rose-700 transition-colors disabled:opacity-50"
                            >
                              {deleteBusy ? (
                                <Loader2
                                  className="w-4 h-4 animate-spin"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Trash2
                                  className="w-4 h-4"
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <ConfirmModal
        open={Boolean(confirmState)}
        title={
          confirmState?.type === 'delete'
            ? 'Delete User Account'
            : confirmState?.user?.isBlocked
              ? 'Restore User Access'
              : 'Suspend User Account'
        }
        description={
          confirmState?.type === 'delete'
            ? `Permanently delete ${confirmState.user.name} (${confirmState.user.email})? All associated account records will be removed and this action cannot be undone.`
            : confirmState?.user?.isBlocked
              ? `Restore platform access for ${confirmState.user.name}? They will be able to sign in again.`
              : confirmState
                ? `Suspend ${confirmState.user.name}'s account? They will be blocked from signing in until access is restored.`
                : ''
        }
        confirmLabel={
          confirmState?.type === 'delete'
            ? 'Delete Account'
            : confirmState?.user?.isBlocked
              ? 'Restore Access'
              : 'Suspend Account'
        }
        confirmVariant={
          confirmState?.type === 'block' && confirmState?.user?.isBlocked
            ? 'primary'
            : 'danger'
        }
        loading={isConfirmLoading}
        onConfirm={handleConfirmAction}
        onCancel={closeConfirmModal}
      />
    </div>
  );
};

export default UsersSection;
