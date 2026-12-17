import { useEffect, useId } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import Button from '../ui/Button';

const ConfirmModal = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  confirmVariant = 'primary',
  loading = false,
  showReason = false,
  reasonLabel = 'Reason (optional)',
  reasonPlaceholder = '',
  reasonValue = '',
  onReasonChange,
  onConfirm,
  onCancel,
}) => {
  const titleId = useId();
  const descriptionId = useId();
  const reasonId = useId();

  useEffect(() => {
    if (!open) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !loading) {
        onCancel?.();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, loading, onCancel]);

  if (!open) return null;

  const isDanger = confirmVariant === 'danger';

  const handleBackdropClick = (event) => {
    if (!loading && event.target === event.currentTarget) {
      onCancel?.();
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
        aria-describedby={description ? descriptionId : undefined}
        className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden animate-in slide-in-from-bottom-4"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            {isDanger && (
              <div className="w-9 h-9 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 mt-0.5">
                <AlertTriangle className="w-4 h-4" aria-hidden="true" />
              </div>
            )}
            <div className="min-w-0">
              <h3
                id={titleId}
                className="text-base font-semibold text-slate-900 dark:text-slate-50"
              >
                {title}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={() => !loading && onCancel?.()}
            disabled={loading}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {description && (
            <p
              id={descriptionId}
              className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed"
            >
              {description}
            </p>
          )}

          {showReason && (
            <div>
              <label
                htmlFor={reasonId}
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {reasonLabel}
              </label>
              <textarea
                id={reasonId}
                rows={3}
                disabled={loading}
                value={reasonValue}
                onChange={(e) => onReasonChange?.(e.target.value)}
                placeholder={reasonPlaceholder}
                className="input-field resize-none"
              />
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
          <Button
            variant="secondary"
            size="md"
            disabled={loading}
            onClick={() => onCancel?.()}
          >
            {cancelLabel}
          </Button>
          <Button
            variant={confirmVariant}
            size="md"
            loading={loading}
            onClick={() => onConfirm?.()}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmModal;
