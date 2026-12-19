import { useState, useEffect, useContext, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import toast from 'react-hot-toast';
import { AuthContext } from '../contexts/AuthContext';
import {
  ExternalLink,
  Check,
  X,
  Award,
  Trophy,
  Plus,
  FileText,
  Briefcase,
  Loader2,
  AlertCircle,
  RefreshCw,
  XCircle,
  Users,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import { safeHref, getInitials, formatDate } from '../utils/sanitizeUrl';

const MAX_RESUME_BYTES = 5 * 1024 * 1024; // 5 MB

const INITIAL_FORM = {
  alumniId: '',
  company: '',
  role: '',
  jobType: 'full-time',
  resume: null,
  message: '',
};

const STATUS_TONE = {
  pending: 'amber',
  accepted: 'emerald',
  rejected: 'rose',
  referred: 'sky',
  interview: 'indigo',
  selected: 'emerald',
};

const PIPELINE_STAGES = ['pending', 'accepted', 'referred', 'interview', 'selected'];

/* ── Lifecycle Stepper ───────────────────────────────────────────────────── */
const LifecycleStepper = ({ currentStatus, history }) => {
  const safeHistory = Array.isArray(history) ? history : [];

  if (currentStatus === 'rejected') {
    const rejectedEntry = [...safeHistory].reverse().find((h) => h?.status === 'rejected');
    const reachedStages = PIPELINE_STAGES.filter((stage) =>
      safeHistory.some((h) => h?.status === stage)
    );

    return (
      <div className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
            <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Referral Closed — Declined</span>
          </div>
          {rejectedEntry?.timestamp && (
            <span className="text-[11px] text-rose-600/80 dark:text-rose-400/80">
              {formatDate(rejectedEntry.timestamp)}
            </span>
          )}
        </div>
        {reachedStages.length > 0 && (
          <p className="text-xs text-rose-700/80 dark:text-rose-300/80">
            Reached stages: {reachedStages.map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join(' → ')}
          </p>
        )}
      </div>
    );
  }

  const currentIndex = PIPELINE_STAGES.indexOf(currentStatus);

  return (
    <div className="py-1" aria-label={`Referral progress: ${currentStatus}`}>
      <div className="flex items-start">
        {PIPELINE_STAGES.map((stage, i) => {
          const isCompleted = currentIndex > i;
          const isCurrent = currentIndex === i;
          const dateMark = safeHistory.find((h) => h?.status === stage)?.timestamp;

          return (
            <div key={stage} className="flex items-start flex-1 last:flex-none">
              <div className="flex flex-col items-center">
                <div
                  className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors ${
                    isCurrent
                      ? 'bg-indigo-600 border-indigo-600 text-white'
                      : isCompleted
                      ? 'bg-indigo-600 border-indigo-600 text-white'
                      : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-400'
                  }`}
                >
                  {isCompleted ? (
                    <Check className="w-3.5 h-3.5" strokeWidth={3} aria-hidden="true" />
                  ) : isCurrent ? (
                    <span className="w-2 h-2 rounded-full bg-white" />
                  ) : null}
                </div>
                <div className="mt-1.5 text-center">
                  <p
                    className={`text-[11px] font-medium capitalize ${
                      isCurrent
                        ? 'text-indigo-600 dark:text-indigo-400 font-semibold'
                        : isCompleted
                        ? 'text-slate-700 dark:text-slate-300'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {stage}
                  </p>
                  {dateMark && (
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                      {new Date(dateMark).toLocaleDateString('en-IN', {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </p>
                  )}
                </div>
              </div>

              {i < PIPELINE_STAGES.length - 1 && (
                <div
                  className={`flex-1 h-0.5 mt-3 mx-1 rounded-full ${
                    currentIndex > i
                      ? 'bg-indigo-600'
                      : 'bg-slate-200 dark:bg-slate-800'
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ── Main Component ──────────────────────────────────────────────────────── */
const Referrals = () => {
  const { user } = useContext(AuthContext);
  const userId = user?._id || null;
  const userRole = user?.role || null;
  const isStudent = userRole === 'student';

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [alumniList, setAlumniList] = useState([]);
  const [loadingAlumni, setLoadingAlumni] = useState(false);
  const [alumniError, setAlumniError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [busyActions, setBusyActions] = useState({});
  const [formData, setFormData] = useState(INITIAL_FORM);

  const resumeInputRef = useRef(null);

  const fetchRequests = useCallback(
    async (signal) => {
      if (!userId || !userRole) {
        setLoading(false);
        return;
      }
      setError(null);
      try {
        const endpoint =
          userRole === 'student' ? '/referrals/my-requests' : '/referrals/incoming';
        const { data } = await api.get(endpoint, { signal });
        setRequests(Array.isArray(data) ? data : []);
      } catch (err) {
        if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') return;
        const msg = err.response?.data?.message || 'Unable to load referral requests.';
        setError(msg);
        toast.error(msg);
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [userId, userRole]
  );

  const fetchAlumniList = useCallback(async (signal) => {
    setLoadingAlumni(true);
    setAlumniError(null);
    try {
      const { data } = await api.get('/users?role=alumni&limit=100', { signal });
      setAlumniList(Array.isArray(data) ? data : []);
    } catch (err) {
      if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') return;
      setAlumniList([]);
      setAlumniError(err.response?.data?.message || 'Unable to load alumni contacts.');
    } finally {
      if (!signal?.aborted) setLoadingAlumni(false);
    }
  }, []);

  useEffect(() => {
    if (!userId || !userRole) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    fetchRequests(controller.signal);
    if (userRole === 'student') {
      fetchAlumniList(controller.signal);
    }
    return () => controller.abort();
  }, [userId, userRole, fetchRequests, fetchAlumniList]);

  const closeModal = useCallback(() => {
    setShowModal(false);
    setFormData(INITIAL_FORM);
    if (resumeInputRef.current) resumeInputRef.current.value = '';
  }, []);

  // Close modal on Escape
  useEffect(() => {
    if (!showModal) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) closeModal();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [showModal, submitting, closeModal]);

  const updateStatus = async (id, status) => {
    if (busyActions[id]) return;
    setBusyActions((prev) => ({ ...prev, [id]: status }));
    try {
      await api.put(`/referrals/${encodeURIComponent(id)}`, { status });
      toast.success(`Referral marked as ${status}.`);
      await fetchRequests();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update referral status.');
    } finally {
      setBusyActions((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
  };

  const handleResumeChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      setFormData((prev) => ({ ...prev, resume: null }));
      return;
    }

    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      toast.error('Please upload a PDF file.');
      if (resumeInputRef.current) resumeInputRef.current.value = '';
      setFormData((prev) => ({ ...prev, resume: null }));
      return;
    }

    if (file.size > MAX_RESUME_BYTES) {
      toast.error('Resume PDF must be 5 MB or smaller.');
      if (resumeInputRef.current) resumeInputRef.current.value = '';
      setFormData((prev) => ({ ...prev, resume: null }));
      return;
    }

    setFormData((prev) => ({ ...prev, resume: file }));
  };

  const handleSendRequest = async (e) => {
    e.preventDefault();
    const company = formData.company.trim();
    const role = formData.role.trim();

    if (!formData.alumniId) {
      toast.error('Please select an alumni contact.');
      return;
    }
    if (!company || !role) {
      toast.error('Company and job title are required.');
      return;
    }
    if (!formData.resume) {
      toast.error('Please attach your resume as a PDF.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = new FormData();
      payload.append('alumniId', formData.alumniId);
      payload.append('company', company);
      payload.append('role', role);
      payload.append('jobType', formData.jobType);
      payload.append('resume', formData.resume);
      if (formData.message.trim()) {
        payload.append('message', formData.message.trim());
      }

      await api.post('/referrals/request', payload);
      toast.success('Referral request submitted.');
      closeModal();
      await fetchRequests();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit referral request.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="h-[60vh] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 text-indigo-600 dark:text-indigo-400 animate-spin" aria-hidden="true" />
        <p className="text-sm text-slate-500 dark:text-slate-400">Loading referrals...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <EmptyState
        icon={Users}
        title="Sign in required"
        description="Please sign in to view and manage referral requests."
      />
    );
  }

  return (
    <div className="space-y-6 pb-16">
      {/* ── Page Header ── */}
      <PageHeader
        title="Referrals"
        badge={requests.length > 0 ? `${requests.length} Total` : undefined}
        description={
          isStudent
            ? 'Request job referrals from alumni at your target companies and track each application stage.'
            : 'Review student referral requests and update candidates as they progress through hiring.'
        }
        actions={
          isStudent && (
            <Button onClick={() => setShowModal(true)}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              New Referral Request
            </Button>
          )
        }
      />

      {/* ── Error Banner ── */}
      {error && (
        <Card className="p-5 border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-rose-900 dark:text-rose-200">
                Could not load referrals
              </p>
              <p className="text-xs text-rose-700 dark:text-rose-300 mt-0.5">{error}</p>
            </div>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setLoading(true);
              fetchRequests();
              if (isStudent) fetchAlumniList();
            }}
            className="shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" /> Retry
          </Button>
        </Card>
      )}

      {/* ── Referral Cards ── */}
      {!error && requests.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title={isStudent ? 'No referral requests yet' : 'No incoming referral requests'}
          description={
            isStudent
              ? 'Submit a referral request to an alumni working at a company you are applying to.'
              : 'When students ask for a referral at your organization, their requests will appear here.'
          }
          action={
            isStudent && (
              <Button onClick={() => setShowModal(true)}>
                <Plus className="w-4 h-4" aria-hidden="true" />
                Request Referral
              </Button>
            )
          }
        />
      ) : requests.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {requests.map((req) => {
            const targetUser = isStudent ? req.alumni : req.student;
            if (!targetUser) return null;

            const avatarUrl = safeHref(targetUser.profilePicture);
            const resumeUrl = safeHref(req.resume);
            const busyAction = busyActions[req._id] || null;
            const isBusy = Boolean(busyAction);
            const canAlumniUpdate =
              !isStudent &&
              ['pending', 'accepted', 'referred', 'interview'].includes(req.status);

            return (
              <Card key={req._id} className="flex flex-col overflow-hidden">
                <div className="p-5 sm:p-6 flex-1 space-y-5">
                  {/* Member + Status Row */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Link
                        to={`/profile/${encodeURIComponent(targetUser._id)}`}
                        className="shrink-0"
                      >
                        {avatarUrl ? (
                          <img
                            src={avatarUrl}
                            alt={targetUser.name || 'Member'}
                            className="w-11 h-11 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/60 flex items-center justify-center font-semibold text-sm">
                            {getInitials(targetUser.name)}
                          </div>
                        )}
                      </Link>
                      <div className="min-w-0">
                        <Link
                          to={`/profile/${encodeURIComponent(targetUser._id)}`}
                          className="text-sm font-semibold text-slate-900 dark:text-slate-50 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors block truncate"
                        >
                          {targetUser.name || 'Member'}
                        </Link>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate capitalize">
                          {targetUser.company || targetUser.role || 'Member'}
                        </p>
                      </div>
                    </div>

                    <Badge tone={STATUS_TONE[req.status] || 'slate'} className="capitalize shrink-0">
                      {req.status}
                    </Badge>
                  </div>

                  {/* Role Summary */}
                  <div className="grid grid-cols-3 gap-3 p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Company
                      </p>
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate mt-0.5">
                        {req.company}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Role
                      </p>
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate mt-0.5">
                        {req.role}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Type
                      </p>
                      <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400 capitalize truncate mt-0.5">
                        {req.jobType?.replace('-', ' ') || 'Full time'}
                      </p>
                    </div>
                  </div>

                  {/* Lifecycle Stepper */}
                  <LifecycleStepper currentStatus={req.status} history={req.history} />

                  {/* Resume & Cover Note */}
                  <div className="space-y-2.5">
                    {resumeUrl && (
                      <a
                        href={resumeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                        View Resume (PDF)
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    )}
                    {req.message && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 rounded-lg p-3 leading-relaxed">
                        {req.message}
                      </p>
                    )}
                  </div>
                </div>

                {/* Alumni Actions Footer (supports rejecting at pending, accepted, referred, or interview) */}
                {canAlumniUpdate && (
                  <div className="px-5 sm:px-6 py-3.5 bg-slate-50/70 dark:bg-slate-900/60 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2.5">
                    {req.status === 'pending' && (
                      <Button
                        size="sm"
                        variant="primary"
                        loading={busyAction === 'accepted'}
                        disabled={isBusy}
                        onClick={() => updateStatus(req._id, 'accepted')}
                        className="flex-1"
                      >
                        {busyAction !== 'accepted' && (
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        Accept Request
                      </Button>
                    )}

                    {req.status === 'accepted' && (
                      <Button
                        size="sm"
                        variant="primary"
                        loading={busyAction === 'referred'}
                        disabled={isBusy}
                        onClick={() => updateStatus(req._id, 'referred')}
                        className="flex-1"
                      >
                        {busyAction !== 'referred' && (
                          <Award className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        Mark as Referred
                      </Button>
                    )}

                    {req.status === 'referred' && (
                      <Button
                        size="sm"
                        variant="primary"
                        loading={busyAction === 'interview'}
                        disabled={isBusy}
                        onClick={() => updateStatus(req._id, 'interview')}
                        className="flex-1"
                      >
                        {busyAction !== 'interview' && (
                          <Briefcase className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        Interview Scheduled
                      </Button>
                    )}

                    {req.status === 'interview' && (
                      <Button
                        size="sm"
                        variant="primary"
                        loading={busyAction === 'selected'}
                        disabled={isBusy}
                        onClick={() => updateStatus(req._id, 'selected')}
                        className="flex-1"
                      >
                        {busyAction !== 'selected' && (
                          <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        Mark Selected
                      </Button>
                    )}

                    <Button
                      size="sm"
                      variant="secondary"
                      loading={busyAction === 'rejected'}
                      disabled={isBusy}
                      onClick={() => updateStatus(req._id, 'rejected')}
                      className="text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      {busyAction !== 'rejected' && (
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      {req.status === 'pending' ? 'Decline' : 'Reject'}
                    </Button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      ) : null}

      {/* ── New Referral Request Modal ── */}
      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="referral-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) closeModal();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
        >
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <div>
                <h3
                  id="referral-modal-title"
                  className="text-base font-semibold text-slate-900 dark:text-slate-50"
                >
                  Request a Referral
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Share the role details and attach your latest PDF resume
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                disabled={submitting}
                aria-label="Close referral modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={handleSendRequest}
              className="p-6 space-y-4 overflow-y-auto custom-scrollbar"
            >
              <div>
                <label htmlFor="ref-alumni-select" className="field-label">
                  Select Alumni
                </label>
                <select
                  id="ref-alumni-select"
                  required
                  disabled={loadingAlumni}
                  value={formData.alumniId}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, alumniId: e.target.value }))
                  }
                  className="input-field cursor-pointer disabled:opacity-60"
                >
                  <option value="">
                    {loadingAlumni ? 'Loading alumni contacts...' : 'Choose an alumni contact...'}
                  </option>
                  {alumniList.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.name}
                      {a.company ? ` — ${a.company}` : ''}
                    </option>
                  ))}
                </select>
                {alumniError && (
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 px-3 py-2">
                    <p className="text-xs text-rose-700 dark:text-rose-300">{alumniError}</p>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      loading={loadingAlumni}
                      onClick={() => fetchAlumniList()}
                      className="shrink-0 h-7 px-2.5 text-xs"
                    >
                      {!loadingAlumni && <RefreshCw className="w-3 h-3" aria-hidden="true" />}
                      Retry
                    </Button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="ref-company" className="field-label">
                    Company
                  </label>
                  <input
                    id="ref-company"
                    required
                    type="text"
                    value={formData.company}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, company: e.target.value }))
                    }
                    placeholder="e.g. Google"
                    className="input-field"
                  />
                </div>
                <div>
                  <label htmlFor="ref-role" className="field-label">
                    Job Title
                  </label>
                  <input
                    id="ref-role"
                    required
                    type="text"
                    value={formData.role}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, role: e.target.value }))
                    }
                    placeholder="e.g. Software Engineer Intern"
                    className="input-field"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="ref-job-type" className="field-label">
                  Employment Type
                </label>
                <select
                  id="ref-job-type"
                  value={formData.jobType}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, jobType: e.target.value }))
                  }
                  className="input-field cursor-pointer"
                >
                  <option value="full-time">Full-Time</option>
                  <option value="internship">Internship</option>
                  <option value="part-time">Part-Time</option>
                  <option value="contract">Contract</option>
                </select>
              </div>

              <div>
                <label htmlFor="ref-resume-upload" className="field-label">
                  Resume (PDF, max 5 MB)
                </label>
                <div className="flex items-center gap-3 p-3.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40">
                  <FileText className="w-5 h-5 text-slate-400 shrink-0" aria-hidden="true" />
                  <div className="flex-1 min-w-0">
                    <label
                      htmlFor="ref-resume-upload"
                      className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer block truncate"
                    >
                      {formData.resume ? formData.resume.name : 'Choose a PDF file to upload'}
                    </label>
                    <input
                      ref={resumeInputRef}
                      id="ref-resume-upload"
                      type="file"
                      accept=".pdf,application/pdf"
                      onChange={handleResumeChange}
                      className="sr-only"
                    />
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {formData.resume
                        ? `${(formData.resume.size / (1024 * 1024)).toFixed(2)} MB`
                        : 'PDF format up to 5 MB'}
                    </p>
                  </div>
                  {formData.resume && (
                    <button
                      type="button"
                      onClick={() => {
                        setFormData((prev) => ({ ...prev, resume: null }));
                        if (resumeInputRef.current) resumeInputRef.current.value = '';
                      }}
                      aria-label="Remove selected resume"
                      className="p-1 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="ref-cover-note" className="field-label">
                  Cover Note (optional)
                </label>
                <textarea
                  id="ref-cover-note"
                  rows={3}
                  value={formData.message}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, message: e.target.value }))
                  }
                  placeholder="Briefly share why you are a strong fit and include a job link if helpful..."
                  className="input-field resize-y"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <Button variant="secondary" onClick={closeModal} disabled={submitting}>
                  Cancel
                </Button>
                <Button type="submit" loading={submitting} disabled={submitting}>
                  Submit Request
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Referrals;
