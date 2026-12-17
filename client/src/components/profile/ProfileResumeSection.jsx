import { FileText, Upload, ExternalLink, X } from 'lucide-react';
import { safeHref } from '../../utils/sanitizeUrl';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../ui/Card';

const ProfileResumeSection = ({
  resumeUrl,
  resumeFile,
  onResumeChange,
  onClearResume,
}) => {
  const safeResumeHref = safeHref(resumeUrl);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/60 flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <CardTitle>Resume / CV</CardTitle>
            <CardDescription>
              Upload a PDF resume (up to 5MB) to share during referral and placement applications.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex flex-col sm:flex-row items-center gap-5 p-5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-dashed border-slate-300 dark:border-slate-700">
          <div className="w-12 h-12 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center shrink-0">
            <Upload className="w-5 h-5" aria-hidden="true" />
          </div>

          <div className="flex-1 w-full space-y-2 text-center sm:text-left">
            <label htmlFor="profile-resume-upload" className="block">
              <span className="sr-only">Upload PDF resume</span>
              <input
                id="profile-resume-upload"
                type="file"
                accept="application/pdf"
                onChange={onResumeChange}
                className="block w-full text-sm text-slate-600 dark:text-slate-400 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-600 file:text-white hover:file:bg-indigo-700 file:cursor-pointer cursor-pointer"
              />
            </label>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              PDF format only &middot; Maximum file size 5MB.
            </p>

            {resumeFile && (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                <span className="truncate max-w-[260px]">Ready to upload: {resumeFile.name}</span>
                <button
                  type="button"
                  onClick={onClearResume}
                  aria-label="Remove selected resume"
                  className="text-emerald-600 hover:text-emerald-800 dark:hover:text-emerald-200 shrink-0"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>

        {safeResumeHref && (
          <div className="flex items-center justify-between gap-4 p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2.5 min-w-0">
              <FileText className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" aria-hidden="true" />
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300 truncate">
                Current uploaded resume
              </span>
            </div>
            <a
              href={safeResumeHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline shrink-0"
            >
              View PDF
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default ProfileResumeSection;
