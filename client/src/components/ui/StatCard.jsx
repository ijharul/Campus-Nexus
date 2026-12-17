import { Link } from 'react-router-dom';

const TONE_STYLES = {
  indigo: {
    iconWrap: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border-indigo-100 dark:border-indigo-900/60',
  },
  emerald: {
    iconWrap: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/60',
  },
  amber: {
    iconWrap: 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border-amber-100 dark:border-amber-900/60',
  },
  rose: {
    iconWrap: 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border-rose-100 dark:border-rose-900/60',
  },
  sky: {
    iconWrap: 'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 border-sky-100 dark:border-sky-900/60',
  },
};

export const StatCard = ({
  label,
  value,
  subtext,
  icon: Icon,
  tone = 'indigo',
  to,
  className = '',
}) => {
  const styles = TONE_STYLES[tone] || TONE_STYLES.indigo;

  const content = (
    <div
      className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm dark:shadow-[inset_0_1px_0_rgba(255,248,238,0.04)] transition-colors duration-150 ${
        to ? 'hover:border-indigo-300 dark:hover:border-indigo-700 cursor-pointer' : ''
      } ${className}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
            {label}
          </p>
          <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            {value ?? '—'}
          </p>
          {subtext && (
            <p className="mt-1 text-xs leading-snug text-slate-500 dark:text-slate-400">
              {subtext}
            </p>
          )}
        </div>

        {Icon && (
          <div
            className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${styles.iconWrap}`}
          >
            <Icon className="w-5 h-5" aria-hidden="true" />
          </div>
        )}
      </div>
    </div>
  );

  if (to) {
    return (
      <Link to={to} className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-xl">
        {content}
      </Link>
    );
  }

  return content;
};

export default StatCard;
