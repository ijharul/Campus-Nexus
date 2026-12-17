import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Inbox,
  Search,
  Globe,
  ExternalLink,
  CheckCircle2,
  XCircle,
  AlertCircle,
  User,
} from 'lucide-react';
import api from '../../services/api';
import { safeHref, getInitials, formatDate } from '../../utils/sanitizeUrl';
import PageHeader from '../ui/PageHeader';
import { Card } from '../ui/Card';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Badge from '../ui/Badge';
import EmptyState from '../ui/EmptyState';
import ConfirmModal from './ConfirmModal';

const RequestsSection = ({ requests = [], error, onRefresh }) => {
  const [statusFilter, setStatusFilter] = useState('pending');
  const [search, setSearch] = useState('');
  const [busyKey, setBusyKey] = useState(null);
  const [confirmState, setConfirmState] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  const safeRequests = useMemo(
    () => (Array.isArray(requests) ? requests : []),
    [requests]
  );

  const counts = useMemo(() => {
    const pending = safeRequests.filter((r) => r.status === 'pending').length;
    return {
      pending,
      all: safeRequests.length,
    };
  }, [safeRequests]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return safeRequests.filter((r) => {
      if (statusFilter === 'pending' && r.status !== 'pending') {
        return false;
      }
      if (!query) return true;

      const collegeName = (r.collegeName || '').toLowerCase();
      const location = (r.location || r.address || '').toLowerCase();
      const requesterName = (r.requester?.name || '').toLowerCase();
      const requesterEmail = (r.requester?.email || '').toLowerCase();

      return (
        collegeName.includes(query) ||
        location.includes(query) ||
        requesterName.includes(query) ||
        requesterEmail.includes(query)
      );
    });
  }, [safeRequests, statusFilter, search]);

  const openApproveModal = (request) => {
    setRejectReason('');
    setConfirmState({ type: 'approve', request });
  };

  const openRejectModal = (request) => {
    setRejectReason('');
    setConfirmState({ type: 'reject', request });
  };

  const closeConfirmModal = () => {
    if (busyKey) return;
    setConfirmState(null);
    setRejectReason('');
  };

  const handleConfirmAction = async () => {
    if (!confirmState?.request?._id) return;

    const { type, request } = confirmState;
    const actionKey = `${request._id}:${type}`;
    setBusyKey(actionKey);

    try {
      if (type === 'approve') {
        await api.put(`/super/requests/${request._id}/approve`);
        toast.success(`"${request.collegeName}" approved and onboarded.`);
      } else {
        await api.put(`/super/requests/${request._id}/reject`, {
          reason: rejectReason.trim(),
        });
        toast.success(`Request for "${request.collegeName}" rejected.`);
      }

      setConfirmState(null);
      setRejectReason('');
      await onRefresh?.();
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Failed to update onboarding request.'
      );
    } finally {
      setBusyKey(null);
    }
  };

  const isConfirmLoading = Boolean(
    confirmState &&
      busyKey === `${confirmState.request?._id}:${confirmState.type}`
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Onboarding Requests"
        description="Review and approve new institutional onboarding requests submitted by members."
        badge={
          counts.pending > 0 ? (
            <Badge tone="amber">{counts.pending} Pending</Badge>
          ) : (
            <Badge tone="emerald">All Reviewed</Badge>
          )
        }
        actions={
          <div className="tab-switcher" role="tablist" aria-label="Request filter">
            <button
              type="button"
              role="tab"
              aria-selected={statusFilter === 'pending'}
              onClick={() => setStatusFilter('pending')}
              className={`tab-btn ${
                statusFilter === 'pending'
                  ? 'tab-btn-active'
                  : 'tab-btn-inactive'
              }`}
            >
              Pending ({counts.pending})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={statusFilter === 'all'}
              onClick={() => setStatusFilter('all')}
              className={`tab-btn ${
                statusFilter === 'all' ? 'tab-btn-active' : 'tab-btn-inactive'
              }`}
            >
              All ({counts.all})
            </button>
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
              placeholder="Search by college, location, or requester..."
              aria-label="Search onboarding requests"
            />
          </div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
            Showing {filtered.length}{' '}
            {filtered.length === 1 ? 'request' : 'requests'}
          </p>
        </div>

        {filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Inbox}
              title={
                statusFilter === 'pending' && !search.trim()
                  ? 'No pending requests'
                  : 'No matching requests'
              }
              description={
                statusFilter === 'pending' && !search.trim()
                  ? 'All institutional onboarding requests have been reviewed.'
                  : 'Try clearing your search or switching to the All tab to view past requests.'
              }
              action={
                search.trim() ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setSearch('')}
                  >
                    Clear Search
                  </Button>
                ) : statusFilter === 'pending' && counts.all > 0 ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setStatusFilter('all')}
                  >
                    View All Requests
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
                  <th className="px-6 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Institution
                  </th>
                  <th className="px-6 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Requester
                  </th>
                  <th className="px-6 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Submitted
                  </th>
                  <th className="px-6 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-right">
                    Status / Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {filtered.map((r) => {
                  const websiteHref = safeHref(r.website);
                  const approveLoading = busyKey === `${r._id}:approve`;
                  const rejectLoading = busyKey === `${r._id}:reject`;

                  return (
                    <tr
                      key={r._id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-start gap-3.5">
                          <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center text-xs font-bold shrink-0">
                            {getInitials(r.collegeName)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {r.collegeName || 'Unnamed Institution'}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                              <Globe
                                className="w-3.5 h-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>
                                {r.address || r.location || 'Location not provided'}
                              </span>
                            </p>
                            {websiteHref && (
                              <div className="mt-1">
                                <a
                                  href={websiteHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                                >
                                  Official Website
                                  <ExternalLink
                                    className="w-3 h-3"
                                    aria-hidden="true"
                                  />
                                </a>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center shrink-0">
                            <User className="w-4 h-4" aria-hidden="true" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate max-w-[180px]">
                              {r.requester?.name || 'Unknown'}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[180px]">
                              {r.requester?.email || '—'}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {formatDate(r.createdAt)}
                      </td>

                      <td className="px-6 py-4 text-right">
                        {r.status === 'pending' ? (
                          <div className="inline-flex items-center justify-end gap-2">
                            <Button
                              size="sm"
                              variant="primary"
                              loading={approveLoading}
                              disabled={Boolean(busyKey)}
                              onClick={() => openApproveModal(r)}
                            >
                              {!approveLoading && (
                                <CheckCircle2
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                              )}
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              loading={rejectLoading}
                              disabled={Boolean(busyKey)}
                              onClick={() => openRejectModal(r)}
                            >
                              {!rejectLoading && (
                                <XCircle
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                              )}
                              Reject
                            </Button>
                          </div>
                        ) : (
                          <div className="inline-flex flex-col items-end gap-1">
                            <Badge
                              tone={
                                r.status === 'approved' ? 'emerald' : 'rose'
                              }
                            >
                              {r.status === 'approved' ? 'Approved' : 'Rejected'}
                            </Badge>
                            {r.adminNotes && (
                              <p
                                title={r.adminNotes}
                                className="text-xs text-slate-500 dark:text-slate-400 max-w-[220px] truncate"
                              >
                                {r.adminNotes}
                              </p>
                            )}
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
          confirmState?.type === 'approve'
            ? 'Approve Onboarding Request'
            : 'Reject Onboarding Request'
        }
        description={
          confirmState?.type === 'approve'
            ? `Approve "${confirmState.request.collegeName}" and create this institution on Campus Nexus? The requester will be linked as a member.`
            : confirmState
              ? `Reject the onboarding request for "${confirmState.request.collegeName}"? The requester will be notified of the decision.`
              : ''
        }
        confirmLabel={
          confirmState?.type === 'approve' ? 'Approve Request' : 'Reject Request'
        }
        confirmVariant={confirmState?.type === 'approve' ? 'primary' : 'danger'}
        loading={isConfirmLoading}
        showReason={confirmState?.type === 'reject'}
        reasonLabel="Rejection reason (optional)"
        reasonPlaceholder="Add a brief note explaining why this request was declined..."
        reasonValue={rejectReason}
        onReasonChange={setRejectReason}
        onConfirm={handleConfirmAction}
        onCancel={closeConfirmModal}
      />
    </div>
  );
};

export default RequestsSection;
