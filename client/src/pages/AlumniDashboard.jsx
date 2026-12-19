import { useState, useEffect, useContext, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../contexts/AuthContext';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  Users,
  UserCheck,
  Inbox,
  Award,
  HeartHandshake,
  MessageSquare,
  Search,
  ChevronRight,
  ArrowRight,
  CheckCircle2,
  Clock,
  ShieldAlert,
  AlertCircle,
  RefreshCw,
  Briefcase,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import { getInitials, formatINR, safeHref } from '../utils/sanitizeUrl';

const isCampaignExpired = (endDate) => {
  if (!endDate) return false;
  if (typeof endDate === 'string') {
    const trimmed = endDate.trim();
    const dateOnlyMatch = trimmed.match(
      /^(\d{4})-(\d{2})-(\d{2})(?:$|T00:00:00(?:\.000)?Z$)/
    );
    if (dateOnlyMatch) {
      const [, year, month, day] = dateOnlyMatch;
      const endOfDay = new Date(
        Number(year),
        Number(month) - 1,
        Number(day),
        23,
        59,
        59,
        999
      );
      return Date.now() > endOfDay.getTime();
    }
  }
  const parsed = new Date(endDate);
  if (Number.isNaN(parsed.getTime())) return false;
  return Date.now() > parsed.getTime();
};

const ACTION_TONES = {
  indigo: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border-indigo-100 dark:border-indigo-900/60',
  emerald: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/60',
  sky: 'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 border-sky-100 dark:border-sky-900/60',
  amber: 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border-amber-100 dark:border-amber-900/60',
  rose: 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border-rose-100 dark:border-rose-900/60',
};

const QUICK_ACTIONS = [
  {
    to: '/mentorship',
    icon: UserCheck,
    title: 'Mentorship',
    description: 'Review and respond to student requests.',
    tone: 'indigo',
  },
  {
    to: '/referrals',
    icon: Inbox,
    title: 'Referrals',
    description: 'Manage referral requests and updates.',
    tone: 'emerald',
  },
  {
    to: '/directory',
    icon: Search,
    title: 'Campus Directory',
    description: 'Discover students and fellow alumni.',
    tone: 'sky',
  },
  {
    to: '/chat',
    icon: MessageSquare,
    title: 'Messages',
    description: 'Chat directly with your connections.',
    tone: 'amber',
  },
  {
    to: '/alumni/donations',
    icon: HeartHandshake,
    title: 'Donations',
    description: 'Support active campus campaigns.',
    tone: 'rose',
  },
];

const VerificationStatusBadge = ({ status }) => {
  if (status === 'verified') {
    return (
      <Badge tone="emerald">
        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
        Verified
      </Badge>
    );
  }

  if (status === 'pending') {
    return (
      <Link
        to="/profile"
        className="inline-flex focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-full"
        title="View verification status in profile"
      >
        <Badge tone="amber" className="hover:opacity-90 transition-opacity">
          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          Pending Verification
        </Badge>
      </Link>
    );
  }

  return (
    <Link
      to="/profile"
      className="inline-flex focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-full"
      title="Verify your alumni profile"
    >
      <Badge tone={status === 'rejected' ? 'rose' : 'slate'} className="hover:opacity-90 transition-opacity">
        <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
        Unverified
      </Badge>
    </Link>
  );
};

const DashboardSkeleton = () => (
  <div className="space-y-6 animate-pulse" aria-label="Loading alumni dashboard">
    <div className="h-20 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {[1, 2, 3, 4].map((item) => (
        <div
          key={item}
          className="h-28 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
        />
      ))}
    </div>
    <div className="h-32 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="h-64 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
      <div className="h-64 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
    </div>
  </div>
);

const AlumniDashboard = () => {
  const { user } = useContext(AuthContext);
  const [stats, setStats] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [liveCampaign, setLiveCampaign] = useState(null);
  const [totalDonated, setTotalDonated] = useState(null);
  const [failedSections, setFailedSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  const handleRetry = useCallback(() => {
    setLoading(true);
    setFailedSections([]);
    setReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    const fetchAll = async () => {
      const requests = [
        api.get('/alumni/stats', { signal: controller.signal }),
        api.get('/alumni/suggested-students', { signal: controller.signal }),
        api.get('/mentorship/mentor-requests', { signal: controller.signal }),
        api.get('/college-admin/campaigns', { signal: controller.signal }),
        api.get('/donations/my', { signal: controller.signal }),
      ];

      const results = await Promise.allSettled(requests);
      if (!isActive) return;

      const allCanceled = results.every(
        (res) =>
          res.status === 'rejected' &&
          (res.reason?.code === 'ERR_CANCELED' || res.reason?.name === 'CanceledError')
      );
      if (allCanceled) return;

      const [statsRes, sugRes, reqRes, campRes, donRes] = results;
      const errors = [];

      if (statsRes.status === 'fulfilled') {
        setStats(statsRes.value?.data && typeof statsRes.value.data === 'object' ? statsRes.value.data : null);
      } else {
        setStats(null);
        errors.push('impact statistics');
      }

      if (sugRes.status === 'fulfilled') {
        setSuggestions(Array.isArray(sugRes.value?.data) ? sugRes.value.data : []);
      } else {
        setSuggestions([]);
        errors.push('suggested students');
      }

      if (reqRes.status === 'fulfilled') {
        const list = Array.isArray(reqRes.value?.data) ? reqRes.value.data : [];
        setPendingRequests(list.filter((r) => r?.status === 'pending'));
      } else {
        setPendingRequests([]);
        errors.push('mentorship requests');
      }

      if (campRes.status === 'fulfilled') {
        const campaigns = Array.isArray(campRes.value?.data) ? campRes.value.data : [];
        setLiveCampaign(
          campaigns.find((c) => c?.isActive && !isCampaignExpired(c.endDate)) || null
        );
      } else {
        setLiveCampaign(null);
        errors.push('active campaign');
      }

      if (donRes.status === 'fulfilled') {
        const donations = Array.isArray(donRes.value?.data) ? donRes.value.data : [];
        const total = donations.reduce((sum, item) => sum + (Number(item?.amount) || 0), 0);
        setTotalDonated(total);
      } else {
        setTotalDonated(null);
        errors.push('donation history');
      }

      setFailedSections(errors);
      if (errors.length === 5) {
        toast.error('Unable to load alumni dashboard data.');
      }
      setLoading(false);
    };

    fetchAll();

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [reloadKey]);

  if (loading) {
    return <DashboardSkeleton />;
  }

  const firstName = user?.name?.trim()?.split(/\s+/)[0] || 'Alumni';
  const roleParts = [];
  if (user?.currentRole?.trim()) roleParts.push(user.currentRole.trim());
  if (user?.company?.trim()) roleParts.push(user.company.trim());
  const description =
    roleParts.length > 0
      ? `${roleParts.join(' at ')} — Mentor students, share referrals, and support campus initiatives.`
      : 'Mentor students, share referrals, and support your campus community.';

  const studentsHelped = stats
    ? Number(stats?.impactStats?.studentsHelped ?? stats?.mentorshipsGiven ?? 0) || 0
    : null;
  const referralsCompleted = stats
    ? Number(stats?.impactStats?.referralsGiven ?? stats?.referralsDone ?? 0) || 0
    : null;
  const placementsSecured = stats
    ? Number(stats?.impactStats?.successfulPlacements ?? 0) || 0
    : null;
  const badges = Array.isArray(stats?.badges) ? stats.badges : [];

  const campaignGoal = Number(liveCampaign?.goalAmount) || 0;
  const campaignRaised = Number(liveCampaign?.raisedAmount) || 0;
  const campaignPct =
    campaignGoal > 0 ? Math.min(100, Math.max(0, Math.round((campaignRaised / campaignGoal) * 100))) : 0;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
      <PageHeader
        title={`Welcome back, ${firstName}`}
        description={description}
        badge={<VerificationStatusBadge status={user?.verificationStatus} />}
        actions={
          <Link to="/profile" className="btn-primary h-10 px-4">
            <Briefcase className="w-4 h-4" aria-hidden="true" />
            Manage Profile
          </Link>
        }
      />

      {user?.verificationStatus !== 'verified' && (
        <Card className="border-amber-200 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/20">
          <CardContent className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {user?.verificationStatus === 'pending'
                    ? 'Your alumni verification request is under review'
                    : 'Verify your institutional alumni profile'}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  {user?.verificationStatus === 'pending'
                    ? 'Your college administrator will review your details shortly.'
                    : 'Verified alumni receive a verified badge and +25 community points.'}
                </p>
              </div>
            </div>
            <Link to="/profile" className="btn-secondary shrink-0 self-start sm:self-center text-xs h-9 px-3.5">
              {user?.verificationStatus === 'pending' ? 'View Status' : 'Verify Profile'}
            </Link>
          </CardContent>
        </Card>
      )}

      {failedSections.length > 0 && (
        <Card className="border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/30">
          <CardContent className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-rose-900 dark:text-rose-200">
                  Some dashboard widgets could not be loaded
                </p>
                <p className="text-xs text-rose-700 dark:text-rose-300 mt-0.5">
                  Unavailable: {failedSections.join(', ')}.
                </p>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={handleRetry}>
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {/* 4 KPI StatCards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Students Helped"
          value={studentsHelped !== null ? studentsHelped : '—'}
          subtext="Mentorship connections"
          icon={Users}
          tone="indigo"
          to="/mentorship"
        />
        <StatCard
          label="Referrals Completed"
          value={referralsCompleted !== null ? referralsCompleted : '—'}
          subtext="Candidates referred"
          icon={Inbox}
          tone="sky"
          to="/referrals"
        />
        <StatCard
          label="Placements Secured"
          value={placementsSecured !== null ? placementsSecured : '—'}
          subtext="Confirmed hires"
          icon={Award}
          tone="emerald"
          to="/referrals"
        />
        <StatCard
          label="Total Donated"
          value={totalDonated !== null ? formatINR(totalDonated) : '—'}
          subtext="Campus contributions"
          icon={HeartHandshake}
          tone="rose"
          to="/alumni/donations"
        />
      </div>

      {/* Earned Badges Strip (only when badges exist) */}
      {badges.length > 0 && (
        <Card>
          <CardContent className="py-4 flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mr-1">
              Recognitions
            </span>
            {badges.map((badge) => (
              <Badge key={badge} tone="indigo">
                <Award className="w-3 h-3" aria-hidden="true" />
                {badge}
              </Badge>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>Navigate to your mentoring, referral, and campus giving tools.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {QUICK_ACTIONS.map((item) => {
              const Icon = item.icon;
              const toneClasses = ACTION_TONES[item.tone] || ACTION_TONES.indigo;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="group flex flex-col justify-between p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  <div>
                    <div
                      className={`w-9 h-9 rounded-lg border flex items-center justify-center mb-3 ${toneClasses}`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400">
                    Open
                    <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                  </span>
                </Link>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Pending Mentorship Requests & Active Fundraising Campaign */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pending Mentorship Requests */}
        <Card className="flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div>
              <CardTitle>Pending Mentorship Requests</CardTitle>
              <CardDescription>Students currently awaiting your response.</CardDescription>
            </div>
            {pendingRequests.length > 0 && (
              <Badge tone="indigo">{pendingRequests.length} pending</Badge>
            )}
          </CardHeader>
          <CardContent className="flex-1 flex flex-col">
            {pendingRequests.length === 0 ? (
              <EmptyState
                icon={UserCheck}
                title="No pending requests"
                description="You are all caught up on student mentorship requests."
                className="flex-1 py-8 border-0 bg-transparent dark:bg-transparent"
              />
            ) : (
              <div className="space-y-3 flex-1">
                {pendingRequests.slice(0, 3).map((req) => {
                  const studentName = req?.student?.name || 'Student';
                  const studentAvatar = safeHref(req?.student?.profilePicture);
                  return (
                    <div
                      key={req._id}
                      className="flex items-center justify-between gap-4 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {studentAvatar ? (
                          <img
                            src={studentAvatar}
                            alt={studentName}
                            className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-xs font-semibold flex items-center justify-center shrink-0">
                            {getInitials(studentName)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {studentName}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {req?.message || 'Requested career mentorship'}
                          </p>
                        </div>
                      </div>
                      <Link
                        to="/mentorship"
                        className="btn-primary h-8 px-3 text-xs shrink-0"
                      >
                        Respond
                      </Link>
                    </div>
                  );
                })}
                {pendingRequests.length > 3 && (
                  <div className="pt-1">
                    <Link
                      to="/mentorship"
                      className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
                    >
                      View all {pendingRequests.length} pending requests
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Active Fundraising Campaign Spotlight */}
        <Card className="flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div>
              <CardTitle>Active Fundraising Campaign</CardTitle>
              <CardDescription>Current institutional giving initiative.</CardDescription>
            </div>
            {liveCampaign && <Badge tone="emerald">Active</Badge>}
          </CardHeader>
          <CardContent className="flex-1 flex flex-col justify-between">
            {liveCampaign ? (
              <div className="space-y-5">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                    {liveCampaign.title}
                  </h3>
                  {liveCampaign.description && (
                    <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
                      {liveCampaign.description}
                    </p>
                  )}
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {formatINR(campaignRaised)} raised
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {campaignGoal > 0 ? `Goal: ${formatINR(campaignGoal)} (${campaignPct}%)` : 'Open campaign'}
                    </span>
                  </div>

                  <div
                    role="progressbar"
                    aria-label={`Campaign progress for ${liveCampaign.title}`}
                    aria-valuenow={campaignPct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden"
                  >
                    <div
                      className="h-full rounded-full bg-indigo-600 dark:bg-indigo-500 transition-all duration-500"
                      style={{ width: `${campaignPct}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <Link
                    to={`/alumni/donations?campaignId=${encodeURIComponent(liveCampaign._id)}`}
                    className="btn-primary w-full sm:w-auto"
                  >
                    <HeartHandshake className="w-4 h-4" aria-hidden="true" />
                    Support Campaign
                  </Link>
                  <Link
                    to="/alumni/donations"
                    className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                  >
                    View all donations
                  </Link>
                </div>
              </div>
            ) : (
              <EmptyState
                icon={HeartHandshake}
                title="No active campaign right now"
                description="You can still review past contributions or make a general donation to support student initiatives."
                action={
                  <Link to="/alumni/donations" className="btn-secondary text-xs h-9 px-3.5">
                    Go to Donations
                  </Link>
                }
                className="flex-1 py-8 border-0 bg-transparent dark:bg-transparent"
              />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Suggested Students */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <div>
            <CardTitle>Suggested Students</CardTitle>
            <CardDescription>
              Students from your institution with matching skills and interests.
            </CardDescription>
          </div>
          <Link
            to="/directory"
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1 shrink-0"
          >
            Browse Directory
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </CardHeader>
        <CardContent>
          {suggestions.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No student matches yet"
              description="Add skills to your alumni profile or browse the directory to connect with students."
              action={
                <Link to="/directory" className="btn-secondary text-xs h-9 px-3.5">
                  Open Directory
                </Link>
              }
              className="py-8 border-0 bg-transparent dark:bg-transparent"
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {suggestions.slice(0, 6).map((student) => {
                const studentName = student?.name || 'Student';
                const studentAvatar = safeHref(student?.profilePicture);
                const academicMeta = [
                  student?.branch?.trim(),
                  student?.year ? `Year ${student.year}` : null,
                ]
                  .filter(Boolean)
                  .join(' • ');
                const skills = Array.isArray(student?.skills) ? student.skills.slice(0, 4) : [];

                return (
                  <div
                    key={student._id}
                    className="flex flex-col justify-between p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors bg-white dark:bg-slate-900"
                  >
                    <div>
                      <div className="flex items-center gap-3">
                        {studentAvatar ? (
                          <img
                            src={studentAvatar}
                            alt={studentName}
                            className="w-11 h-11 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-sm font-semibold flex items-center justify-center shrink-0">
                            {getInitials(studentName)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {studentName}
                          </h3>
                          {academicMeta && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                              {academicMeta}
                            </p>
                          )}
                        </div>
                      </div>

                      {skills.length > 0 && (
                        <div className="mt-3.5 flex flex-wrap gap-1.5">
                          {skills.map((skill, idx) => (
                            <Badge key={`${skill}-${idx}`} tone="slate">
                              {skill}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                      <Link
                        to={`/profile/${student._id}`}
                        className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 inline-flex items-center gap-1"
                      >
                        View Profile
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AlumniDashboard;
