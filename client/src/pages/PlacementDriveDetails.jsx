import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  Briefcase,
  Calendar,
  Users,
  ArrowLeft,
  Download,
  CheckCircle2,
  XCircle,
  Award,
  AlertCircle,
  RefreshCw,
  Loader2,
  GraduationCap,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import { formatDate, getInitials, safeHref } from '../utils/sanitizeUrl';

const isCanceledError = (error) =>
  error?.code === 'ERR_CANCELED' || error?.name === 'CanceledError';

const getDeadlineEndOfDay = (deadline) => {
  if (!deadline) return null;
  if (typeof deadline === 'string') {
    const match = deadline.match(/^(\d{4})-(\d{2})-(\d{2})(?:T00:00:00(?:\.000)?Z)?$/);
    if (match) {
      return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 23, 59, 59, 999);
    }
  }
  const parsed = new Date(deadline);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate(),
    23,
    59,
    59,
    999
  );
};

const isDriveActive = (deadline) => {
  const endOfDay = getDeadlineEndOfDay(deadline);
  if (!endOfDay) return false;
  return endOfDay >= new Date();
};

const escapeCsvCell = (value) => {
  let str = value == null ? '' : String(value);
  // Mitigate spreadsheet CSV formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  // RFC-4180 quoting
  if (/[",\r\n]/.test(str)) {
    str = `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const STATUS_BADGE_TONE = {
  selected: 'emerald',
  shortlisted: 'amber',
  rejected: 'rose',
  applied: 'sky',
};

const PlacementDriveDetails = () => {
  const { id } = useParams();
  const [drive, setDrive] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [updatingIds, setUpdatingIds] = useState(() => new Set());
  const controllerRef = useRef(null);

  const fetchDrive = useCallback(async () => {
    if (!id) {
      setError('Invalid placement drive identifier.');
      setLoading(false);
      return;
    }

    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      const { data } = await api.get(`/drives/${encodeURIComponent(id)}`, {
        signal: controller.signal,
      });
      setDrive(data || null);
    } catch (err) {
      if (isCanceledError(err)) return;
      const message =
        err.response?.data?.message || 'Failed to load placement drive details.';
      setError(message);
      setDrive(null);
    } finally {
      if (controllerRef.current === controller) {
        setLoading(false);
      }
    }
  }, [id]);

  useEffect(() => {
    fetchDrive();
    return () => {
      controllerRef.current?.abort();
    };
  }, [fetchDrive]);

  const updateStatus = async (studentId, nextStatus) => {
    if (!studentId || !id) return;
    const key = String(studentId);
    if (updatingIds.has(key)) return;

    setUpdatingIds((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });

    try {
      await api.put(`/drives/${encodeURIComponent(id)}/status`, {
        studentId,
        status: nextStatus,
      });

      setDrive((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          applications: (prev.applications || []).map((app) => {
            const appStudentId =
              app?.studentId && typeof app.studentId === 'object'
                ? app.studentId._id
                : app?.studentId;
            if (appStudentId != null && String(appStudentId) === key) {
              return { ...app, status: nextStatus };
            }
            return app;
          }),
        };
      });

      toast.success(`Applicant marked as ${nextStatus}.`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update applicant status.');
    } finally {
      setUpdatingIds((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  };

  const handleExportCsv = () => {
    const applications = drive?.applications || [];
    if (applications.length === 0) return;

    const headers = ['Name', 'Email', 'Branch', 'Year', 'Status'];
    const rows = applications.map((app) => {
      const student =
        app?.studentId && typeof app.studentId === 'object' ? app.studentId : null;
      return [
        student?.name || 'Former Student',
        student?.email || '',
        student?.branch || '',
        student?.year != null ? String(student.year) : '',
        app?.status || 'applied',
      ]
        .map(escapeCsvCell)
        .join(',');
    });

    const csvContent = [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob(['\uFEFF', csvContent], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);

    const safeCompanySlug =
      (drive?.companyName || 'placement-drive')
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'placement-drive';

    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${safeCompanySlug}-applicants.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 100);

    toast.success('Applicant CSV exported.');
  };

  if (loading) {
    return (
      <div className="space-y-6 pb-12" aria-busy="true" aria-label="Loading placement drive">
        <div className="h-5 w-36 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
        <div className="h-10 w-72 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            {[1, 2, 3].map((item) => (
              <Card key={item} className="p-5 animate-pulse">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-full bg-slate-200 dark:bg-slate-800" />
                    <div className="space-y-2">
                      <div className="h-4 w-36 bg-slate-200 dark:bg-slate-800 rounded" />
                      <div className="h-3 w-28 bg-slate-100 dark:bg-slate-800/70 rounded" />
                    </div>
                  </div>
                  <div className="h-8 w-28 bg-slate-200 dark:bg-slate-800 rounded-lg" />
                </div>
              </Card>
            ))}
          </div>
          <Card className="p-6 h-72 animate-pulse">
            <div className="space-y-4">
              <div className="h-4 w-32 bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="h-20 w-full bg-slate-100 dark:bg-slate-800/70 rounded" />
              <div className="h-10 w-full bg-slate-200 dark:bg-slate-800 rounded-lg" />
            </div>
          </Card>
        </div>
      </div>
    );
  }

  if (error || !drive) {
    return (
      <div className="max-w-2xl mx-auto py-8 space-y-6">
        <Link
          to="/admin/drives"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to All Drives
        </Link>

        <Card>
          <CardContent className="py-12 text-center flex flex-col items-center">
            <div className="w-12 h-12 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center mb-4">
              <AlertCircle className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
              {error ? 'Unable to load placement drive' : 'Placement drive not found'}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-md">
              {error || 'This placement drive may have been removed or is no longer available.'}
            </p>
            <div className="mt-6 flex items-center justify-center gap-3 flex-wrap">
              <Button variant="primary" onClick={fetchDrive}>
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                Retry
              </Button>
              <Link to="/admin/drives" className="btn-secondary">
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                Back to All Drives
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const applications = drive.applications || [];
  const branches = (drive.eligibility?.branches || []).filter(Boolean);
  const skills = (drive.eligibility?.skills || []).filter(Boolean);
  const active = isDriveActive(drive.deadline);

  return (
    <div className="space-y-6 pb-12 animate-in fade-in slide-in-from-bottom-4">
      <div>
        <Link
          to="/admin/drives"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to All Drives
        </Link>
      </div>

      <PageHeader
        title={drive.companyName || 'Placement Drive'}
        description={
          <span className="inline-flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-1">
            <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 font-medium">
              <Briefcase className="w-4 h-4 text-slate-400" aria-hidden="true" />
              {drive.role || 'Role not specified'}
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
              <Calendar className="w-4 h-4 text-slate-400" aria-hidden="true" />
              Deadline: {formatDate(drive.deadline)}
            </span>
          </span>
        }
        badge={
          <Badge tone={active ? 'emerald' : 'slate'}>
            {active ? 'Open' : 'Closed'}
          </Badge>
        }
        actions={
          <Button
            variant="secondary"
            onClick={handleExportCsv}
            disabled={applications.length === 0}
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Export Applicant CSV
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Applicant Pool */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50 flex items-center gap-2">
              <Users className="w-5 h-5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              Applicant Pool
            </h2>
            <Badge tone="slate">
              {applications.length} {applications.length === 1 ? 'Student' : 'Students'}
            </Badge>
          </div>

          {applications.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No applications received yet"
              description="Students who apply to this placement drive will appear here for shortlisting and final selection."
            />
          ) : (
            <div className="space-y-3">
              {applications.map((app, index) => {
                const student =
                  app?.studentId && typeof app.studentId === 'object'
                    ? app.studentId
                    : null;
                const studentId =
                  student?._id ||
                  (typeof app?.studentId === 'string' ? app.studentId : null);
                const studentName = student?.name || 'Former Student';
                const avatarUrl = safeHref(student?.profilePicture);
                const status = app?.status || 'applied';
                const statusTone = STATUS_BADGE_TONE[status] || 'slate';
                const isUpdating = Boolean(studentId && updatingIds.has(String(studentId)));
                const metaParts = [
                  student?.branch || null,
                  student?.year != null ? `Year ${student.year}` : null,
                ].filter(Boolean);

                return (
                  <Card key={app?._id || studentId || `applicant-${index}`}>
                    <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5 min-w-0">
                        {avatarUrl ? (
                          <img
                            src={avatarUrl}
                            alt={studentName}
                            className="w-11 h-11 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900/60 text-indigo-600 dark:text-indigo-400 text-xs font-semibold flex items-center justify-center shrink-0">
                            {getInitials(student?.name)}
                          </div>
                        )}

                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">
                            {studentName}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {student?.email || 'Account unavailable'}
                          </p>
                          {metaParts.length > 0 && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                              {metaParts.join(' · ')}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        <Badge tone={statusTone} className="capitalize">
                          {status}
                        </Badge>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateStatus(studentId, 'shortlisted')}
                            disabled={!studentId || isUpdating || status === 'shortlisted'}
                            aria-label={`Shortlist ${studentName}`}
                            title={
                              !studentId
                                ? 'Student account no longer exists'
                                : status === 'shortlisted'
                                ? 'Already shortlisted'
                                : 'Shortlist applicant'
                            }
                            className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-45 disabled:cursor-not-allowed ${
                              status === 'shortlisted'
                                ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 hover:text-amber-600 dark:hover:text-amber-400 hover:border-amber-200 dark:hover:border-amber-800'
                            }`}
                          >
                            {isUpdating ? (
                              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                            ) : (
                              <Award className="w-4 h-4" aria-hidden="true" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => updateStatus(studentId, 'selected')}
                            disabled={!studentId || isUpdating || status === 'selected'}
                            aria-label={`Select ${studentName}`}
                            title={
                              !studentId
                                ? 'Student account no longer exists'
                                : status === 'selected'
                                ? 'Already selected'
                                : 'Select applicant'
                            }
                            className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-45 disabled:cursor-not-allowed ${
                              status === 'selected'
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-600 dark:hover:text-emerald-400 hover:border-emerald-200 dark:hover:border-emerald-800'
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            onClick={() => updateStatus(studentId, 'rejected')}
                            disabled={!studentId || isUpdating || status === 'rejected'}
                            aria-label={`Reject ${studentName}`}
                            title={
                              !studentId
                                ? 'Student account no longer exists'
                                : status === 'rejected'
                                ? 'Already rejected'
                                : 'Reject applicant'
                            }
                            className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-45 disabled:cursor-not-allowed ${
                              status === 'rejected'
                                ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-200 dark:hover:border-rose-800'
                            }`}
                          >
                            <XCircle className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Drive Details & Eligibility */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Role Overview</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <p className="section-label mb-2">Description</p>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {drive.description?.trim() ||
                    'No detailed description was provided for this drive.'}
                </p>
              </div>

              <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-4">
                <p className="section-label">Eligibility Rules</p>

                <div className="flex items-center justify-between rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 px-3.5 py-2.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                    <GraduationCap className="w-4 h-4 text-slate-400" aria-hidden="true" />
                    Minimum CGPA
                  </span>
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                    {drive.eligibility?.minCGPA != null && Number(drive.eligibility.minCGPA) > 0
                      ? drive.eligibility.minCGPA
                      : 'Any'}
                  </span>
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
                    Target Branches
                  </p>
                  {branches.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {branches.map((branch, idx) => (
                        <Badge key={`${branch}-${idx}`} tone="indigo">
                          {branch}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Open to all branches
                    </p>
                  )}
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
                    Required Skills
                  </p>
                  {skills.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {skills.map((skill, idx) => (
                        <Badge key={`${skill}-${idx}`} tone="emerald">
                          {skill}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      No specific skills listed
                    </p>
                  )}
                </div>
              </div>

              <div className="border-t border-slate-200 dark:border-slate-800 pt-5">
                <Button
                  variant="secondary"
                  className="w-full"
                  onClick={handleExportCsv}
                  disabled={applications.length === 0}
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  Export Applicant CSV
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default PlacementDriveDetails;
