import { useState, useEffect } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import api from '../services/api';
import toast from 'react-hot-toast';
import Button from './ui/Button';

const ReportModal = ({ targetUser, onClose, onSuccess }) => {
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);

  const targetUserId = targetUser?._id || null;

  useEffect(() => {
    setReason('');
  }, [targetUserId]);

  useEffect(() => {
    if (!targetUser) return;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !loading) {
        onClose?.();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [targetUser, loading, onClose]);

  if (!targetUser) return null;

  const handleBackdropClick = (event) => {
    if (!loading && event.target === event.currentTarget) {
      onClose?.();
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const trimmedReason = reason.trim();
    if (!trimmedReason || !targetUser._id) return;

    setLoading(true);
    try {
      await api.post('/college-admin/reports', {
        targetId: targetUser._id,
        reason: trimmedReason,
      });
      toast.success('Report submitted. Our moderation team will review it shortly.');
      if (onSuccess) onSuccess();
      onClose?.();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit report.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      onClick={handleBackdropClick}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4 animate-in fade-in"
    >
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <ShieldAlert className="w-4 h-4" aria-hidden="true" />
            </div>
            <h3
              id="report-modal-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-50"
            >
              Report Member
            </h3>
          </div>
          <button
            type="button"
            onClick={() => !loading && onClose?.()}
            disabled={loading}
            aria-label="Close report dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:pointer-events-none"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            You are reporting{' '}
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {targetUser.name || 'this member'}
            </span>
            . Please provide specific details so your campus administrator can review this report.
          </p>

          <div>
            <label
              htmlFor="report-reason"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Reason for report
            </label>
            <textarea
              id="report-reason"
              required
              rows={4}
              disabled={loading}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Describe the issue (e.g., harassment, impersonation, inappropriate content)..."
              className="input-field resize-y min-h-[110px]"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button
              variant="secondary"
              onClick={() => !loading && onClose?.()}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              loading={loading}
              disabled={!reason.trim()}
            >
              Submit Report
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ReportModal;
