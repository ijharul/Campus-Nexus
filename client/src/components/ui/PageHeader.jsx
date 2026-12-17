import Badge from './Badge';

export const PageHeader = ({
  title,
  description,
  badge,
  actions,
  className = '',
}) => (
  <div
    className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 mb-6 border-b border-slate-200 dark:border-slate-800 ${className}`}
  >
    <div className="min-w-0">
      <div className="flex items-center gap-2.5 flex-wrap">
        <h1 className="font-editorial text-[28px] leading-tight font-semibold tracking-[-0.015em] text-slate-900 dark:text-slate-50">
          {title}
        </h1>
        {badge &&
          (typeof badge === 'string' ? (
            <Badge tone="indigo">{badge}</Badge>
          ) : (
            badge
          ))}
      </div>
      {description && (
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {description}
        </p>
      )}
    </div>

    {actions && (
      <div className="flex items-center gap-2.5 flex-wrap shrink-0">
        {actions}
      </div>
    )}
  </div>
);

export default PageHeader;
