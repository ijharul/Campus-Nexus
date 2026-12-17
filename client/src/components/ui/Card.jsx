export const Card = ({ className = '', children, ...props }) => (
  <div
    className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm dark:shadow-[inset_0_1px_0_rgba(255,248,238,0.04)] ${className}`}
    {...props}
  >
    {children}
  </div>
);

export const CardHeader = ({ className = '', children, ...props }) => (
  <div
    className={`px-6 py-4 border-b border-slate-200 dark:border-slate-800 ${className}`}
    {...props}
  >
    {children}
  </div>
);

export const CardTitle = ({ className = '', children, ...props }) => (
  <h3
    className={`text-base font-semibold text-slate-900 dark:text-slate-50 ${className}`}
    {...props}
  >
    {children}
  </h3>
);

export const CardDescription = ({ className = '', children, ...props }) => (
  <p
    className={`text-sm text-slate-500 dark:text-slate-400 mt-0.5 ${className}`}
    {...props}
  >
    {children}
  </p>
);

export const CardContent = ({ className = '', children, ...props }) => (
  <div className={`p-6 ${className}`} {...props}>
    {children}
  </div>
);

export const CardFooter = ({ className = '', children, ...props }) => (
  <div
    className={`px-6 py-4 bg-slate-50 dark:bg-slate-900/60 border-t border-slate-200 dark:border-slate-800 rounded-b-xl ${className}`}
    {...props}
  >
    {children}
  </div>
);

export default Card;
