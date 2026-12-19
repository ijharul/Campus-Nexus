import { useState, useEffect, useContext, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../contexts/AuthContext';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  Trophy,
  Crown,
  Award,
  Target,
  Info,
  ChevronDown,
  UserPlus,
  FileText,
  CheckCircle2,
  ShieldCheck,
  ArrowRight,
  AlertCircle,
  RefreshCw,
  Star,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import { getInitials, safeHref } from '../utils/sanitizeUrl';

const MEDAL_STYLES = {
  1: {
    wrap: 'bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700',
    ring: 'ring-amber-400/60',
    icon: Crown,
    label: '1st place',
  },
  2: {
    wrap: 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600',
    ring: 'ring-slate-400/60',
    icon: Trophy,
    label: '2nd place',
  },
  3: {
    wrap: 'bg-orange-100 dark:bg-orange-950/70 text-orange-700 dark:text-orange-300 border-orange-300 dark:border-orange-700',
    ring: 'ring-orange-400/60',
    icon: Award,
    label: '3rd place',
  },
};

const RULE_TONE_CLASSES = {
  indigo: {
    iconWrap:
      'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border-indigo-100 dark:border-indigo-900/60',
    points: 'text-indigo-600 dark:text-indigo-400',
  },
  sky: {
    iconWrap:
      'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 border-sky-100 dark:border-sky-900/60',
    points: 'text-sky-600 dark:text-sky-400',
  },
  emerald: {
    iconWrap:
      'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/60',
    points: 'text-emerald-600 dark:text-emerald-400',
  },
  amber: {
    iconWrap:
      'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border-amber-100 dark:border-amber-900/60',
    points: 'text-amber-600 dark:text-amber-400',
  },
};

const ALUMNI_RULES = [
  {
    action: 'Referral Shared',
    detail: 'Mark a referral request as referred.',
    points: 20,
    icon: UserPlus,
    tone: 'indigo',
  },
  {
    action: 'Interview Stage',
    detail: 'Referred candidate reaches interview.',
    points: 30,
    icon: Target,
    tone: 'amber',
  },
  {
    action: 'Successful Placement',
    detail: 'Referred candidate is selected.',
    points: 100,
    icon: CheckCircle2,
    tone: 'emerald',
  },
  {
    action: 'Profile Verified',
    detail: 'Institutional verification approved.',
    points: 25,
    icon: ShieldCheck,
    tone: 'sky',
  },
];

const STUDENT_RULES = [
  {
    action: 'Referral Request',
    detail: 'Submit a referral request to alumni.',
    points: 5,
    icon: FileText,
    tone: 'indigo',
  },
  {
    action: 'Profile Verified',
    detail: 'Institutional verification approved.',
    points: 25,
    icon: ShieldCheck,
    tone: 'emerald',
  },
];

const LeaderboardRow = ({ member, rank, score, category, isMe }) => {
  const medal = MEDAL_STYLES[rank];
  const MedalIcon = medal?.icon;
  const displayName = member?.name || 'Community Member';
  const profilePath = `/profile/${encodeURIComponent(member._id)}`;
  const avatarUrl = safeHref(member?.profilePicture);
  const isVerified = Array.isArray(member?.badges) && (
    member.badges.includes('Verified Alumni') || member.badges.includes('Verified Student')
  );

  const subtitle =
    category === 'alumni'
      ? [member?.currentRole?.trim(), member?.company?.trim()].filter(Boolean).join(' • ') || 'Alumni'
      : [member?.branch?.trim(), member?.year ? `Year ${member.year}` : null].filter(Boolean).join(' • ') || 'Student';

  return (
    <div
      className={`flex items-center gap-3.5 sm:gap-4 p-4 rounded-xl border transition-colors ${
        isMe
          ? 'bg-indigo-50/70 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800'
          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
      }`}
    >
      {/* Rank Indicator */}
      <div className="w-10 flex items-center justify-center shrink-0">
        {medal ? (
          <div
            aria-label={medal.label}
            className={`w-9 h-9 rounded-lg border flex items-center justify-center ${medal.wrap}`}
          >
            <MedalIcon className="w-4 h-4" aria-hidden="true" />
          </div>
        ) : (
          <span className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold flex items-center justify-center tabular-nums">
            #{rank}
          </span>
        )}
      </div>

      {/* Local Avatar */}
      <div className="relative shrink-0">
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={displayName}
            className={`w-11 h-11 rounded-full object-cover border border-slate-200 dark:border-slate-700 ${
              medal ? `ring-2 ${medal.ring}` : ''
            }`}
          />
        ) : (
          <div
            className={`w-11 h-11 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-sm font-semibold flex items-center justify-center ${
              medal ? `ring-2 ${medal.ring}` : 'border border-indigo-200 dark:border-indigo-800/60'
            }`}
          >
            {getInitials(displayName)}
          </div>
        )}
        {isVerified && (
          <span
            title="Verified Member"
            className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-indigo-600 text-white border-2 border-white dark:border-slate-900 flex items-center justify-center"
          >
            <Star className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
          </span>
        )}
      </div>

      {/* Member Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <Link
            to={profilePath}
            className="text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors truncate"
          >
            {displayName}
          </Link>
          {isMe && <Badge tone="indigo">You</Badge>}
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
          {subtitle}
        </p>
      </div>

      {/* Score */}
      <div className="text-right shrink-0">
        <p className="text-lg font-bold text-slate-900 dark:text-slate-50 tabular-nums leading-tight">
          {score.toLocaleString()}
        </p>
        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
          {score === 1 ? 'point' : 'points'}
        </p>
      </div>
    </div>
  );
};

const LeaderboardSkeleton = () => (
  <div className="space-y-6 animate-pulse" aria-label="Loading leaderboard">
    <div className="h-20 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
    <div className="h-24 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
    <div className="space-y-3">
      {[1, 2, 3, 4, 5].map((item) => (
        <div
          key={item}
          className="h-20 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
        />
      ))}
    </div>
  </div>
);

export default function Leaderboard() {
  const { user } = useContext(AuthContext);
  const [alumni, setAlumni] = useState([]);
  const [students, setStudents] = useState([]);
  const [myStats, setMyStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [alumniError, setAlumniError] = useState(null);
  const [studentError, setStudentError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [activeTab, setActiveTab] = useState('alumni');
  const [showRules, setShowRules] = useState(false);

  const isRankableMember = user?.role === 'student' || user?.role === 'alumni';

  const handleRetry = useCallback(() => {
    setAlumniError(null);
    setStudentError(null);
    setLoading(true);
    setReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!user?.role) return undefined;

    const controller = new AbortController();
    let isActive = true;

    const fetchData = async () => {
      try {
        const requests = [
          api.get('/gamification/leaderboard/alumni', { signal: controller.signal }),
          api.get('/gamification/leaderboard/students', { signal: controller.signal }),
        ];

        if (isRankableMember) {
          requests.push(api.get('/gamification/my-stats', { signal: controller.signal }));
        }

        const results = await Promise.allSettled(requests);
        if (!isActive) return;

        const allCanceled = results.every(
          (res) =>
            res.status === 'rejected' &&
            (res.reason?.code === 'ERR_CANCELED' || res.reason?.name === 'CanceledError')
        );
        if (allCanceled) return;

        const [alumniRes, studentRes, statsRes] = results;
        let nextAlumniError = null;
        let nextStudentError = null;

        if (alumniRes.status === 'fulfilled') {
          setAlumni(Array.isArray(alumniRes.value?.data) ? alumniRes.value.data : []);
        } else {
          setAlumni([]);
          nextAlumniError =
            alumniRes.reason?.response?.data?.message ||
            'Unable to load alumni leaderboard rankings.';
        }

        if (studentRes.status === 'fulfilled') {
          setStudents(Array.isArray(studentRes.value?.data) ? studentRes.value.data : []);
        } else {
          setStudents([]);
          nextStudentError =
            studentRes.reason?.response?.data?.message ||
            'Unable to load student leaderboard rankings.';
        }

        setAlumniError(nextAlumniError);
        setStudentError(nextStudentError);

        if (isRankableMember && statsRes?.status === 'fulfilled') {
          setMyStats(statsRes.value?.data || null);
        } else {
          setMyStats(null);
        }

        if (nextAlumniError && nextStudentError) {
          toast.error('Unable to load community leaderboard rankings.');
        } else if (nextAlumniError) {
          toast.error(nextAlumniError);
        } else if (nextStudentError) {
          toast.error(nextStudentError);
        }
      } finally {
        if (isActive) setLoading(false);
      }
    };

    fetchData();

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [user?.role, isRankableMember, reloadKey]);

  const currentList = activeTab === 'alumni' ? alumni : students;
  const activeTabError = activeTab === 'alumni' ? alumniError : studentError;

  const rankedMembers = useMemo(() => {
    let currentRank = 1;
    return currentList.map((member, index) => {
      const score = Number(member?.contributionScore || 0);
      if (index > 0) {
        const prevScore = Number(currentList[index - 1]?.contributionScore || 0);
        if (score < prevScore) {
          currentRank = index + 1;
        }
      }
      return { member, rank: currentRank, score };
    });
  }, [currentList]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto">
        <LeaderboardSkeleton />
      </div>
    );
  }

  const activeRules = activeTab === 'alumni' ? ALUMNI_RULES : STUDENT_RULES;

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4">
      <PageHeader
        title="Community Leaderboard"
        description="Recognizing active alumni and students contributing to your institutional network."
        badge={
          <Badge tone="amber">
            <Trophy className="w-3 h-3" aria-hidden="true" />
            Rankings
          </Badge>
        }
      />

      {/* Personal Standing Summary (Students & Alumni Only) */}
      {isRankableMember && myStats && (
        <Card>
          <CardContent className="p-5 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
            <div className="pb-3 sm:pb-0 sm:pr-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Your Rank</p>
              <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-50 tabular-nums">
                #{myStats.rank ?? '—'}
              </p>
            </div>
            <div className="py-3 sm:py-0 sm:px-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Contribution Points</p>
              <p className="mt-1 text-2xl font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                {Number(myStats.contributionScore || 0).toLocaleString()}
              </p>
            </div>
            <div className="pt-3 sm:pt-0 sm:pl-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Career Tokens</p>
              <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {Number(myStats.tokens || 0).toLocaleString()}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Scoring Rules Accordion */}
      <Card className="overflow-hidden">
        <button
          type="button"
          onClick={() => setShowRules((prev) => !prev)}
          aria-expanded={showRules}
          aria-controls="scoring-rules-panel"
          className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
              <Info className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                How points are earned
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                View contribution point rules for alumni and students
              </p>
            </div>
          </div>
          <ChevronDown
            className={`w-4 h-4 text-slate-500 transition-transform duration-200 shrink-0 ${
              showRules ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        {showRules && (
          <div
            id="scoring-rules-panel"
            className="px-5 pb-5 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4 bg-slate-50/60 dark:bg-slate-900/40"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {activeTab === 'alumni' ? 'Alumni Point Rules' : 'Student Point Rules'}
            </p>

            <div
              className={`grid gap-3 ${
                activeRules.length <= 2
                  ? 'grid-cols-1 sm:grid-cols-2'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
              }`}
            >
              {activeRules.map((rule) => {
                const Icon = rule.icon;
                const styles = RULE_TONE_CLASSES[rule.tone] || RULE_TONE_CLASSES.indigo;
                return (
                  <div
                    key={rule.action}
                    className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                  >
                    <div
                      className={`w-8 h-8 rounded-lg border flex items-center justify-center mb-3 ${styles.iconWrap}`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <p className={`text-lg font-bold tabular-nums ${styles.points}`}>
                      +{rule.points}{' '}
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">pts</span>
                    </p>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                      {rule.action}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {rule.detail}
                    </p>
                  </div>
                );
              })}
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Ties share the same rank using standard competition ranking (for example, two members tied for 1st are followed by 3rd).
            </p>
          </div>
        )}
      </Card>

      {/* Tabs & Rankings List */}
      <div className="space-y-4">
        <div
          role="tablist"
          aria-label="Leaderboard category"
          className="tab-switcher"
        >
          {[
            {
              id: 'alumni',
              label: alumniError ? 'Top Alumni' : `Top Alumni (${alumni.length})`,
            },
            {
              id: 'students',
              label: studentError ? 'Top Students' : `Top Students (${students.length})`,
            },
          ].map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveTab(tab.id)}
                className={`tab-btn ${isSelected ? 'tab-btn-active' : 'tab-btn-inactive'}`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTabError ? (
          <Card className="border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/30">
            <CardContent className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-rose-900 dark:text-rose-200">
                    {activeTab === 'alumni'
                      ? 'Could not load alumni rankings'
                      : 'Could not load student rankings'}
                  </p>
                  <p className="text-xs text-rose-700 dark:text-rose-300 mt-0.5">
                    {activeTabError}
                  </p>
                </div>
              </div>
              <Button variant="secondary" size="sm" onClick={handleRetry} className="shrink-0">
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Retry
              </Button>
            </CardContent>
          </Card>
        ) : rankedMembers.length === 0 ? (
          <EmptyState
            icon={Trophy}
            title="No rankings available yet"
            description="Members will appear here once alumni and students begin earning contribution points."
          />
        ) : (
          <div className="space-y-2.5">
            {rankedMembers.map(({ member, rank, score }) => (
              <LeaderboardRow
                key={member._id}
                member={member}
                rank={rank}
                score={score}
                category={activeTab}
                isMe={Boolean(user?._id && member._id === user._id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Member Action Footer (Hidden for Admins) */}
      {isRankableMember && (
        <Card>
          <CardHeader className="border-b-0 pb-0">
            <CardTitle>Earn Contribution Points</CardTitle>
            <CardDescription>
              {user?.role === 'alumni'
                ? 'Share job referrals, update candidate milestones, or complete profile verification to climb the leaderboard.'
                : 'Request referrals from verified alumni or complete institutional profile verification to build your score.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4 flex flex-wrap items-center gap-3">
            <Link to="/referrals" className="btn-primary">
              {user?.role === 'alumni' ? 'Manage Referrals' : 'Explore Referrals'}
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            {user?.verificationStatus !== 'verified' && (
              <Link to="/profile" className="btn-secondary">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                Verify Profile (+25 pts)
              </Link>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
