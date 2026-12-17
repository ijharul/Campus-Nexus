import { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  X,
  Users,
  GraduationCap,
  Activity,
  MapPin,
  Globe,
  UserCog,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import api from '../../services/api';
import { getInitials } from '../../utils/sanitizeUrl';
import Badge from '../ui/Badge';
import Button from '../ui/Button';

const TONE_CLASSES = {
  sky: 'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 border-sky-100 dark:border-sky-900/60',
  indigo:
    'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border-indigo-100 dark:border-indigo-900/60',
  emerald:
    'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/60',
};

const isCanceledError = (err) =>
  err?.code === 'ERR_CANCELED' ||
  err?.name === 'CanceledError' ||
  err?.name === 'AbortError';

const MetricCard = ({ icon: Icon, label, value, tone = 'indigo' }) => {
  const iconTone = TONE_CLASSES[tone] || TONE_CLASSES.indigo;

  return (
    <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
      <div
        className={`w-9 h-9 rounded-lg border flex items-center justify-center mb-3 ${iconTone}`}
      >
        <Icon className="w-4 h-4" aria-hidden="true" />
      </div>
      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
        {label}
      </p>
      <p className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-50 tracking-tight">
        {value}
      </p>
    </div>
  );
};

const InstitutionViewModal = ({ college, onClose, onAssignAdmin }) => {
  const titleId = useId();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const abortRef = useRef(null);

  const fetchStats = useCallback(async () => {
    if (!college?._id) return;

    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      const { data } = await api.get(`/colleges/${college._id}/stats`, {
        signal: controller.signal,
      });
      if (!controller.signal.aborted) {
        setStats(data && typeof data === 'object' ? data : null);
      }
    } catch (err) {
      if (isCanceledError(err) || controller.signal.aborted) return;
      setError(
        err.response?.data?.message || 'Unable to load institution metrics.'
      );
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [college?._id]);

  useEffect(() => {
    fetchStats();
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [fetchStats]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose?.();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!college) return null;

  const adminObj =
    college.adminId && typeof college.adminId === 'object' ? college.adminId : null;
  const hasAdmin = Boolean(college.adminId);

  const handleBackdropClick = (event) => {
    if (event.target === event.currentTarget) {
      onClose?.();
    }
  };

  return (
    <div
      onClick={handleBackdropClick}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden animate-in slide-in-from-bottom-4 max-h-[90vh] flex flex-col"
      >
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-indigo-600 text-white flex items-center justify-center text-sm font-bold shrink-0">
              {getInitials(college.name)}
            </div>
            <div className="min-w-0">
              <h3
                id={titleId}
                className="text-lg font-bold text-slate-900 dark:text-slate-50 truncate"
              >
                {college.name}
              </h3>
              <div className="mt-0.5 flex items-center flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                  {college.location || 'Location not set'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                  {college.domain || 'No domain'}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onClose?.()}
            aria-label="Close institution details"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-6 overflow-y-auto custom-scrollbar">
          {error ? (
            <div
              role="alert"
              className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 text-sm text-rose-700 dark:text-rose-300">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
              <Button variant="secondary" size="sm" onClick={fetchStats}>
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Retry
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <MetricCard
                icon={Users}
                label="Students"
                value={
                  loading
                    ? 'Loading...'
                    : Number(stats?.students ?? 0).toLocaleString('en-IN')
                }
                tone="sky"
              />
              <MetricCard
                icon={GraduationCap}
                label="Alumni"
                value={
                  loading
                    ? 'Loading...'
                    : Number(stats?.alumni ?? 0).toLocaleString('en-IN')
                }
                tone="indigo"
              />
              <MetricCard
                icon={Activity}
                label="Total Members"
                value={
                  loading
                    ? 'Loading...'
                    : Number(stats?.total ?? 0).toLocaleString('en-IN')
                }
                tone="emerald"
              />
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Primary Administrator
                </h4>
                <Badge tone={hasAdmin ? 'emerald' : 'amber'}>
                  {hasAdmin ? 'Assigned' : 'Unassigned'}
                </Badge>
              </div>

              {hasAdmin ? (
                <div className="flex items-center gap-3 pt-1">
                  <div className="w-10 h-10 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center text-xs font-bold shrink-0">
                    {getInitials(adminObj?.name)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {adminObj?.name || 'Assigned Administrator'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {adminObj?.email || 'Email unavailable'}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="py-3 px-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-center">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No administrator assigned yet.
                  </p>
                </div>
              )}
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Institution Status
                </h4>
                <Badge tone={hasAdmin ? 'emerald' : 'amber'}>
                  {hasAdmin
                    ? 'Administrator Assigned'
                    : 'Administrator Unassigned'}
                </Badge>
              </div>

              <dl className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500 dark:text-slate-400">Domain</dt>
                  <dd className="font-medium text-slate-900 dark:text-slate-100 truncate">
                    {college.domain || 'Not specified'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500 dark:text-slate-400">Location</dt>
                  <dd className="font-medium text-slate-900 dark:text-slate-100 truncate">
                    {college.location || 'Not specified'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500 dark:text-slate-400">
                    Institution ID
                  </dt>
                  <dd className="font-mono text-[11px] text-slate-600 dark:text-slate-300 truncate">
                    {college._id}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div>
            {onAssignAdmin && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onAssignAdmin(college)}
              >
                <UserCog className="w-4 h-4" aria-hidden="true" />
                Assign / Replace Admin
              </Button>
            )}
          </div>
          <Button variant="secondary" size="sm" onClick={() => onClose?.()}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
};

export default InstitutionViewModal;
