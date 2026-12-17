import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  GraduationCap,
  HeartHandshake,
  ShieldAlert,
  ShieldCheck,
  Briefcase,
  TrendingUp,
  Megaphone,
  ChevronRight,
  RefreshCw,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import api from '../../services/api';
import { useTheme } from '../../contexts/ThemeContext';
import PageHeader from '../ui/PageHeader';
import StatCard from '../ui/StatCard';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '../ui/Card';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import { formatINR, formatDate } from '../../utils/sanitizeUrl';

const toSafeCount = (value) => {
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric >= 0 ? numeric : 0;
};

const QUICK_LINKS = [
  {
    to: '/admin/college/verification',
    title: 'Verification Queue',
    description: 'Review pending alumni identity requests',
    icon: ShieldCheck,
  },
  {
    to: '/admin/drives',
    title: 'Placement Drives',
    description: 'Create and manage recruitment drives',
    icon: Briefcase,
  },
  {
    to: '/admin/college/campaigns',
    title: 'Giving Campaigns',
    description: 'Launch and monitor fundraising goals',
    icon: TrendingUp,
  },
  {
    to: '/notices',
    title: 'Campus Notices',
    description: 'Publish announcements to your institution',
    icon: Megaphone,
  },
];

const OverviewSection = ({
  stats,
  statsError,
  onRetryStats,
  collegeName,
  refreshing = false,
}) => {
  const { isDark } = useTheme();
  const [activityLoading, setActivityLoading] = useState(true);
  const [pendingVerifications, setPendingVerifications] = useState(null);
  const [recentDonations, setRecentDonations] = useState(null);
  const [activityError, setActivityError] = useState(null);
  const abortRef = useRef(null);

  const fetchActivity = useCallback(async () => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setActivityLoading(true);
    setActivityError(null);

    try {
      const [verificationsResult, donationsResult] = await Promise.allSettled([
        api.get('/college-admin/verifications/pending', { signal: controller.signal }),
        api.get('/college-admin/donations', { signal: controller.signal }),
      ]);

      if (controller.signal.aborted) return;

      const verificationsFailed = verificationsResult.status === 'rejected';
      const donationsFailed = donationsResult.status === 'rejected';

      if (!verificationsFailed) {
        const list = Array.isArray(verificationsResult.value.data)
          ? verificationsResult.value.data
          : [];
        setPendingVerifications(list.length);
      } else {
        setPendingVerifications(null);
      }

      if (!donationsFailed) {
        const list = Array.isArray(donationsResult.value.data)
          ? donationsResult.value.data
          : [];
        setRecentDonations(list.slice(0, 3));
      } else {
        setRecentDonations(null);
      }

      if (verificationsFailed && donationsFailed) {
        setActivityError('Unable to load recent verification and donation activity.');
      } else if (verificationsFailed) {
        setActivityError('Unable to load pending verification count.');
      } else if (donationsFailed) {
        setActivityError('Unable to load recent campus donations.');
      }
    } finally {
      if (abortRef.current === controller) {
        setActivityLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchActivity();
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [fetchActivity]);

  const studentsCount = toSafeCount(stats?.students);
  const alumniCount = toSafeCount(stats?.alumni);
  const totalDonations = toSafeCount(stats?.totalDonations);
  const pendingReports = toSafeCount(stats?.reportsPending);
  const activeCampaigns = toSafeCount(stats?.activeCampaignsCount);
  const totalMembers = studentsCount + alumniCount;

  const chartData = useMemo(
    () => [
      { label: 'Students', value: studentsCount, color: '#D94826' },
      { label: 'Alumni', value: alumniCount, color: '#2E6F43' },
      { label: 'Active Campaigns', value: activeCampaigns, color: '#1F6B64' },
      { label: 'Pending Reports', value: pendingReports, color: '#C9841F' },
    ],
    [studentsCount, alumniCount, activeCampaigns, pendingReports]
  );

  const handleRefreshAll = () => {
    onRetryStats?.();
    fetchActivity();
  };

  return (
    <div className="space-y-6 animate-in fade-in">
      <PageHeader
        title="Institution Overview"
        description={`Community activity and administrative summary for ${collegeName}.`}
        badge={collegeName}
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={handleRefreshAll}
            loading={refreshing}
          >
            {!refreshing && <RefreshCw className="w-4 h-4" aria-hidden="true" />}
            Refresh
          </Button>
        }
      />

      {statsError && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40"
        >
          <div className="flex items-start gap-2.5 text-sm text-rose-800 dark:text-rose-200">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
            <span>{statsError}</span>
          </div>
          <Button variant="secondary" size="sm" onClick={onRetryStats}>
            Retry
          </Button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Enrolled Students"
          value={studentsCount.toLocaleString('en-IN')}
          subtext="Active student accounts"
          icon={Users}
          tone="indigo"
          to="/admin/college/users"
        />
        <StatCard
          label="Alumni Members"
          value={alumniCount.toLocaleString('en-IN')}
          subtext="Registered graduates"
          icon={GraduationCap}
          tone="emerald"
          to="/admin/college/users"
        />
        <StatCard
          label="Total Donations"
          value={formatINR(totalDonations)}
          subtext="Lifetime campus contributions"
          icon={HeartHandshake}
          tone="sky"
          to="/admin/college/donations"
        />
        <StatCard
          label="Pending Reports"
          value={pendingReports.toLocaleString('en-IN')}
          subtext={
            pendingReports === 0
              ? 'No open reports'
              : `${pendingReports} open ${pendingReports === 1 ? 'report' : 'reports'}`
          }
          icon={ShieldAlert}
          tone={pendingReports > 0 ? 'amber' : 'emerald'}
          to="/admin/college/reports"
        />
      </div>

      {/* Main Grid: Chart + Quick Actions & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Institutional Metrics BarChart */}
        <Card className="lg:col-span-7 flex flex-col">
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <CardTitle>Campus Activity Breakdown</CardTitle>
              <CardDescription>
                Live institutional totals across members, campaigns, and moderation.
              </CardDescription>
            </div>
            <Badge tone="indigo">Live Data</Badge>
          </CardHeader>

          <CardContent className="flex-1 flex flex-col justify-between">
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={chartData}
                  margin={{ top: 12, right: 12, left: -8, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke={isDark ? '#2A2622' : '#E6E0D6'}
                  />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: isDark ? '#A69D91' : '#5C554D', fontSize: 12 }}
                    dy={6}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: isDark ? '#A69D91' : '#5C554D', fontSize: 12 }}
                    width={40}
                  />
                  <Tooltip
                    cursor={{
                      fill: isDark
                        ? 'rgba(217, 72, 38, 0.08)'
                        : 'rgba(29, 27, 24, 0.04)',
                    }}
                    contentStyle={{
                      backgroundColor: isDark ? '#1D1B18' : '#FFFFFF',
                      borderColor: isDark ? '#3D3832' : '#E6E0D6',
                      borderRadius: '0.625rem',
                      boxShadow: '0 6px 16px rgba(20, 19, 17, 0.14)',
                      fontSize: '12px',
                    }}
                    labelStyle={{
                      color: isDark ? '#FAF8F5' : '#1D1B18',
                      fontWeight: 600,
                      marginBottom: '2px',
                    }}
                    itemStyle={{
                      color: isDark ? '#D4CCC0' : '#5C554D',
                    }}
                    formatter={(value) => [
                      toSafeCount(value).toLocaleString('en-IN'),
                      'Count',
                    ]}
                  />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={52}>
                    {chartData.map((entry) => (
                      <Cell key={entry.label} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-6 pt-5 border-t border-slate-200 dark:border-slate-800">
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 px-3.5 py-3">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Total Members
                </p>
                <p className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-50">
                  {totalMembers.toLocaleString('en-IN')}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 px-3.5 py-3">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Active Campaigns
                </p>
                <p className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-50">
                  {activeCampaigns.toLocaleString('en-IN')}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 px-3.5 py-3">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Moderation Queue
                </p>
                <p
                  className={`mt-1 text-lg font-semibold ${
                    pendingReports === 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {pendingReports === 0 ? 'All clear' : `${pendingReports} pending`}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Right: Quick Actions & Recent Activity */}
        <Card className="lg:col-span-5 flex flex-col">
          <CardHeader>
            <CardTitle>Quick Actions &amp; Activity</CardTitle>
            <CardDescription>
              Direct links to key workflows and live campus updates.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6 flex-1">
            {/* Quick Links */}
            <div className="space-y-2">
              <p className="section-label">Quick Links</p>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                {QUICK_LINKS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className="flex items-center justify-between gap-3 px-3.5 py-3 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {item.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {item.description}
                          </p>
                        </div>
                      </div>
                      <ChevronRight
                        className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 shrink-0 transition-colors"
                        aria-hidden="true"
                      />
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Recent Activity Summary */}
            <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <p className="section-label">Recent Activity</p>
                {activityError && !activityLoading && (
                  <Button variant="ghost" size="sm" onClick={fetchActivity}>
                    Retry
                  </Button>
                )}
              </div>

              {activityLoading ? (
                <div className="flex items-center gap-2 py-4 text-xs text-slate-500 dark:text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                  <span>Loading recent activity...</span>
                </div>
              ) : (
                <div className="space-y-3">
                  {activityError && (
                    <div className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-lg px-3 py-2">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{activityError}</span>
                    </div>
                  )}

                  {/* Pending Verifications Count */}
                  {pendingVerifications !== null && (
                    <Link
                      to="/admin/college/verification"
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ShieldCheck
                          className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0"
                          aria-hidden="true"
                        />
                        <span className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">
                          Pending Verifications
                        </span>
                      </div>
                      <Badge tone={pendingVerifications > 0 ? 'amber' : 'emerald'}>
                        {pendingVerifications === 0
                          ? 'None pending'
                          : `${pendingVerifications} pending`}
                      </Badge>
                    </Link>
                  )}

                  {/* Latest 3 Donations */}
                  {recentDonations !== null && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          Latest Donations
                        </p>
                        <Link
                          to="/admin/college/donations"
                          className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                        >
                          View all
                        </Link>
                      </div>

                      {recentDonations.length === 0 ? (
                        <p className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40 rounded-lg px-3.5 py-3 border border-slate-200/70 dark:border-slate-800">
                          No donations recorded yet.
                        </p>
                      ) : (
                        <ul className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                          {recentDonations.map((donation) => (
                            <li
                              key={donation._id}
                              className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-white dark:bg-slate-900"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                                  {donation.donorId?.name || 'Anonymous'}
                                </p>
                                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                  {donation.campaignId?.title || 'General Campus Fund'} &middot;{' '}
                                  {formatDate(donation.createdAt)}
                                </p>
                              </div>
                              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 shrink-0 tabular-nums">
                                {formatINR(donation.amount)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default OverviewSection;
