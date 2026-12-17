import { useState, useEffect, useContext, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../contexts/AuthContext';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  Users,
  UserCheck,
  Inbox,
  MessageSquare,
  Compass,
  Sparkles,
  BookOpen,
  FileText,
  Map,
  Target,
  Shuffle,
  CreditCard,
  Coins,
  ArrowRight,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';

const ACTION_TONES = {
  indigo: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border-indigo-100 dark:border-indigo-900/60',
  sky: 'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 border-sky-100 dark:border-sky-900/60',
  emerald: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/60',
  amber: 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border-amber-100 dark:border-amber-900/60',
};

const QUICK_ACTIONS = [
  {
    to: '/opportunity-hub',
    icon: Compass,
    title: 'Opportunity Hub',
    description: 'Explore campus placement drives, internships, and alumni referrals.',
    tone: 'indigo',
  },
  {
    to: '/directory',
    icon: Users,
    title: 'Alumni Directory',
    description: 'Find alumni and peers from your institution by role, company, or skill.',
    tone: 'sky',
  },
  {
    to: '/mentorship',
    icon: UserCheck,
    title: 'Mentorship',
    description: 'Connect with alumni mentors for career advice and interview prep.',
    tone: 'emerald',
  },
  {
    to: '/referrals',
    icon: Inbox,
    title: 'Referral Requests',
    description: 'Request referrals and track status updates from alumni.',
    tone: 'amber',
  },
  {
    to: '/ai',
    icon: Sparkles,
    title: 'Career Assistant',
    description: 'Get feedback on your resume, roadmaps, and technical skill gaps.',
    tone: 'indigo',
  },
  {
    to: '/student/planner',
    icon: BookOpen,
    title: 'Goal Planner',
    description: 'Track career milestones, target dates, and mentor feedback.',
    tone: 'emerald',
  },
];

const CAREER_TOOLS = [
  {
    to: '/ai',
    icon: FileText,
    title: 'Resume Review',
    description: 'Identify strengths, weaknesses, and concrete resume edits.',
    costLabel: '1 token',
    tone: 'indigo',
  },
  {
    to: '/ai',
    icon: Map,
    title: 'Career Roadmap',
    description: 'Generate a step-by-step learning plan for your target role.',
    costLabel: '1 token',
    tone: 'sky',
  },
  {
    to: '/ai',
    icon: Target,
    title: 'Skills Gap',
    description: 'Compare your current skills against a target position.',
    costLabel: '1 token',
    tone: 'emerald',
  },
  {
    to: '/career-switcher',
    icon: Shuffle,
    title: 'Career Switch',
    description: 'Assess transition difficulty, transferable skills, and bridge steps.',
    costLabel: '2 tokens',
    tone: 'amber',
  },
];

const DashboardSkeleton = () => (
  <div className="space-y-6 animate-pulse" aria-label="Loading student dashboard">
    <div className="h-20 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
    <div className="h-28 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {[1, 2, 3, 4].map((item) => (
        <div
          key={item}
          className="h-28 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
        />
      ))}
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 h-72 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
      <div className="h-72 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
    </div>
  </div>
);

const StudentDashboard = () => {
  const { user } = useContext(AuthContext);
  const [stats, setStats] = useState(null);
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

    const fetchStats = async () => {
      try {
        const { data } = await api.get('/student/stats', { signal: controller.signal });
        if (!isActive) return;
        setStats(data && typeof data === 'object' ? data : null);
        setError(null);
      } catch (err) {
        if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError' || !isActive) return;
        const message = err?.response?.data?.message || 'Unable to load your dashboard metrics.';
        setError(message);
        toast.error(message);
      } finally {
        if (isActive) setLoading(false);
      }
    };

    fetchStats();

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [reloadKey]);

  if (loading) {
    return <DashboardSkeleton />;
  }

  const firstName = user?.name?.trim()?.split(/\s+/)[0] || 'Student';
  const metaParts = [];
  if (user?.branch?.trim()) metaParts.push(user.branch.trim());
  if (user?.batch) {
    metaParts.push(`Batch ${user.batch}`);
  } else if (user?.year) {
    metaParts.push(`Year ${user.year}`);
  }
  const subtitle =
    metaParts.length > 0
      ? `${metaParts.join(' • ')} — Track mentorships, referrals, and career milestones.`
      : 'Track your mentorships, referrals, and career milestones in one place.';

  const tokenBalance = Number.isFinite(Number(user?.tokens)) ? Number(user.tokens) : 0;
  const planLabel = !user?.planName || user.planName === 'none' ? 'Free' : user.planName;
  const rawCompletion = Number(stats?.profileCompletion);
  const profilePercent = Number.isFinite(rawCompletion)
    ? Math.min(100, Math.max(0, Math.round(rawCompletion)))
    : 0;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
      <PageHeader
        title={`Welcome back, ${firstName}`}
        description={subtitle}
        badge={<Badge tone="indigo">Student</Badge>}
        actions={
          <>
            <Link
              to="/pricing"
              aria-label={`Career tokens balance: ${tokenBalance}. Manage plans and tokens`}
              className="inline-flex items-center gap-2 h-10 px-3.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-700 text-sm font-medium text-slate-700 dark:text-slate-200 shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <Coins className="w-4 h-4 text-amber-500 shrink-0" aria-hidden="true" />
              <span className="font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
                {tokenBalance}
              </span>
              <span className="text-slate-500 dark:text-slate-400">
                {tokenBalance === 1 ? 'token' : 'tokens'}
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            </Link>

            <Link
              to="/profile"
              className="btn-primary h-10 px-4"
            >
              Edit Profile
            </Link>
          </>
        }
      />

      {error && (
        <Card className="border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/30">
          <CardContent className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-rose-900 dark:text-rose-200">
                  Could not load latest student statistics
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

      {/* Profile Completion Bar */}
      <Card>
        <CardContent className="py-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-3 mb-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Profile Completion
                  </h2>
                  {stats && profilePercent === 100 && (
                    <Badge tone="emerald">
                      <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                      Complete
                    </Badge>
                  )}
                </div>
                <span className="text-sm font-semibold text-indigo-600 dark:text-indigo-400 tabular-nums">
                  {stats ? `${profilePercent}%` : '—'}
                </span>
              </div>

              <div
                role="progressbar"
                aria-label="Profile completion percentage"
                aria-valuenow={stats ? profilePercent : 0}
                aria-valuemin={0}
                aria-valuemax={100}
                className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"
              >
                <div
                  className="h-full rounded-full bg-indigo-600 dark:bg-indigo-500 transition-all duration-500"
                  style={{ width: `${stats ? profilePercent : 0}%` }}
                />
              </div>

              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                {stats && profilePercent >= 100
                  ? 'Your profile has all key details filled in for alumni mentors and referral reviews.'
                  : 'Complete your bio, skills, resume, projects, and experience to help alumni mentors understand your goals.'}
              </p>
            </div>

            <Link
              to="/profile"
              className="btn-secondary shrink-0 self-start sm:self-center"
            >
              {stats && profilePercent >= 100 ? 'View Profile' : 'Complete Profile'}
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </CardContent>
      </Card>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Active Mentors"
          value={stats ? stats.mentors ?? 0 : '—'}
          subtext="Accepted mentorships"
          icon={UserCheck}
          tone="indigo"
          to="/mentorship"
        />
        <StatCard
          label="Referral Requests"
          value={stats ? stats.referrals ?? 0 : '—'}
          subtext="Submitted applications"
          icon={Inbox}
          tone="sky"
          to="/referrals"
        />
        <StatCard
          label="Active Chats"
          value={stats ? stats.chats ?? 0 : '—'}
          subtext="Direct conversations"
          icon={MessageSquare}
          tone="emerald"
          to="/chat"
        />
        <StatCard
          label="Current Plan"
          value={planLabel}
          subtext={`${tokenBalance} career ${tokenBalance === 1 ? 'token' : 'tokens'} available`}
          icon={CreditCard}
          tone="amber"
          to="/pricing"
        />
      </div>

      {/* Quick Actions & Career Assistant */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Quick Actions Grid */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>
              Jump directly to mentorship, referrals, opportunities, and planning tools.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {QUICK_ACTIONS.map((item) => {
                const Icon = item.icon;
                const toneClasses = ACTION_TONES[item.tone] || ACTION_TONES.indigo;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="group flex items-start gap-3.5 p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    <div
                      className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${toneClasses}`}
                    >
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors truncate">
                          {item.title}
                        </h3>
                        <ChevronRight
                          className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 shrink-0 transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Career Assistant Tools Card */}
        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div>
              <CardTitle>Career Assistant Tools</CardTitle>
              <CardDescription>
                Structured career analysis tools (up to 5 runs per day).
              </CardDescription>
            </div>
            <Badge tone="indigo">{tokenBalance} left</Badge>
          </CardHeader>
          <CardContent className="space-y-3">
            {CAREER_TOOLS.map((tool) => {
              const Icon = tool.icon;
              const toneClasses = ACTION_TONES[tool.tone] || ACTION_TONES.indigo;
              return (
                <Link
                  key={tool.title}
                  to={tool.to}
                  className="group flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${toneClasses}`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors truncate">
                        {tool.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {tool.description}
                      </p>
                    </div>
                  </div>

                  <Badge tone="slate" className="shrink-0">
                    {tool.costLabel}
                  </Badge>
                </Link>
              );
            })}

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800">
              <Link
                to="/ai"
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 inline-flex items-center gap-1"
              >
                Open Career Assistant
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
              <Link
                to="/pricing"
                className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              >
                Get more tokens
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default StudentDashboard;
