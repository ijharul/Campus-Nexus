import { useState, useEffect, useContext, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import toast from 'react-hot-toast';
import { ThemeContext } from '../contexts/ThemeContext';
import { AuthContext } from '../contexts/AuthContext';
import {
  Activity,
  MessageSquare,
  Inbox,
  UserCheck,
  CalendarDays,
  AlertCircle,
  RefreshCw,
  ArrowRight,
  BarChart3,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';

const SERIES_COLORS = {
  chats: '#1F6B64',
  applications: '#D94826',
  mentorships: '#2E6F43',
};

const ActivitySkeleton = () => (
  <div className="space-y-6 animate-pulse" aria-label="Loading weekly activity">
    <div className="h-20 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {[1, 2, 3, 4].map((item) => (
        <div
          key={item}
          className="h-28 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
        />
      ))}
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 h-96 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
      <div className="h-96 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
    </div>
  </div>
);

const WeeklyMomentum = () => {
  const { isDark } = useContext(ThemeContext);
  const { user } = useContext(AuthContext);
  const isAlumni = user?.role === 'alumni';
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const handleRetry = useCallback(() => {
    setError(null);
    setLoading(true);
    setReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    const fetchActivity = async () => {
      try {
        const { data: payload } = await api.get('/activity/weekly', {
          signal: controller.signal,
        });
        if (!isActive) return;
        setData(payload && typeof payload === 'object' ? payload : null);
        setError(null);
      } catch (err) {
        if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError' || !isActive) return;
        const message = err?.response?.data?.message || 'Failed to load weekly activity metrics.';
        setError(message);
        toast.error(message);
      } finally {
        if (isActive) setLoading(false);
      }
    };

    fetchActivity();

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [reloadKey]);

  const metrics = useMemo(() => {
    const dailyBreakdown = Array.isArray(data?.dailyBreakdown)
      ? data.dailyBreakdown.map((day) => {
          const chats = Number(day?.chats) || 0;
          const applications = Number(day?.applications) || 0;
          const mentorships = Number(day?.mentorships) || 0;
          const rowTotal = chats + applications + mentorships;
          return {
            date: day?.date || '',
            label: day?.label || '',
            chats,
            applications,
            mentorships,
            total: rowTotal,
          };
        })
      : [];

    const chatsTotal =
      Number(
        data?.summary?.chats ??
          data?.chats ??
          dailyBreakdown.reduce((sum, day) => sum + day.chats, 0)
      ) || 0;

    const applicationsTotal =
      Number(
        data?.summary?.applications ??
          data?.applications ??
          dailyBreakdown.reduce((sum, day) => sum + day.applications, 0)
      ) || 0;

    const mentorshipsTotal =
      Number(
        data?.summary?.mentorships ??
          data?.mentorships ??
          dailyBreakdown.reduce((sum, day) => sum + day.mentorships, 0)
      ) || 0;

    const totalActions =
      Number(
        data?.summary?.totalActions ?? chatsTotal + applicationsTotal + mentorshipsTotal
      ) || 0;

    const activeDays = dailyBreakdown.filter((day) => day.total > 0).length;

    const peakDay = dailyBreakdown.reduce(
      (best, day) => (day.total > (best?.total || 0) ? day : best),
      null
    );

    const categories = [
      { key: 'chats', name: 'Messages', value: chatsTotal, color: SERIES_COLORS.chats },
      { key: 'applications', name: 'Applications', value: applicationsTotal, color: SERIES_COLORS.applications },
      { key: 'mentorships', name: 'Mentorships', value: mentorshipsTotal, color: SERIES_COLORS.mentorships },
    ];

    const nonZeroBreakdown = categories.filter((c) => c.value > 0);
    const topCategory = nonZeroBreakdown.reduce(
      (best, item) => (item.value > (best?.value || 0) ? item : best),
      null
    );

    return {
      dailyBreakdown,
      chatsTotal,
      applicationsTotal,
      mentorshipsTotal,
      totalActions,
      activeDays,
      peakDay,
      categories,
      nonZeroBreakdown,
      topCategory,
    };
  }, [data]);

  const chartColors = useMemo(
    () => ({
      grid: isDark ? '#2A2622' : '#E6E0D6',
      axis: isDark ? '#A69D91' : '#7C7469',
      tooltipBg: isDark ? '#1D1B18' : '#FFFFFF',
      tooltipBorder: isDark ? '#3D3832' : '#E6E0D6',
      tooltipText: isDark ? '#FAF8F5' : '#1D1B18',
      tooltipMuted: isDark ? '#D4CCC0' : '#5C554D',
    }),
    [isDark]
  );

  const tooltipStyles = useMemo(
    () => ({
      contentStyle: {
        backgroundColor: chartColors.tooltipBg,
        border: `1px solid ${chartColors.tooltipBorder}`,
        borderRadius: '0.75rem',
        boxShadow: '0 8px 20px rgba(20, 19, 17, 0.16)',
        fontSize: '12px',
        color: chartColors.tooltipText,
      },
      labelStyle: {
        color: chartColors.tooltipText,
        fontWeight: 600,
        marginBottom: '4px',
      },
      itemStyle: {
        color: chartColors.tooltipMuted,
        padding: '1px 0',
      },
    }),
    [chartColors]
  );

  if (loading) {
    return <ActivitySkeleton />;
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
      <PageHeader
        title="Weekly Activity"
        description="A 7-day summary of your messages, referral applications, and mentorship requests."
        badge={
          <Badge tone="indigo">
            <Activity className="w-3 h-3" aria-hidden="true" />
            Last 7 Days
          </Badge>
        }
      />

      {error && (
        <Card className="border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/30">
          <CardContent className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-rose-900 dark:text-rose-200">
                  Could not load activity data
                </p>
                <p className="text-xs text-rose-700 dark:text-rose-300 mt-0.5">{error}</p>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={handleRetry}>
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Top KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Actions"
          value={data ? metrics.totalActions : '—'}
          subtext={data ? `${metrics.activeDays} of 7 active days` : undefined}
          icon={Activity}
          tone="indigo"
        />
        <StatCard
          label="Messages"
          value={data ? metrics.chatsTotal : '—'}
          subtext="Chat messages sent"
          icon={MessageSquare}
          tone="sky"
          to="/chat"
        />
        <StatCard
          label="Applications"
          value={data ? metrics.applicationsTotal : '—'}
          subtext="Referral & job applications"
          icon={Inbox}
          tone="indigo"
          to="/referrals"
        />
        <StatCard
          label="Mentorships"
          value={data ? metrics.mentorshipsTotal : '—'}
          subtext="Mentorship requests"
          icon={UserCheck}
          tone="emerald"
          to="/mentorship"
        />
      </div>

      {/* Empty State or Charts (only rendered when data loaded without error) */}
      {!error && data && (
        metrics.totalActions === 0 ? (
          <EmptyState
            icon={BarChart3}
            title="No activity recorded in the last 7 days"
            description={
              isAlumni
                ? 'Your weekly chart will populate automatically as you message connections, respond to mentorship requests, or manage referrals.'
                : 'Your weekly chart will populate automatically as you message connections, submit referral applications, or request mentorship.'
            }
            action={
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <Link to="/directory" className="btn-primary text-xs h-9 px-3.5">
                  Explore Directory
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
                <Link to="/mentorship" className="btn-secondary text-xs h-9 px-3.5">
                  {isAlumni ? 'Review Mentorship Requests' : 'Find a Mentor'}
                </Link>
                <Link to="/referrals" className="btn-secondary text-xs h-9 px-3.5">
                  {isAlumni ? 'Manage Referrals' : 'Browse Referrals'}
                </Link>
              </div>
            }
          />
        ) : (
          <>
          {/* Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* 7-Day Area Chart */}
            <Card className="lg:col-span-8">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle>Daily Activity Trend</CardTitle>
                  <CardDescription>Messages, applications, and mentorships over the past 7 days.</CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-600 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-sky-600" aria-hidden="true" />
                    Messages
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-indigo-600" aria-hidden="true" />
                    Applications
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" aria-hidden="true" />
                    Mentorships
                  </span>
                </div>
              </CardHeader>
              <CardContent>
                <div className="h-[320px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={metrics.dailyBreakdown}
                      margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="weeklyChatsFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={SERIES_COLORS.chats} stopOpacity={0.25} />
                          <stop offset="95%" stopColor={SERIES_COLORS.chats} stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="weeklyAppsFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={SERIES_COLORS.applications} stopOpacity={0.25} />
                          <stop offset="95%" stopColor={SERIES_COLORS.applications} stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="weeklyMentorsFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={SERIES_COLORS.mentorships} stopOpacity={0.25} />
                          <stop offset="95%" stopColor={SERIES_COLORS.mentorships} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                      <XAxis
                        dataKey="label"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: chartColors.axis, fontSize: 12 }}
                        dy={8}
                      />
                      <YAxis
                        allowDecimals={false}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: chartColors.axis, fontSize: 12 }}
                      />
                      <Tooltip
                        contentStyle={tooltipStyles.contentStyle}
                        labelStyle={tooltipStyles.labelStyle}
                        itemStyle={tooltipStyles.itemStyle}
                      />
                      <Area
                        type="monotone"
                        dataKey="chats"
                        name="Messages"
                        stroke={SERIES_COLORS.chats}
                        strokeWidth={2.5}
                        fill="url(#weeklyChatsFill)"
                      />
                      <Area
                        type="monotone"
                        dataKey="applications"
                        name="Applications"
                        stroke={SERIES_COLORS.applications}
                        strokeWidth={2.5}
                        fill="url(#weeklyAppsFill)"
                      />
                      <Area
                        type="monotone"
                        dataKey="mentorships"
                        name="Mentorships"
                        stroke={SERIES_COLORS.mentorships}
                        strokeWidth={2.5}
                        fill="url(#weeklyMentorsFill)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Activity Breakdown Donut */}
            <Card className="lg:col-span-4 flex flex-col">
              <CardHeader>
                <CardTitle>Activity Mix</CardTitle>
                <CardDescription>Share of your weekly actions by category.</CardDescription>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col justify-between gap-4">
                <div className="h-[200px] w-full flex items-center justify-center">
                  {metrics.nonZeroBreakdown.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={metrics.nonZeroBreakdown}
                          innerRadius={56}
                          outerRadius={80}
                          paddingAngle={4}
                          dataKey="value"
                          nameKey="name"
                        >
                          {metrics.nonZeroBreakdown.map((entry) => (
                            <Cell key={entry.key} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={tooltipStyles.contentStyle}
                          labelStyle={tooltipStyles.labelStyle}
                          itemStyle={tooltipStyles.itemStyle}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="text-sm text-slate-500 dark:text-slate-400">No breakdown data</p>
                  )}
                </div>

                <div className="space-y-2">
                  {metrics.categories.map((item) => {
                    const pct =
                      metrics.totalActions > 0
                        ? Math.round((item.value / metrics.totalActions) * 100)
                        : 0;
                    return (
                      <div
                        key={item.key}
                        className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800"
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: item.color }}
                            aria-hidden="true"
                          />
                          <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                            {item.name}
                          </span>
                        </div>
                        <div className="text-right tabular-nums">
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {item.value}
                          </span>
                          <span className="text-xs text-slate-500 dark:text-slate-400 ml-1.5">
                            ({pct}%)
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Factual Weekly Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardContent className="p-5 flex items-start gap-4">
                <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <CalendarDays className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Weekly Consistency
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    You were active on{' '}
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {metrics.activeDays} of the last 7 days
                    </span>
                    {metrics.peakDay && metrics.peakDay.total > 0
                      ? `, with your highest activity on ${metrics.peakDay.label} (${metrics.peakDay.total} ${
                          metrics.peakDay.total === 1 ? 'action' : 'actions'
                        }).`
                      : '.'}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5 flex items-start gap-4">
                <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-100 dark:border-emerald-900/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Activity className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Primary Focus
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {metrics.topCategory
                      ? `Most of your activity this week came from ${metrics.topCategory.name.toLowerCase()} (${metrics.topCategory.value} of ${metrics.totalActions} total actions).`
                      : 'Your activity breakdown will appear here once actions are recorded.'}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
        )
      )}
    </div>
  );
};

export default WeeklyMomentum;
