import { useState, useEffect, useContext } from 'react';
import {
  X,
  Briefcase,
  GraduationCap,
  Building2,
  Coins,
  UserCheck,
  Clock,
  ShieldAlert,
  FileText,
} from 'lucide-react';
import api from '../services/api';
import toast from 'react-hot-toast';
import { AuthContext } from '../contexts/AuthContext';
import { getInitials, safeHref } from '../utils/sanitizeUrl';
import Badge from './ui/Badge';
import Button from './ui/Button';

const ROLE_META = {
  student: { label: 'Student', tone: 'indigo' },
  alumni: { label: 'Alumni', tone: 'emerald' },
  collegeAdmin: { label: 'College Admin', tone: 'sky' },
  superAdmin: { label: 'Super Admin', tone: 'amber' },
};

const InfoTile = ({ icon: Icon, label, value }) => (
  <div className="px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
    <div className="flex items-center gap-1.5 mb-0.5">
      <Icon className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" aria-hidden="true" />
      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</span>
    </div>
    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{value}</p>
  </div>
);

const getCollegeId = (ref) => {
  if (!ref) return null;
  if (typeof ref === 'object') return ref._id ? String(ref._id) : null;
  return String(ref);
};

const UserDetailModal = ({ user: u, onClose, onReport }) => {
  const { user: currentUser } = useContext(AuthContext);
  const [reporting, setReporting] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [showReportForm, setShowReportForm] = useState(false);

  const targetUserId = u?._id || null;

  useEffect(() => {
    setReportReason('');
    setShowReportForm(false);
  }, [targetUserId]);

  useEffect(() => {
    if (!u) return;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !reporting) {
        onClose?.();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [u, reporting, onClose]);

  if (!u) return null;

  const isAdmin =
    currentUser?.role === 'collegeAdmin' || currentUser?.role === 'superAdmin';
  const isSelf = Boolean(
    currentUser?._id && u._id && String(currentUser._id) === String(u._id)
  );
  const myCollegeId = getCollegeId(currentUser?.collegeId);
  const targetCollegeId = getCollegeId(u.collegeId);
  const canReport = Boolean(
    !isSelf &&
      currentUser?.role !== 'superAdmin' &&
      u.role !== 'superAdmin' &&
      myCollegeId &&
      targetCollegeId &&
      myCollegeId === targetCollegeId
  );
  const canViewBillingMeta = isAdmin || isSelf;
  const safeResumeUrl = safeHref(u.resume);
  const roleMeta = ROLE_META[u.role] || { label: u.role || 'Member', tone: 'slate' };
  const planLabel = u.planName || u.plan;
  const showPlanBadge = Boolean(
    canViewBillingMeta &&
      typeof planLabel === 'string' &&
      planLabel.trim() &&
      planLabel.trim().toLowerCase() !== 'none'
  );

  const handleBackdropClick = (event) => {
    if (!reporting && event.target === event.currentTarget) {
      onClose?.();
    }
  };

  const handleReportClick = () => {
    if (typeof onReport === 'function') {
      onReport(u);
      return;
    }
    setShowReportForm(true);
  };

  const handleReportSubmit = async (event) => {
    event.preventDefault();
    const trimmedReason = reportReason.trim();
    if (!trimmedReason || !u._id) return;

    setReporting(true);
    try {
      await api.post('/college-admin/reports', {
        targetId: u._id,
        reason: trimmedReason,
      });
      toast.success('Report filed for review.');
      setReportReason('');
      setShowReportForm(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Report submission failed.');
    } finally {
      setReporting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-detail-modal-title"
      onClick={handleBackdropClick}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4 animate-in fade-in"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto custom-scrollbar">
        {/* Sticky Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 sticky top-0 bg-white dark:bg-slate-900 z-10">
          <h3
            id="user-detail-modal-title"
            className="text-base font-semibold text-slate-900 dark:text-slate-50"
          >
            Member Profile
          </h3>
          <div className="flex items-center gap-2">
            {canReport && !showReportForm && (
              <button
                type="button"
                onClick={handleReportClick}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-950 rounded-lg transition-colors"
                title="Report this member"
              >
                <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                Report
              </button>
            )}
            <button
              type="button"
              onClick={() => !reporting && onClose?.()}
              disabled={reporting}
              aria-label="Close member profile"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:pointer-events-none"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {/* Inline Report Form */}
          {canReport && showReportForm && (
            <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                  Report member conduct
                </p>
                <button
                  type="button"
                  onClick={() => !reporting && setShowReportForm(false)}
                  disabled={reporting}
                  aria-label="Cancel report"
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 disabled:opacity-50"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <form onSubmit={handleReportSubmit} className="space-y-3">
                <textarea
                  required
                  rows={3}
                  disabled={reporting}
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="Describe why you are reporting this member..."
                  className="input-field resize-y"
                />
                <div className="flex justify-end gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => !reporting && setShowReportForm(false)}
                    disabled={reporting}
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    type="submit"
                    variant="danger"
                    loading={reporting}
                    disabled={!reportReason.trim()}
                  >
                    Submit Report
                  </Button>
                </div>
              </form>
            </div>
          )}

          {/* Avatar + Identity */}
          <div className="flex items-start gap-4">
            {u.profilePicture ? (
              <img
                src={u.profilePicture}
                alt={u.name || 'Member avatar'}
                className="w-14 h-14 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
            ) : (
              <div className="w-14 h-14 rounded-full bg-indigo-600 text-white text-base font-semibold flex items-center justify-center shrink-0">
                {getInitials(u.name)}
              </div>
            )}

            <div className="flex-1 min-w-0">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50 truncate">
                {u.name || 'Unnamed member'}
              </h2>
              {u.email && (
                <p className="text-sm text-slate-500 dark:text-slate-400 truncate">{u.email}</p>
              )}
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                <Badge tone={roleMeta.tone}>{roleMeta.label}</Badge>
                {showPlanBadge && (
                  <Badge
                    tone={planLabel.trim().toLowerCase() === 'free' ? 'slate' : 'indigo'}
                  >
                    {planLabel} Plan
                  </Badge>
                )}
                {u.isApproved === false && (
                  <Badge tone="amber">
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    Pending Approval
                  </Badge>
                )}
              </div>
            </div>
          </div>

          {/* Info Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {u.collegeId?.name && (
              <InfoTile icon={Building2} label="Institution" value={u.collegeId.name} />
            )}
            {u.pendingCollege && (
              <InfoTile icon={Building2} label="Institution (Pending)" value={u.pendingCollege} />
            )}
            {u.company && <InfoTile icon={Briefcase} label="Company" value={u.company} />}
            {u.currentRole && <InfoTile icon={UserCheck} label="Role / Title" value={u.currentRole} />}
            {u.batch && <InfoTile icon={GraduationCap} label="Batch" value={u.batch} />}
            {u.branch && <InfoTile icon={GraduationCap} label="Branch" value={u.branch} />}
            {canViewBillingMeta && u.tokens !== undefined && (
              <InfoTile icon={Coins} label="AI Tokens" value={`${u.tokens ?? 0} remaining`} />
            )}
          </div>

          {/* Bio */}
          {u.bio && (
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                About
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{u.bio}</p>
            </div>
          )}

          {/* Skills */}
          {Array.isArray(u.skills) && u.skills.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                Skills
              </p>
              <div className="flex flex-wrap gap-1.5">
                {u.skills.map((skill, idx) => (
                  <Badge key={`${skill}-${idx}`} tone="slate">
                    {skill}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Experience */}
          {Array.isArray(u.experience) && u.experience.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                Experience
              </p>
              <div className="space-y-2">
                {u.experience.map((exp, idx) => (
                  <div
                    key={idx}
                    className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800"
                  >
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {exp.role || exp.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {exp.company}
                      {exp.duration ? ` · ${exp.duration}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Projects */}
          {Array.isArray(u.projects) && u.projects.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                Projects
              </p>
              <div className="space-y-2">
                {u.projects.map((project, idx) => (
                  <div
                    key={idx}
                    className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800"
                  >
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {project.title}
                    </p>
                    {project.description && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                        {project.description}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Resume link (validated via safeHref) */}
          {safeResumeUrl && (
            <div className="pt-1">
              <a
                href={safeResumeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                <FileText className="w-4 h-4" aria-hidden="true" />
                View Resume
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default UserDetailModal;
