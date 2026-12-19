import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ShieldCheck,
  Mail,
  Briefcase,
  GraduationCap,
  Calendar,
  CheckCircle2,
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
import { getInitials, formatDate } from '../../utils/sanitizeUrl';

const VerificationSection = ({ onRefresh }) => {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyKey, setBusyKey] = useState(null);
  const [pendingAction, setPendingAction] = useState(null);
  const [adminNote, setAdminNote] = useState('');
  const abortRef = useRef(null);

  const fetchRequests = useCallback(async () => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      const { data } = await api.get('/college-admin/verifications/pending', {
        signal: controller.signal,
      });
      setRequests(Array.isArray(data) ? data : []);
    } catch (err) {
      if (
        err?.code === 'ERR_CANCELED' ||
        err?.name === 'CanceledError' ||
        controller.signal.aborted
      ) {
        return;
      }
      const message =
        err.response?.data?.message || 'Unable to load pending verification requests.';
      setError(message);
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchRequests();
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [fetchRequests]);

  const openConfirmation = (request, status) => {
    setAdminNote('');
    setPendingAction({ request, status });
  };

  const closeConfirmation = () => {
    if (busyKey) return;
    setPendingAction(null);
    setAdminNote('');
  };

  const handleConfirmAction = async () => {
    if (!pendingAction?.request?._id) return;

    const { request, status } = pendingAction;
    const actionKey = `${request._id}:${status}`;
    setBusyKey(actionKey);

    try {
      await api.put(`/college-admin/verifications/${request._id}`, {
        status,
        adminNote: adminNote.trim(),
      });
      toast.success(
        status === 'verified'
          ? `${request.name || 'Member'} has been verified.`
          : `Verification request for ${request.name || 'member'} was rejected.`
      );
      setPendingAction(null);
      setAdminNote('');
      await fetchRequests();
      onRefresh?.();
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Unable to process verification request.'
      );
    } finally {
      setBusyKey(null);
    }
  };

  const isApprove = pendingAction?.status === 'verified';

  return (
    <div className="space-y-6 animate-in fade-in">
      <PageHeader
        title="Verification Queue"
        description="Review and approve institutional identity verification requests."
        badge={
          !loading && !error ? (
            <Badge tone={requests.length > 0 ? 'amber' : 'emerald'}>
              {requests.length === 0 ? 'All reviewed' : `${requests.length} pending`}
            </Badge>
          ) : null
        }
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={fetchRequests}
            disabled={loading}
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {loading ? (
        <Card>
          <CardContent className="py-16 flex flex-col items-center justify-center gap-3">
            <Loader2
              className="w-6 h-6 text-indigo-600 dark:text-indigo-400 animate-spin"
              aria-hidden="true"
            />
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Loading verification queue...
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
            <Button variant="secondary" size="sm" onClick={fetchRequests}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : requests.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No pending verification requests"
          description="All alumni and student verification requests for your institution have been reviewed."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {requests.map((req) => {
            const graduationYear =
              req.verificationDetails?.graduationYear || req.batch || null;
            const academicYearLabel = req.year ? `Year ${req.year}` : null;
            const roleLabel =
              req.role === 'alumni'
                ? 'Alumni'
                : req.role === 'student'
                ? 'Student'
                : req.role || 'Member';
            const approveKey = `${req._id}:verified`;
            const rejectKey = `${req._id}:rejected`;
            const cardBusy =
              busyKey === approveKey || busyKey === rejectKey;

            return (
              <Card key={req._id} className="flex flex-col">
                <CardContent className="space-y-4 flex-1">
                  {/* Member Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {req._id ? (
                        <Link
                          to={`/profile/${req._id}`}
                          className="w-11 h-11 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-900/60 text-sm font-semibold flex items-center justify-center shrink-0 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors"
                        >
                          {getInitials(req.name)}
                        </Link>
                      ) : (
                        <span className="w-11 h-11 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-900/60 text-sm font-semibold flex items-center justify-center shrink-0">
                          {getInitials(req.name)}
                        </span>
                      )}

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          {req._id ? (
                            <Link
                              to={`/profile/${req._id}`}
                              className="text-base font-semibold text-slate-900 dark:text-slate-50 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors truncate"
                            >
                              {req.name || 'Unnamed Member'}
                            </Link>
                          ) : (
                            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50 truncate">
                              {req.name || 'Unnamed Member'}
                            </h3>
                          )}
                          <Badge tone={req.role === 'alumni' ? 'emerald' : 'indigo'}>
                            {roleLabel}
                          </Badge>
                        </div>

                        {req.email && (
                          <a
                            href={`mailto:${req.email}`}
                            className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors truncate max-w-full"
                          >
                            <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{req.email}</span>
                          </a>
                        )}
                      </div>
                    </div>

                    {req._id && (
                      <Link
                        to={`/profile/${req._id}`}
                        className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline shrink-0"
                      >
                        Profile
                      </Link>
                    )}
                  </div>

                  {/* Verification Details */}
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 p-4 space-y-2.5 text-xs">
                    {(req.branch || academicYearLabel || graduationYear) && (
                      <div className="flex items-center justify-between gap-3">
                        <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                          <GraduationCap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          Program / Batch
                        </span>
                        <span className="font-medium text-slate-900 dark:text-slate-100 text-right">
                          {[
                            req.branch,
                            academicYearLabel,
                            graduationYear ? `Class of ${graduationYear}` : null,
                          ]
                            .filter(Boolean)
                            .join(' \u00B7 ')}
                        </span>
                      </div>
                    )}

                    {(req.currentRole || req.company) && (
                      <div className="flex items-center justify-between gap-3">
                        <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                          <Briefcase className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          Current Position
                        </span>
                        <span className="font-medium text-slate-900 dark:text-slate-100 text-right">
                          {[req.currentRole, req.company].filter(Boolean).join(' at ')}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                        <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        Submitted
                      </span>
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {formatDate(req.createdAt)}
                      </span>
                    </div>
                  </div>
                </CardContent>

                <CardFooter className="flex items-center gap-2.5">
                  <Button
                    variant="primary"
                    size="sm"
                    className="flex-1"
                    loading={busyKey === approveKey}
                    disabled={cardBusy && busyKey !== approveKey}
                    onClick={() => openConfirmation(req, 'verified')}
                  >
                    {busyKey !== approveKey && (
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    )}
                    Approve
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="flex-1 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    loading={busyKey === rejectKey}
                    disabled={cardBusy && busyKey !== rejectKey}
                    onClick={() => openConfirmation(req, 'rejected')}
                  >
                    {busyKey !== rejectKey && (
                      <XCircle className="w-4 h-4" aria-hidden="true" />
                    )}
                    Reject
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={Boolean(pendingAction)}
        title={isApprove ? 'Approve Verification Request' : 'Reject Verification Request'}
        description={
          isApprove
            ? `Approve institutional verification for ${pendingAction?.request?.name || 'this member'}? A verified badge will be added to their profile.`
            : `Reject institutional verification for ${pendingAction?.request?.name || 'this member'}? You can include an optional note explaining the decision.`
        }
        confirmLabel={isApprove ? 'Approve Member' : 'Reject Request'}
        confirmVariant={isApprove ? 'primary' : 'danger'}
        loading={Boolean(busyKey)}
        showNote
        noteLabel="Admin Note (optional)"
        notePlaceholder={
          isApprove
            ? 'Optional welcome or confirmation note...'
            : 'Optional reason for rejection...'
        }
        noteValue={adminNote}
        onNoteChange={setAdminNote}
        onConfirm={handleConfirmAction}
        onCancel={closeConfirmation}
      />
    </div>
  );
};

export default VerificationSection;
