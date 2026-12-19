import { useMemo } from 'react';
import {
  IndianRupee,
  CreditCard,
  HeartHandshake,
  BarChart3,
  RefreshCw,
  AlertCircle,
  Users,
  Calendar,
  Award,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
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

const BAR_COLORS = ['#D94826', '#1F6B64', '#2E6F43', '#C9841F', '#A83440'];

const TIER_ICON_CLASSES = {
  slate:
    'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  indigo:
    'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border-indigo-100 dark:border-indigo-900/60',
  emerald:
    'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/60',
};

const RevenueSection = ({
  analytics,
  error,
  refreshing = false,
  onRefresh,
}) => {
  const { isDark } = useTheme();

  const subAllTime = Number(analytics?.revenue?.allTime ?? 0);
  const subMonthly = Number(analytics?.revenue?.monthly ?? 0);
  const subYearly = Number(analytics?.revenue?.yearly ?? 0);
  const donationsTotal = Number(analytics?.donations?.total ?? 0);
  const totalPlatformVolume = subAllTime + donationsTotal;

  const donationData = useMemo(() => {
    const raw = Array.isArray(analytics?.donations?.perCollege)
      ? analytics.donations.perCollege
      : [];
    return raw.map((entry) => ({
      name: entry?.name || 'Unnamed Institution',
      total: Number(entry?.total ?? 0) || 0,
    }));
  }, [analytics?.donations?.perCollege]);

  const subscriptionTiers = useMemo(
    () => [
      {
        label: 'Free Plan',
        users:
          Number(analytics?.users?.planBreakdown?.free ?? 0) +
          Number(analytics?.users?.planBreakdown?.none ?? 0),
        price: 0,
        rateLabel: '₹0 / standard access',
        tone: 'slate',
        icon: Users,
      },
      {
        label: 'Monthly Plan',
        users: Number(analytics?.users?.planBreakdown?.monthly ?? 0),
        price: 199,
        rateLabel: '₹199 / month',
        tone: 'indigo',
        icon: Calendar,
      },
      {
        label: 'Yearly Plan',
        users: Number(analytics?.users?.planBreakdown?.yearly ?? 0),
        price: 1499,
        rateLabel: '₹1,499 / year',
        tone: 'emerald',
        icon: Award,
      },
    ],
    [analytics?.users?.planBreakdown]
  );

  const gridStroke = isDark ? '#2A2622' : '#E6E0D6';
  const tickFill = isDark ? '#A69D91' : '#7C7469';
  const cursorFill = isDark
    ? 'rgba(217, 72, 38, 0.12)'
    : 'rgba(217, 72, 38, 0.06)';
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
        title="Revenue & Contributions"
        description="Track subscription income, plan distribution, and alumni donations across partner institutions."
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

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard
          label="Total Platform Volume"
          value={formatINR(totalPlatformVolume)}
          subtext="Subscriptions + alumni donations"
          icon={IndianRupee}
          tone="indigo"
        />
        <StatCard
          label="Subscription Revenue"
          value={formatINR(subAllTime)}
          subtext={`This month: ${formatINR(subMonthly)} · This year: ${formatINR(subYearly)}`}
          icon={CreditCard}
          tone="emerald"
        />
        <StatCard
          label="Alumni Donations"
          value={formatINR(donationsTotal)}
          subtext={`Across ${donationData.length} ${donationData.length === 1 ? 'institution' : 'institutions'}`}
          icon={HeartHandshake}
          tone="sky"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Donations by Institution</CardTitle>
          <CardDescription>
            Cumulative alumni contributions grouped by partner institution
          </CardDescription>
        </CardHeader>
        <CardContent>
          {donationData.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="No donations recorded yet"
              description="Institutional alumni donation totals will appear here once contributions are received."
              className="border-0 bg-transparent dark:bg-transparent py-12"
            />
          ) : (
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={donationData}
                  margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke={gridStroke}
                  />
                  <XAxis
                    dataKey="name"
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
                    cursor={{ fill: cursorFill, radius: 6 }}
                    contentStyle={tooltipStyle}
                    labelStyle={{
                      color: isDark ? '#FAF8F5' : '#1D1B18',
                      fontWeight: 600,
                      marginBottom: '4px',
                    }}
                    formatter={(val) => [formatINR(val), 'Donations']}
                  />
                  <Bar dataKey="total" radius={[6, 6, 0, 0]} maxBarSize={44}>
                    {donationData.map((entry, index) => (
                      <Cell
                        key={`${entry.name}-${index}`}
                        fill={BAR_COLORS[index % BAR_COLORS.length]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Subscription Tier Breakdown</CardTitle>
          <CardDescription>
            Active members enrolled in each subscription tier and estimated value
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {subscriptionTiers.map((tier) => {
              const TierIcon = tier.icon;
              const iconWrapClass =
                TIER_ICON_CLASSES[tier.tone] || TIER_ICON_CLASSES.slate;
              const estimatedValue = tier.users * tier.price;

              return (
                <div
                  key={tier.label}
                  className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {tier.label}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {tier.rateLabel}
                      </p>
                    </div>
                    <div
                      className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${iconWrapClass}`}
                    >
                      <TierIcon className="w-4 h-4" aria-hidden="true" />
                    </div>
                  </div>

                  <div>
                    <p className="text-2xl font-bold text-slate-900 dark:text-slate-50 tracking-tight">
                      {tier.users.toLocaleString('en-IN')}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Active members
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-200 dark:border-slate-700/70 flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400">
                      Estimated Value
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {formatINR(estimatedValue)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default RevenueSection;
