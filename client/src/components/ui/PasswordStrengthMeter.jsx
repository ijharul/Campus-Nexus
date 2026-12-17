import { Check, AlertCircle } from 'lucide-react';
import { evaluatePassword } from '../../utils/passwordPolicy';

const STRENGTH_META = {
  0: {
    label: 'Very weak',
    barClass: 'bg-rose-500 dark:bg-rose-400',
    textClass: 'text-rose-600 dark:text-rose-400',
  },
  1: {
    label: 'Weak',
    barClass: 'bg-rose-500 dark:bg-rose-400',
    textClass: 'text-rose-600 dark:text-rose-400',
  },
  2: {
    label: 'Fair',
    barClass: 'bg-amber-500 dark:bg-amber-400',
    textClass: 'text-amber-600 dark:text-amber-400',
  },
  3: {
    label: 'Good',
    barClass: 'bg-sky-500 dark:bg-sky-400',
    textClass: 'text-sky-600 dark:text-sky-400',
  },
  4: {
    label: 'Strong',
    barClass: 'bg-emerald-500 dark:bg-emerald-400',
    textClass: 'text-emerald-600 dark:text-emerald-400',
  },
};

const SEGMENTS = [1, 2, 3, 4];

const PasswordStrengthMeter = ({ password = '', alwaysShow = false, className = '' }) => {
  const value = typeof password === 'string' ? password : '';

  if (!alwaysShow && value.length === 0) {
    return null;
  }

  const { rules, score, isCommon } = evaluatePassword(value);
  const hasInput = value.length > 0;
  const filledSegments = hasInput ? Math.max(1, score) : 0;
  const meta = STRENGTH_META[score] || STRENGTH_META[0];
  const strengthLabel = !hasInput
    ? 'Not set'
    : isCommon
      ? 'Too common'
      : meta.label;

  return (
    <div
      className={`p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2.5 ${className}`}
      aria-live="polite"
    >
      {/* Header + 4-Segment Strength Bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-medium text-slate-600 dark:text-slate-400">
            Password strength
          </span>
          <span
            className={`font-semibold ${
              hasInput ? meta.textClass : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            {strengthLabel}
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="Password strength"
          aria-valuemin={0}
          aria-valuemax={4}
          aria-valuenow={score}
          aria-valuetext={strengthLabel}
          className="grid grid-cols-4 gap-1.5"
        >
          {SEGMENTS.map((segment) => {
            const active = segment <= filledSegments;
            return (
              <div
                key={segment}
                className={`h-1.5 rounded-full transition-colors duration-200 ${
                  active ? meta.barClass : 'bg-slate-200 dark:bg-slate-800'
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* Common Password Warning */}
      {isCommon && (
        <div className="flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Common password detected — please pick a more unique combination.</span>
        </div>
      )}

      {/* Compact 2x2 Rule Checklist */}
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5">
        {rules.map((rule) => (
          <li
            key={rule.id}
            className={`flex items-center gap-2 text-xs transition-colors ${
              rule.met
                ? 'text-slate-700 dark:text-slate-200'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <span
              className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                rule.met
                  ? 'bg-emerald-50 dark:bg-emerald-950/70 border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400'
                  : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-transparent'
              }`}
              aria-hidden="true"
            >
              <Check className="w-2.5 h-2.5 stroke-[2.75]" />
            </span>
            <span className="leading-snug">{rule.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default PasswordStrengthMeter;
