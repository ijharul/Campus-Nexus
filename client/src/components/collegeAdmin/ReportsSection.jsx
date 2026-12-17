import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  UserX,
  XCircle,
  Loader2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import api from '../../services/api';
import PageHeader from '../ui/PageHeader';
import { Card, CardContent, CardFooter } from '../ui/Card';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import EmptyState from '../ui/EmptyState';
import ConfirmModal from './ConfirmModal';
import { formatDate } from '../../utils/sanitizeUrl';

const STATUS_BADGE = {
  pending: { tone: 'amber', label: 'Pending' },
  resolved: { tone: 'emerald', label: 'Resolved' },
  dismissed: { tone: 'slate', label: 'Dismissed' },
};

const ReportsSection = ({ onRefresh }) => {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('pending');
  const [busyKey, setBusyKey] = useState(null);
  const [pendingAction, setPendingAction] = useState(null);
  const [adminNote, setAdminNote] = useState('');
  const abortRef = useRef(null);

  const fetchReports = useCallback(async () => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      const { data } = await api.get('/college-admin/reports', {
        signal: controller.signal,
      });
      setReports(Array.isArray(data) ? data : []);
    } catch (err) {
      if (
        err?.code === 'ERR_CANCELED' ||
        err?.name === 'CanceledError' ||
        controller.signal.aborted
      ) {
        return;
      }
      const message =
        err.response?.data?.message || 'Unable to load community reports.';
      setError(message);
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchReports();
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [fetchReports]);

  const counts = useMemo(() => {
    let pending = 0;
    let resolved = 0;
    let dismissed = 0;
    for (const report of reports) {
      if (report.status === 'pending') pending += 1;
      else if (report.status === 'resolved') resolved += 1;
      else if (report.status === 'dismissed') dismissed += 1;
    }
    return { pending, all: reports.length, resolved, dismissed };
  }, [reports]);

  const filteredReports = useMemo(() => {
    if (statusFilter === 'all') return reports;
    return reports.filter((report) => report.status === statusFilter);
  }, [reports, statusFilter]);

  const openConfirmation = (report, actionType) => {
    setAdminNote('');
    setPendingAction({ report, actionType });
  };

  const closeConfirmation = () => {
    if (busyKey) return;
    setPendingAction(null);
    setAdminNote('');
  };

  const handleConfirmAction = async () => {
    if (!pendingAction?.report?._id) return;

    const { report, actionType } = pendingAction;
    const actionKey = `${report._id}:${actionType}`;
    setBusyKey(actionKey);

    const payload =
      actionType === 'block'
        ? {
            status: 'resolved',
            blockUser: true,
            adminNote:
              adminNote.trim() || 'Account suspended following report review.',
          }
        : actionType === 'dismiss'
        ? {
            status: 'dismissed',
            ...(adminNote.trim() ? { adminNote: adminNote.trim() } : {}),
          }
        : {
            status: 'resolved',
            ...(adminNote.trim() ? { adminNote: adminNote.trim() } : {}),
          };

    try {
      await api.put(`/college-admin/reports/${report._id}`, payload);
      if (actionType === 'block') {
        toast.success('Member suspended and report marked as resolved.');
      } else if (actionType === 'dismiss') {
        toast.success('Report has been dismissed.');
      } else {
        toast.success('Report marked as resolved.');
      }
      setPendingAction(null);
      setAdminNote('');
      await fetchReports();
      onRefresh?.();
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Unable to update report status.'
      );
    } finally {
      setBusyKey(null);
    }
  };

  const tabs = [
    { key: 'pending', label: 'Pending', count: counts.pending },
    { key: 'all', label: 'All', count: counts.all },
    { key: 'resolved', label: 'Resolved', count: counts.resolved },
    { key: 'dismissed', label: 'Dismissed', count: counts.dismissed },
  ];

  const modalConfig = useMemo(() => {
    if (!pendingAction) return null;
    const targetName = pendingAction.report.targetId?.name || 'this member';

    if (pendingAction.actionType === 'block') {
      return {
        title: 'Block Member & Resolve Report',
        description: `Suspend ${targetName}'s account and resolve this report? They will immediately lose platform access until restored.`,
        confirmLabel: 'Block & Resolve',
        confirmVariant: 'danger',
        notePlaceholder: 'Optional note documenting the reason for suspension...',
      };
    }

    if (pendingAction.actionType === 'dismiss') {
      return {
        title: 'Dismiss Report',
        description: `Dismiss the report filed against ${targetName}? No account action will be taken.`,
        confirmLabel: 'Dismiss Report',
        confirmVariant: 'secondary',
        notePlaceholder: 'Optional note explaining why this report was dismissed...',
      };
    }

    return {
      title: 'Resolve Report',
      description: `Mark the report regarding ${targetName} as resolved without suspending the account?`,
      confirmLabel: 'Mark Resolved',
      confirmVariant: 'primary',
      notePlaceholder: 'Optional summary of the resolution taken...',
    };
  }, [pendingAction]);

  return (
    <div className="space-y-6 animate-in fade-in">
      <PageHeader
        title="Community Reports"
        description="Review member-submitted moderation reports and take appropriate action."
        badge={
          !loading && !error ? (
            <Badge tone={counts.pending > 0 ? 'amber' : 'emerald'}>
              {counts.pending === 0 ? 'All clear' : `${counts.pending} open`}
            </Badge>
          ) : null
        }
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={fetchReports}
            disabled={loading}
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {/* Status Filter Tabs */}
      <div className="tab-switcher w-fit flex-wrap" role="tablist" aria-label="Filter reports by status">
        {tabs.map((tab) => {
          const active = statusFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setStatusFilter(tab.key)}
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

      {/* Content */}
      {loading ? (
        <Card>
          <CardContent className="py-16 flex flex-col items-center justify-center gap-3">
            <Loader2
              className="w-6 h-6 text-indigo-600 dark:text-indigo-400 animate-spin"
              aria-hidden="true"
            />
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Loading community reports...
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
            <Button variant="secondary" size="sm" onClick={fetchReports}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : filteredReports.length === 0 ? (
        <EmptyState
          icon={statusFilter === 'pending' ? ShieldCheck : ShieldAlert}
          title={
            statusFilter === 'pending'
              ? 'No pending reports'
              : `No ${statusFilter === 'all' ? '' : `${statusFilter} `}reports found`
          }
          description={
            statusFilter === 'pending'
              ? 'There are currently no open moderation reports requiring review.'
              : 'Reports matching this filter will appear here once submitted.'
          }
          action={
            statusFilter !== 'all' && counts.all > 0 ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setStatusFilter('all')}
              >
                View All Reports ({counts.all})
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredReports.map((report) => {
            const statusInfo = STATUS_BADGE[report.status] || {
              tone: 'slate',
              label: report.status || 'Unknown',
            };
            const reporter = report.reporterId;
            const target = report.targetId;
            const isTargetAdmin =
              target?.role === 'collegeAdmin' || target?.role === 'superAdmin';
            const canBlockTarget = Boolean(target?._id) && !isTargetAdmin;

            const resolveKey = `${report._id}:resolve`;
            const blockKey = `${report._id}:block`;
            const dismissKey = `${report._id}:dismiss`;
            const cardBusy =
              busyKey === resolveKey ||
              busyKey === blockKey ||
              busyKey === dismissKey;

            return (
              <Card key={report._id} className="flex flex-col">
                <CardContent className="space-y-4 flex-1">
                  {/* Status + Date */}
                  <div className="flex items-center justify-between gap-3">
                    <Badge tone={statusInfo.tone}>{statusInfo.label}</Badge>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Filed {formatDate(report.createdAt)}
                    </span>
                  </div>

                  {/* Reporter & Target */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 p-3.5">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        Reported By
                      </p>
                      {reporter?._id ? (
                        <Link
                          to={`/profile/${reporter._id}`}
                          className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors truncate block"
                        >
                          {reporter.name || 'Unknown Member'}
                        </Link>
                      ) : (
                        <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {reporter?.name || 'Unknown Member'}
                        </p>
                      )}
                      {reporter?.email && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {reporter.email}
                        </p>
                      )}
                    </div>

                    <div className="min-w-0 sm:border-l sm:border-slate-200 sm:dark:border-slate-700 sm:pl-3.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        Reported Member
                      </p>
                      {target?._id ? (
                        <Link
                          to={`/profile/${target._id}`}
                          className="mt-1 text-sm font-semibold text-rose-600 dark:text-rose-400 hover:underline truncate block"
                        >
                          {target.name || 'Removed Account'}
                        </Link>
                      ) : (
                        <p className="mt-1 text-sm font-semibold text-slate-500 dark:text-slate-400 truncate">
                          {target?.name || 'Removed Account'}
                        </p>
                      )}
                      {target?.email && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {target.email}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Reason */}
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 p-3.5">
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Report Reason
                    </p>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                      {report.reason || 'No reason provided.'}
                    </p>
                  </div>

                  {/* Admin Note if present */}
                  {report.adminNote && (
                    <div className="rounded-lg border border-indigo-100 dark:border-indigo-900/50 bg-indigo-50/60 dark:bg-indigo-950/30 p-3.5">
                      <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 mb-1">
                        Admin Note
                      </p>
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                        {report.adminNote}
                      </p>
                    </div>
                  )}
                </CardContent>

                {report.status === 'pending' && (
                  <CardFooter className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      className="flex-1 min-w-[100px]"
                      loading={busyKey === resolveKey}
                      disabled={cardBusy && busyKey !== resolveKey}
                      onClick={() => openConfirmation(report, 'resolve')}
                    >
                      {busyKey !== resolveKey && (
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      Resolve
                    </Button>

                    <Button
                      variant="danger"
                      size="sm"
                      className="flex-1 min-w-[130px]"
                      loading={busyKey === blockKey}
                      disabled={!canBlockTarget || (cardBusy && busyKey !== blockKey)}
                      title={
                        !canBlockTarget
                          ? 'Target account cannot be blocked'
                          : 'Suspend reported user and resolve report'
                      }
                      onClick={() => openConfirmation(report, 'block')}
                    >
                      {busyKey !== blockKey && (
                        <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      Block &amp; Resolve
                    </Button>

                    <Button
                      variant="secondary"
                      size="sm"
                      loading={busyKey === dismissKey}
                      disabled={cardBusy && busyKey !== dismissKey}
                      onClick={() => openConfirmation(report, 'dismiss')}
                    >
                      {busyKey !== dismissKey && (
                        <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      Dismiss
                    </Button>
                  </CardFooter>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={Boolean(pendingAction && modalConfig)}
        title={modalConfig?.title || ''}
        description={modalConfig?.description || ''}
        confirmLabel={modalConfig?.confirmLabel || 'Confirm'}
        confirmVariant={modalConfig?.confirmVariant || 'primary'}
        loading={Boolean(busyKey)}
        showNote
        noteLabel="Admin Note (optional)"
        notePlaceholder={modalConfig?.notePlaceholder || ''}
        noteValue={adminNote}
        onNoteChange={setAdminNote}
        onConfirm={handleConfirmAction}
        onCancel={closeConfirmation}
      />
    </div>
  );
};

export default ReportsSection;
