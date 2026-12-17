import { useState, useEffect, useContext, useCallback, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Users,
  Search,
  Mail,
  User,
  UserX,
  UserCheck,
  Loader2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { AuthContext } from '../../contexts/AuthContext';
import api from '../../services/api';
import PageHeader from '../ui/PageHeader';
import { Card, CardContent } from '../ui/Card';
import Input from '../ui/Input';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import EmptyState from '../ui/EmptyState';
import ConfirmModal from './ConfirmModal';
import { getInitials } from '../../utils/sanitizeUrl';

const ROLE_LABELS = {
  student: 'Student',
  alumni: 'Alumni',
  collegeAdmin: 'College Admin',
  superAdmin: 'Super Admin',
};

const ROLE_TONES = {
  student: 'indigo',
  alumni: 'emerald',
  collegeAdmin: 'sky',
  superAdmin: 'amber',
};

const renderVerificationBadge = (status) => {
  switch (status) {
    case 'verified':
      return <Badge tone="emerald">Verified</Badge>;
    case 'pending':
      return <Badge tone="amber">Pending</Badge>;
    case 'rejected':
      return <Badge tone="rose">Rejected</Badge>;
    default:
      return <Badge tone="slate">Unverified</Badge>;
  }
};

const UserManagementSection = ({ onRefresh }) => {
  const { user: currentUser } = useContext(AuthContext);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [view, setView] = useState('all');
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const abortRef = useRef(null);

  const fetchUsers = useCallback(async () => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      const { data } = await api.get('/users/all', { signal: controller.signal });
      setUsers(Array.isArray(data) ? data : []);
    } catch (err) {
      if (
        err?.code === 'ERR_CANCELED' ||
        err?.name === 'CanceledError' ||
        controller.signal.aborted
      ) {
        return;
      }
      const message =
        err.response?.data?.message || 'Unable to load the member directory.';
      setError(message);
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchUsers();
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [fetchUsers]);

  const counts = useMemo(() => {
    let alumni = 0;
    let student = 0;
    for (const member of users) {
      if (member.role === 'alumni') alumni += 1;
      else if (member.role === 'student') student += 1;
    }
    return { all: users.length, alumni, student };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return users.filter((member) => {
      const matchesView = view === 'all' || member.role === view;
      if (!matchesView) return false;
      if (!query) return true;

      const name = (member.name || '').toLowerCase();
      const email = (member.email || '').toLowerCase();
      const branch = (member.branch || '').toLowerCase();
      return name.includes(query) || email.includes(query) || branch.includes(query);
    });
  }, [users, view, search]);

  const handleConfirmToggleBlock = async () => {
    if (!confirmTarget?._id) return;

    const target = confirmTarget;
    setBusyId(target._id);

    try {
      await api.put(`/users/${target._id}/block`);
      toast.success(
        target.isBlocked
          ? `Access restored for ${target.name || 'member'}.`
          : `${target.name || 'Member'} has been suspended.`
      );
      setConfirmTarget(null);
      await fetchUsers();
      onRefresh?.();
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Unable to update member status. Please try again.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const tabs = [
    { key: 'all', label: 'All Members', count: counts.all },
    { key: 'alumni', label: 'Alumni', count: counts.alumni },
    { key: 'student', label: 'Students', count: counts.student },
  ];

  return (
    <div className="space-y-6 animate-in fade-in">
      <PageHeader
        title="Member Directory"
        description="Manage students and alumni registered under your institution."
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={fetchUsers}
            disabled={loading}
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {/* Filter Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="tab-switcher w-fit" role="tablist" aria-label="Filter members by role">
          {tabs.map((tab) => {
            const active = view === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setView(tab.key)}
                className={`tab-btn inline-flex items-center gap-1.5 ${
                  active ? 'tab-btn-active' : 'tab-btn-inactive'
                }`}
              >
                <span>{tab.label}</span>
                <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="w-full md:max-w-sm">
          <Input
            icon={Search}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name, email, or branch..."
            aria-label="Search members"
          />
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <Card>
          <CardContent className="py-16 flex flex-col items-center justify-center gap-3">
            <Loader2
              className="w-6 h-6 text-indigo-600 dark:text-indigo-400 animate-spin"
              aria-hidden="true"
            />
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Loading member directory...
            </p>
          </CardContent>
        </Card>
      ) : error ? (
        <Card>
          <CardContent className="py-12 flex flex-col items-center justify-center text-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <AlertCircle className="w-5 h-5" aria-hidden="true" />
            </div>
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {error}
            </p>
            <Button variant="secondary" size="sm" onClick={fetchUsers}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : filteredUsers.length === 0 ? (
        <EmptyState
          icon={Users}
          title={users.length === 0 ? 'No registered members yet' : 'No matching members'}
          description={
            users.length === 0
              ? 'Students and alumni who join your institution will appear here.'
              : 'Try adjusting your role filter or search query.'
          }
          action={
            search.trim() || view !== 'all' ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSearch('');
                  setView('all');
                }}
              >
                Reset Filters
              </Button>
            ) : null
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
                  <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Member
                  </th>
                  <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Role &amp; Program
                  </th>
                  <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Plan
                  </th>
                  <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Verification
                  </th>
                  <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Account Status
                  </th>
                  <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {filteredUsers.map((member) => {
                  const isProtected =
                    member._id === currentUser?._id ||
                    member.role === 'collegeAdmin' ||
                    member.role === 'superAdmin';
                  const displayYear = member.year || member.batch;
                  const planLabel =
                    member.planName && member.planName.toLowerCase() !== 'none'
                      ? member.planName
                      : 'None';

                  return (
                    <tr
                      key={member._id}
                      className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors ${
                        member.isBlocked ? 'opacity-75' : ''
                      }`}
                    >
                      {/* Member */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3 min-w-0">
                          {member._id ? (
                            <Link
                              to={`/profile/${member._id}`}
                              className="w-9 h-9 rounded-full overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700"
                            >
                              {member.profilePicture ? (
                                <img
                                  src={member.profilePicture}
                                  alt={member.name || 'Member avatar'}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span className="w-full h-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-semibold flex items-center justify-center">
                                  {getInitials(member.name)}
                                </span>
                              )}
                            </Link>
                          ) : (
                            <span className="w-9 h-9 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-semibold flex items-center justify-center shrink-0">
                              {getInitials(member.name)}
                            </span>
                          )}

                          <div className="min-w-0">
                            {member._id ? (
                              <Link
                                to={`/profile/${member._id}`}
                                className="font-medium text-slate-900 dark:text-slate-100 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors truncate block"
                              >
                                {member.name || 'Unnamed Member'}
                              </Link>
                            ) : (
                              <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                                {member.name || 'Unnamed Member'}
                              </p>
                            )}
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {member.email || 'No email'}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Role & Program */}
                      <td className="px-5 py-4">
                        <div className="flex flex-col gap-1">
                          <div>
                            <Badge tone={ROLE_TONES[member.role] || 'slate'}>
                              {ROLE_LABELS[member.role] || member.role || 'Member'}
                            </Badge>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {member.branch || 'General'}
                            {displayYear ? ` \u00B7 ${displayYear}` : ''}
                          </p>
                        </div>
                      </td>

                      {/* Plan */}
                      <td className="px-5 py-4">
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          {planLabel}
                        </span>
                      </td>

                      {/* Verification */}
                      <td className="px-5 py-4">
                        {renderVerificationBadge(member.verificationStatus)}
                      </td>

                      {/* Account Status */}
                      <td className="px-5 py-4">
                        {member.isBlocked ? (
                          <Badge tone="rose">Suspended</Badge>
                        ) : (
                          <Badge tone="emerald">Active</Badge>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {member._id && (
                            <Link
                              to={`/profile/${member._id}`}
                              title="View profile"
                              aria-label={`View profile for ${member.name || 'member'}`}
                              className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                              <User className="w-4 h-4" aria-hidden="true" />
                            </Link>
                          )}

                          {member.email && (
                            <a
                              href={`mailto:${member.email}`}
                              title="Send email"
                              aria-label={`Email ${member.name || 'member'}`}
                              className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                              <Mail className="w-4 h-4" aria-hidden="true" />
                            </a>
                          )}

                          {!isProtected && (
                            <Button
                              variant={member.isBlocked ? 'outline' : 'ghost'}
                              size="sm"
                              disabled={busyId === member._id}
                              onClick={() => setConfirmTarget(member)}
                              className={
                                member.isBlocked
                                  ? ''
                                  : 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700 dark:hover:text-rose-300'
                              }
                            >
                              {member.isBlocked ? (
                                <>
                                  <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                  Restore
                                </>
                              ) : (
                                <>
                                  <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                                  Suspend
                                </>
                              )}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <ConfirmModal
        open={Boolean(confirmTarget)}
        title={
          confirmTarget?.isBlocked
            ? 'Restore Member Access'
            : 'Suspend Member Account'
        }
        description={
          confirmTarget?.isBlocked
            ? `Restore platform access for ${confirmTarget?.name || 'this member'} (${confirmTarget?.email || 'no email'})? They will be able to sign in and participate again.`
            : `Suspend ${confirmTarget?.name || 'this member'} (${confirmTarget?.email || 'no email'})? They will be blocked from accessing the platform until restored.`
        }
        confirmLabel={confirmTarget?.isBlocked ? 'Restore Access' : 'Suspend Account'}
        confirmVariant={confirmTarget?.isBlocked ? 'primary' : 'danger'}
        loading={Boolean(busyId)}
        onConfirm={handleConfirmToggleBlock}
        onCancel={() => {
          if (!busyId) setConfirmTarget(null);
        }}
      />
    </div>
  );
};

export default UserManagementSection;
