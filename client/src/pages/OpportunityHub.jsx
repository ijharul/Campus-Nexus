import { useState, useEffect, useContext, useCallback, useRef } from 'react';
import api from '../services/api';
import toast from 'react-hot-toast';
import { AuthContext } from '../contexts/AuthContext';
import {
  Briefcase,
  Calendar,
  Search,
  CheckCircle2,
  Lock,
  Building2,
  GraduationCap,
  AlertCircle,
  RefreshCw,
  Send,
  Layers,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import { Card, CardContent, CardFooter } from '../components/ui/Card';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import { formatDate, getInitials } from '../utils/sanitizeUrl';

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

const isDriveExpired = (deadline) => {
  const endOfDay = getDeadlineEndOfDay(deadline);
  if (!endOfDay) return true;
  return new Date() > endOfDay;
};

const getAppStudentId = (application) =>
  application?.studentId && typeof application.studentId === 'object'
    ? application.studentId._id
    : application?.studentId;

const STATUS_BADGE_TONE = {
  selected: 'emerald',
  shortlisted: 'amber',
  rejected: 'rose',
  applied: 'sky',
};

const FILTER_TABS = [
  { id: 'all', label: 'All' },
  { id: 'open', label: 'Open' },
  { id: 'applied', label: 'Applied' },
];

const OpportunityHub = () => {
  const { user } = useContext(AuthContext);
  const [drives, setDrives] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [applyingIds, setApplyingIds] = useState(() => new Set());
  const controllerRef = useRef(null);

  const fetchDrives = useCallback(async ({ silent = false } = {}) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    if (!silent) {
      setLoading(true);
      setError(null);
    }

    try {
      const { data } = await api.get('/drives', { signal: controller.signal });
      setDrives(Array.isArray(data) ? data : []);
      setError(null);
    } catch (err) {
      if (isCanceledError(err)) return;
      const message = err.response?.data?.message || 'Failed to load placement opportunities.';
      if (!silent) {
        setError(message);
      }
      toast.error(message);
    } finally {
      if (controllerRef.current === controller) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchDrives();
    return () => {
      controllerRef.current?.abort();
    };
  }, [fetchDrives]);

  const handleApply = async (driveId) => {
    if (!driveId) return;
    const key = String(driveId);
    if (applyingIds.has(key)) return;

    setApplyingIds((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });

    try {
      await api.post(`/drives/${encodeURIComponent(driveId)}/apply`);
      toast.success('Application submitted successfully.');

      if (user?._id) {
        setDrives((prev) =>
          prev.map((drive) => {
            if (String(drive._id) !== key) return drive;
            const existingApps = drive.applications || [];
            const alreadyPresent = existingApps.some((a) => {
              const sid = getAppStudentId(a);
              return sid != null && String(sid) === String(user._id);
            });
            if (alreadyPresent) return drive;
            return {
              ...drive,
              applications: [
                ...existingApps,
                { studentId: user._id, status: 'applied', appliedAt: new Date().toISOString() },
              ],
            };
          })
        );
      }

      fetchDrives({ silent: true });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to submit application.');
    } finally {
      setApplyingIds((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  };

  const openDrivesCount = drives.filter((drive) => !isDriveExpired(drive.deadline)).length;
  const appliedCount = user?._id
    ? drives.filter((drive) =>
        (drive.applications || []).some((a) => {
          const sid = getAppStudentId(a);
          return sid != null && String(sid) === String(user._id);
        })
      ).length
    : 0;

  const normalizedQuery = searchTerm.trim().toLowerCase();
  const filteredDrives = drives.filter((drive) => {
    const expired = isDriveExpired(drive.deadline);
    const applications = drive.applications || [];
    const hasApplied = Boolean(
      user?._id &&
        applications.some((a) => {
          const sid = getAppStudentId(a);
          return sid != null && String(sid) === String(user._id);
        })
    );

    if (activeFilter === 'open' && expired) return false;
    if (activeFilter === 'applied' && !hasApplied) return false;

    if (!normalizedQuery) return true;

    const company = String(drive.companyName || '').toLowerCase();
    const role = String(drive.role || '').toLowerCase();
    const skills = (drive.eligibility?.skills || []).map((skill) =>
      String(skill || '').toLowerCase()
    );

    return (
      company.includes(normalizedQuery) ||
      role.includes(normalizedQuery) ||
      skills.some((skill) => skill.includes(normalizedQuery))
    );
  });

  return (
    <div className="space-y-6 pb-12 animate-in fade-in slide-in-from-bottom-4">
      <PageHeader
        title="Opportunity Hub"
        description="Browse campus placement drives, review eligibility requirements, and track your application status."
        badge={
          !loading && !error ? (
            <Badge tone="emerald">
              {openDrivesCount} Open {openDrivesCount === 1 ? 'Drive' : 'Drives'}
            </Badge>
          ) : undefined
        }
        actions={
          !loading && !error && appliedCount > 0 ? (
            <Badge tone="indigo">
              {appliedCount} Applied
            </Badge>
          ) : undefined
        }
      />

      {/* Search & Filter Toolbar */}
      <Card>
        <CardContent className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex-1 max-w-lg">
            <Input
              id="opportunity-search"
              type="search"
              icon={Search}
              aria-label="Search opportunities by company, role, or skill"
              placeholder="Search by company, role, or required skill..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div
            className="tab-switcher self-start md:self-auto"
            role="group"
            aria-label="Filter opportunities"
          >
            {FILTER_TABS.map((tab) => {
              const isSelected = activeFilter === tab.id;
              const count =
                tab.id === 'all'
                  ? drives.length
                  : tab.id === 'open'
                  ? openDrivesCount
                  : appliedCount;

              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFilter(tab.id)}
                  aria-pressed={isSelected}
                  className={`tab-btn inline-flex items-center gap-1.5 ${
                    isSelected ? 'tab-btn-active' : 'tab-btn-inactive'
                  }`}
                >
                  <span>{tab.label}</span>
                  {!loading && !error && (
                    <span className="text-[11px] text-slate-400 dark:text-slate-500">
                      ({count})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Error State */}
      {error && !loading && (
        <Card className="border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20">
          <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle
                className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <h2 className="text-sm font-semibold text-rose-900 dark:text-rose-200">
                  Could not load placement drives
                </h2>
                <p className="text-sm text-rose-700 dark:text-rose-300 mt-0.5">{error}</p>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={() => fetchDrives()}>
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div
          className="grid grid-cols-1 md:grid-cols-2 gap-5"
          aria-busy="true"
          aria-label="Loading opportunities"
        >
          {[1, 2, 3, 4].map((placeholder) => (
            <Card key={placeholder} className="p-6 animate-pulse">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-xl bg-slate-200 dark:bg-slate-800" />
                  <div className="space-y-2">
                    <div className="h-4 w-36 bg-slate-200 dark:bg-slate-800 rounded" />
                    <div className="h-3.5 w-28 bg-slate-100 dark:bg-slate-800/70 rounded" />
                  </div>
                </div>
                <div className="h-5 w-16 bg-slate-200 dark:bg-slate-800 rounded-full" />
              </div>
              <div className="mt-5 h-10 bg-slate-100 dark:bg-slate-800/70 rounded" />
              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="h-14 bg-slate-100 dark:bg-slate-800/70 rounded-lg" />
                <div className="h-14 bg-slate-100 dark:bg-slate-800/70 rounded-lg" />
              </div>
              <div className="mt-5 h-10 bg-slate-200 dark:bg-slate-800 rounded-lg" />
            </Card>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && filteredDrives.length === 0 && (
        <EmptyState
          icon={Building2}
          title={
            drives.length === 0
              ? 'No placement drives posted yet'
              : 'No matching opportunities found'
          }
          description={
            drives.length === 0
              ? 'Your college placement cell has not published any drives yet. Check back soon for new openings.'
              : 'Try searching for another company, role, or skill, or clear your active filter.'
          }
          action={
            drives.length > 0 ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setSearchTerm('');
                  setActiveFilter('all');
                }}
              >
                Reset Filters
              </Button>
            ) : undefined
          }
        />
      )}

      {/* Opportunities Grid */}
      {!loading && !error && filteredDrives.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredDrives.map((drive) => {
            const applications = drive.applications || [];
            const myApplication = user?._id
              ? applications.find((a) => {
                  const sid = getAppStudentId(a);
                  return sid != null && String(sid) === String(user._id);
                })
              : undefined;
            const hasApplied = Boolean(myApplication);
            const isExpired = isDriveExpired(drive.deadline);
            const isApplying = applyingIds.has(String(drive._id));

            const skills = (drive.eligibility?.skills || []).filter(Boolean);
            const branches = (drive.eligibility?.branches || []).filter(Boolean);
            const minCGPA = drive.eligibility?.minCGPA;
            const applicationStatus = myApplication?.status || 'applied';

            return (
              <Card key={drive._id} className="flex flex-col justify-between">
                <CardContent className="space-y-5 flex-1">
                  {/* Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900/60 text-indigo-600 dark:text-indigo-400 font-bold text-sm flex items-center justify-center shrink-0">
                        {getInitials(drive.companyName)}
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50 truncate">
                          {drive.companyName || 'Company'}
                        </h2>
                        <p className="text-sm text-slate-600 dark:text-slate-400 flex items-center gap-1.5 mt-0.5 truncate">
                          <Briefcase className="w-3.5 h-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                          <span className="truncate">{drive.role || 'Role not specified'}</span>
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {hasApplied ? (
                        <Badge tone="emerald">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Applied
                        </Badge>
                      ) : (
                        <Badge tone={isExpired ? 'slate' : 'indigo'}>
                          {isExpired ? 'Closed' : 'Open'}
                        </Badge>
                      )}
                    </div>
                  </div>

                  {/* Description */}
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-3">
                    {drive.description?.trim() ||
                      'Review the eligibility details below and submit your application before the deadline.'}
                  </p>

                  {/* Eligibility Summary */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 px-3.5 py-2.5">
                      <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
                        Min. CGPA
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-50">
                        {minCGPA != null && Number(minCGPA) > 0 ? `${minCGPA} CGPA` : 'No minimum'}
                      </p>
                    </div>

                    <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 px-3.5 py-2.5">
                      <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                        Deadline
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-50">
                        {formatDate(drive.deadline)}
                      </p>
                    </div>
                  </div>

                  {/* Branches */}
                  {branches.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 mr-1">
                        <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                        Branches:
                      </span>
                      {branches.map((branch, idx) => (
                        <Badge key={`${branch}-${idx}`} tone="indigo">
                          {branch}
                        </Badge>
                      ))}
                    </div>
                  )}

                  {/* Skills */}
                  {skills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {skills.map((skill, idx) => (
                        <Badge key={`${skill}-${idx}`} tone="slate">
                          {skill}
                        </Badge>
                      ))}
                    </div>
                  )}
                </CardContent>

                <CardFooter className="flex items-center justify-between gap-3">
                  {hasApplied ? (
                    <>
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                        Application Status
                      </span>
                      <Badge
                        tone={STATUS_BADGE_TONE[applicationStatus] || 'slate'}
                        className="capitalize"
                      >
                        {applicationStatus}
                      </Badge>
                    </>
                  ) : isExpired ? (
                    <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <Lock className="w-4 h-4" aria-hidden="true" />
                      <span>Applications closed on {formatDate(drive.deadline)}</span>
                    </div>
                  ) : (
                    <Button
                      variant="primary"
                      className="w-full"
                      loading={isApplying}
                      onClick={() => handleApply(drive._id)}
                    >
                      {!isApplying && <Send className="w-4 h-4" aria-hidden="true" />}
                      {isApplying ? 'Submitting Application...' : 'Apply Now'}
                    </Button>
                  )}
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default OpportunityHub;
