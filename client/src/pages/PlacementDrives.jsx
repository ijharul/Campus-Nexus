import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  Building2,
  Briefcase,
  Calendar,
  Users,
  Plus,
  Search,
  Award,
  CheckCircle2,
  ArrowUpRight,
  AlertCircle,
  RefreshCw,
  GraduationCap,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import { Card, CardContent } from '../components/ui/Card';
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

const isDriveActive = (deadline) => {
  const endOfDay = getDeadlineEndOfDay(deadline);
  if (!endOfDay) return false;
  return endOfDay >= new Date();
};

const STATUS_FILTERS = [
  { id: 'all', label: 'All Drives' },
  { id: 'active', label: 'Active' },
  { id: 'closed', label: 'Closed' },
];

const PlacementDrives = () => {
  const [drives, setDrives] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const controllerRef = useRef(null);

  const fetchDrives = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      const { data } = await api.get('/drives', { signal: controller.signal });
      setDrives(Array.isArray(data) ? data : []);
    } catch (err) {
      if (isCanceledError(err)) return;
      const message = err.response?.data?.message || 'Failed to load placement drives.';
      setError(message);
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

  const activeDrivesCount = drives.filter((drive) => isDriveActive(drive.deadline)).length;
  const closedDrivesCount = drives.length - activeDrivesCount;

  const totalApplicants = drives.reduce(
    (sum, drive) => sum + (drive.applications || []).length,
    0
  );
  const shortlistedCount = drives.reduce(
    (sum, drive) =>
      sum + (drive.applications || []).filter((app) => app?.status === 'shortlisted').length,
    0
  );
  const selectedCount = drives.reduce(
    (sum, drive) =>
      sum + (drive.applications || []).filter((app) => app?.status === 'selected').length,
    0
  );

  const normalizedQuery = searchTerm.trim().toLowerCase();
  const filteredDrives = drives.filter((drive) => {
    const active = isDriveActive(drive.deadline);
    if (statusFilter === 'active' && !active) return false;
    if (statusFilter === 'closed' && active) return false;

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
        title="Placement Drives"
        description="Manage campus recruitment pipelines, review applicants, and track placement outcomes."
        badge={!loading && !error ? `${drives.length} Total` : undefined}
        actions={
          <Link to="/admin/drives/create" className="btn-primary">
            <Plus className="w-4 h-4" aria-hidden="true" />
            New Placement Drive
          </Link>
        }
      />

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Active Drives"
          value={loading ? '—' : activeDrivesCount}
          subtext={loading ? 'Loading drives...' : `${closedDrivesCount} closed`}
          icon={Building2}
          tone="indigo"
        />
        <StatCard
          label="Total Applicants"
          value={loading ? '—' : totalApplicants}
          subtext="Across all drives"
          icon={Users}
          tone="sky"
        />
        <StatCard
          label="Shortlisted"
          value={loading ? '—' : shortlistedCount}
          subtext="In evaluation stages"
          icon={Award}
          tone="amber"
        />
        <StatCard
          label="Selected / Placed"
          value={loading ? '—' : selectedCount}
          subtext="Offers extended"
          icon={CheckCircle2}
          tone="emerald"
        />
      </div>

      {/* Search & Status Filter */}
      <Card>
        <CardContent className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex-1 max-w-md">
            <Input
              id="drives-search"
              type="search"
              icon={Search}
              aria-label="Search placement drives by company, role, or skill"
              placeholder="Search by company, role, or skill..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div
            className="tab-switcher self-start md:self-auto"
            role="group"
            aria-label="Filter drives by status"
          >
            {STATUS_FILTERS.map((filter) => {
              const isSelected = statusFilter === filter.id;
              const count =
                filter.id === 'all'
                  ? drives.length
                  : filter.id === 'active'
                  ? activeDrivesCount
                  : closedDrivesCount;

              return (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => setStatusFilter(filter.id)}
                  aria-pressed={isSelected}
                  className={`tab-btn inline-flex items-center gap-1.5 ${
                    isSelected ? 'tab-btn-active' : 'tab-btn-inactive'
                  }`}
                >
                  <span>{filter.label}</span>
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
                  Unable to load placement drives
                </h2>
                <p className="text-sm text-rose-700 dark:text-rose-300 mt-0.5">{error}</p>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={fetchDrives}>
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div
          className="grid grid-cols-1 lg:grid-cols-2 gap-5"
          aria-busy="true"
          aria-label="Loading placement drives"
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
              <div className="mt-6 grid grid-cols-3 gap-3">
                <div className="h-14 rounded-lg bg-slate-100 dark:bg-slate-800/70" />
                <div className="h-14 rounded-lg bg-slate-100 dark:bg-slate-800/70" />
                <div className="h-14 rounded-lg bg-slate-100 dark:bg-slate-800/70" />
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Empty States */}
      {!loading && !error && filteredDrives.length === 0 && (
        <EmptyState
          icon={Building2}
          title={
            drives.length === 0
              ? 'No placement drives yet'
              : 'No matching placement drives'
          }
          description={
            drives.length === 0
              ? 'Create your first placement drive to open applications for eligible students.'
              : 'Try adjusting your search query or switching the status filter.'
          }
          action={
            drives.length === 0 ? (
              <Link to="/admin/drives/create" className="btn-primary">
                <Plus className="w-4 h-4" aria-hidden="true" />
                Create Placement Drive
              </Link>
            ) : (
              <Button
                variant="secondary"
                onClick={() => {
                  setSearchTerm('');
                  setStatusFilter('all');
                }}
              >
                Clear Filters
              </Button>
            )
          }
        />
      )}

      {/* Drives Grid */}
      {!loading && !error && filteredDrives.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredDrives.map((drive) => {
            const active = isDriveActive(drive.deadline);
            const applications = drive.applications || [];
            const skills = (drive.eligibility?.skills || []).filter(Boolean);
            const visibleSkills = skills.slice(0, 3);
            const extraSkillsCount = Math.max(0, skills.length - visibleSkills.length);
            const minCGPA = drive.eligibility?.minCGPA;

            return (
              <Link
                key={drive._id}
                to={`/admin/drives/${encodeURIComponent(drive._id)}`}
                className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-xl"
              >
                <Card className="h-full transition-colors duration-150 hover:border-indigo-300 dark:hover:border-indigo-700">
                  <CardContent className="flex flex-col h-full justify-between gap-5">
                    <div className="space-y-4">
                      {/* Card Header */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900/60 text-indigo-600 dark:text-indigo-400 font-bold text-sm flex items-center justify-center shrink-0">
                            {getInitials(drive.companyName)}
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors truncate">
                              {drive.companyName || 'Untitled Company'}
                            </h3>
                            <p className="text-sm text-slate-600 dark:text-slate-400 flex items-center gap-1.5 mt-0.5 truncate">
                              <Briefcase className="w-3.5 h-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                              <span className="truncate">{drive.role || 'Role not specified'}</span>
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <Badge tone={active ? 'emerald' : 'slate'}>
                            {active ? 'Open' : 'Closed'}
                          </Badge>
                          <ArrowUpRight
                            className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors"
                            aria-hidden="true"
                          />
                        </div>
                      </div>

                      {/* Key Metrics */}
                      <div className="grid grid-cols-3 gap-3">
                        <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 px-3 py-2.5">
                          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                            <Users className="w-3.5 h-3.5" aria-hidden="true" />
                            Applicants
                          </p>
                          <p className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-50">
                            {applications.length}
                          </p>
                        </div>

                        <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 px-3 py-2.5">
                          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                            Deadline
                          </p>
                          <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">
                            {formatDate(drive.deadline)}
                          </p>
                        </div>

                        <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 px-3 py-2.5">
                          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                            <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
                            Min CGPA
                          </p>
                          <p className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-50">
                            {minCGPA != null && Number(minCGPA) > 0 ? minCGPA : 'Any'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Skills */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                      {visibleSkills.length > 0 ? (
                        <>
                          {visibleSkills.map((skill, idx) => (
                            <Badge key={`${skill}-${idx}`} tone="slate">
                              {skill}
                            </Badge>
                          ))}
                          {extraSkillsCount > 0 && (
                            <Badge tone="indigo">+{extraSkillsCount} more</Badge>
                          )}
                        </>
                      ) : (
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          No specific skill tags listed
                        </span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default PlacementDrives;
