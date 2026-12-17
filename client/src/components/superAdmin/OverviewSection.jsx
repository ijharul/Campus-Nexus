import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Building2,
  CreditCard,
  FileCheck,
  RefreshCw,
  TrendingUp,
  AlertCircle,
  ArrowRight,
  HeartHandshake,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { useTheme } from '../../contexts/ThemeContext';
import { formatINR } from '../../utils/sanitizeUrl';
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
import EmptyState from '../ui/EmptyState';

const OverviewSection = ({
  analytics,
  colleges = [],
  requests,
  error,
  refreshing = false,
  onRefresh,
}) => {
  const { isDark } = useTheme();

  const totalUsers = Number(analytics?.users?.total ?? 0);
  const weeklyUsers = Number(analytics?.users?.weekly ?? 0);
  const totalColleges = Number(analytics?.colleges?.total ?? colleges.length);
  const monthlyRevenue = Number(analytics?.revenue?.monthly ?? 0);
  const totalDonations = Number(analytics?.donations?.total ?? 0);
  const allTimeSubscriptions = Number(analytics?.revenue?.allTime ?? 0);

  const pendingRequestsCount = useMemo(() => {
    if (Array.isArray(requests)) {
      return requests.filter((r) => r.status === 'pending').length;
    }
    return Number(analytics?.users?.pendingCollegeUsers ?? 0);
  }, [requests, analytics?.users?.pendingCollegeUsers]);

  const { chartSeries, showBreakdown } = useMemo(() => {
    const raw = Array.isArray(analytics?.monthlyRevenueSeries)
      ? analytics.monthlyRevenueSeries
      : [];
    let breakdownDetected = false;

    const normalized = raw.map((item) => {
      const label = item?.month || item?.label || item?.name || '';
      const hasBreakdown =
        item?.subscriptions !== undefined ||
        item?.donations !== undefined ||
        item?.subscriptionRevenue !== undefined ||
        item?.donationRevenue !== undefined;

      if (hasBreakdown) {
        breakdownDetected = true;
      }

      const subscriptions =
        Number(item?.subscriptions ?? item?.subscriptionRevenue ?? 0) || 0;
      const donations =
        Number(item?.donations ?? item?.donationRevenue ?? 0) || 0;
      const total =
        Number(
          item?.total ??
            item?.value ??
            item?.revenue ??
            subscriptions + donations
        ) || 0;

      return {
        label,
        subscriptions,
        donations,
        total,
      };
    });

    return {
      chartSeries: normalized,
      showBreakdown: breakdownDetected,
    };
  }, [analytics?.monthlyRevenueSeries]);

  const roleRows = useMemo(() => {
    const rows = [
      {
        label: 'Students',
        count: Number(analytics?.users?.roleBreakdown?.students ?? 0),
        barClass: 'bg-indigo-600 dark:bg-indigo-500',
      },
      {
        label: 'Alumni',
        count: Number(analytics?.users?.roleBreakdown?.alumni ?? 0),
        barClass: 'bg-emerald-600 dark:bg-emerald-500',
      },
      {
        label: 'College Admins',
        count: Number(analytics?.users?.roleBreakdown?.admins ?? 0),
        barClass: 'bg-sky-600 dark:bg-sky-500',
      },
    ];

    return rows.map((row) => ({
      ...row,
      pct:
        totalUsers > 0
          ? Math.min(Math.round((row.count / totalUsers) * 100), 100)
          : 0,
    }));
  }, [analytics?.users?.roleBreakdown, totalUsers]);

  const gridStroke = isDark ? '#2A2622' : '#E6E0D6';
  const tickFill = isDark ? '#A69D91' : '#7C7469';
  const tooltipStyle = {
    backgroundColor: isDark ? '#1D1B18' : '#FFFFFF',
    border: `1px solid ${isDark ? '#3D3832' : '#E6E0D6'}`,
    borderRadius: '10px',
    color: isDark ? '#FAF8F5' : '#1D1B18',
    fontSize: '12px',
    boxShadow: '0 10px 18px -3px rgba(20, 19, 17, 0.16)',
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Overview"
        description="Network activity, institutional growth, and revenue summary across Campus Nexus."
        actions={
          <Button
            variant="secondary"
            size="sm"
            loading={refreshing}
            onClick={() => onRefresh?.()}
          >
            {!refreshing && (
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            Refresh
          </Button>
        }
      />

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-sm text-rose-700 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onRefresh?.()}
          >
            Retry
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Users"
          value={totalUsers.toLocaleString('en-IN')}
          subtext={`${weeklyUsers.toLocaleString('en-IN')} joined this week`}
          icon={Users}
          tone="indigo"
          to="/admin/super/users"
        />
        <StatCard
          label="Partner Institutions"
          value={totalColleges.toLocaleString('en-IN')}
          subtext="Active registered campuses"
          icon={Building2}
          tone="sky"
          to="/admin/super/colleges"
        />
        <StatCard
          label="Monthly Revenue"
          value={formatINR(monthlyRevenue)}
          subtext="Current month subscriptions"
          icon={CreditCard}
          tone="emerald"
          to="/admin/super/revenue"
        />
        <StatCard
          label="Pending Requests"
          value={Number(pendingRequestsCount).toLocaleString('en-IN')}
          subtext={
            pendingRequestsCount === 0
              ? 'All requests reviewed'
              : 'Awaiting onboarding review'
          }
          icon={FileCheck}
          tone={pendingRequestsCount > 0 ? 'amber' : 'emerald'}
          to="/admin/super/requests"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-8 flex flex-col">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle>6-Month Revenue Trend</CardTitle>
              <CardDescription>
                {showBreakdown
                  ? 'Monthly subscription and alumni donation revenue'
                  : 'Recorded monthly revenue across the platform'}
              </CardDescription>
            </div>

            {showBreakdown && chartSeries.length > 0 && (
              <div className="flex items-center gap-4 text-xs font-medium text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-full bg-indigo-600"
                    aria-hidden="true"
                  />
                  Subscriptions
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-full bg-emerald-500"
                    aria-hidden="true"
                  />
                  Donations
                </span>
              </div>
            )}
          </CardHeader>

          <CardContent className="flex-1">
            {chartSeries.length === 0 ? (
              <EmptyState
                icon={TrendingUp}
                title="No revenue activity yet"
                description="No revenue activity recorded in the last 6 months."
                className="border-0 bg-transparent dark:bg-transparent py-14"
              />
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={chartSeries}
                    margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient
                        id="superOverviewSubs"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop offset="5%" stopColor="#D94826" stopOpacity={0.24} />
                        <stop offset="95%" stopColor="#D94826" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient
                        id="superOverviewDonations"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop offset="5%" stopColor="#3F8855" stopOpacity={0.24} />
                        <stop offset="95%" stopColor="#3F8855" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke={gridStroke}
                    />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: tickFill, fontSize: 12 }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      width={72}
                      tick={{ fill: tickFill, fontSize: 12 }}
                      tickFormatter={(val) => formatINR(val)}
                    />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      labelStyle={{
                        color: isDark ? '#FAF8F5' : '#1D1B18',
                        fontWeight: 600,
                        marginBottom: '4px',
                      }}
                      formatter={(val, name) => [formatINR(val), name]}
                    />

                    {showBreakdown ? (
                      <>
                        <Area
                          type="monotone"
                          dataKey="subscriptions"
                          name="Subscriptions"
                          stroke="#D94826"
                          strokeWidth={2}
                          fillOpacity={1}
                          fill="url(#superOverviewSubs)"
                        />
                        <Area
                          type="monotone"
                          dataKey="donations"
                          name="Donations"
                          stroke="#3F8855"
                          strokeWidth={2}
                          fillOpacity={1}
                          fill="url(#superOverviewDonations)"
                        />
                      </>
                    ) : (
                      <Area
                        type="monotone"
                        dataKey="total"
                        name="Revenue"
                        stroke="#D94826"
                        strokeWidth={2}
                        fillOpacity={1}
                        fill="url(#superOverviewSubs)"
                      />
                    )}
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-4 flex flex-col">
          <CardHeader>
            <CardTitle>User Distribution</CardTitle>
            <CardDescription>Share of active accounts by role</CardDescription>
          </CardHeader>

          <CardContent className="flex-1 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              {roleRows.map((row) => (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {row.label}
                    </span>
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {row.count.toLocaleString('en-IN')}{' '}
                      <span className="font-normal text-slate-500 dark:text-slate-400">
                        ({row.pct}%)
                      </span>
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${row.barClass}`}
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                    <HeartHandshake className="w-3.5 h-3.5" aria-hidden="true" />
                    Total Donations
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {formatINR(totalDonations)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">
                    All-Time Subscriptions
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {formatINR(allTimeSubscriptions)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs font-medium">
                <Link
                  to="/admin/super/revenue"
                  className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Revenue report
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
                <Link
                  to="/admin/super/colleges"
                  className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline"
                >
                  Manage institutions
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default OverviewSection;
