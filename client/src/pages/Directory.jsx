import { useState, useEffect, useContext, useRef, useCallback, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import toast from 'react-hot-toast';
import { AuthContext } from '../contexts/AuthContext';
import { SocketContext } from '../contexts/SocketContext';
import {
  Search,
  Briefcase,
  Globe,
  Building2,
  Users,
  MessageSquare,
  ArrowRight,
  User,
  Filter,
  Sparkles,
  UserCheck,
  Mail,
  Flag,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import ReportModal from '../components/ReportModal';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import { safeHref, getInitials } from '../utils/sanitizeUrl';

const getCollegeId = (ref) => {
  if (!ref) return null;
  if (typeof ref === 'object') return ref._id ? String(ref._id) : null;
  return String(ref);
};

const isUserOnline = (onlineUsers, person) => {
  const id = person?._id ? String(person._id) : null;
  if (id && onlineUsers && Object.prototype.hasOwnProperty.call(onlineUsers, id)) {
    const status = onlineUsers[id];
    return status === true || status === 'online';
  }
  return Boolean(person?.isOnline);
};

/* ── User Card ────────────────────────────────────────────────────────────── */
const UserCard = ({
  person,
  isOnline,
  onMentorshipRequest,
  onChatRequest,
  onReport,
  onProfileView,
  currentUser,
  busyKey,
}) => {
  const initials = getInitials(person.name);
  const avatarUrl = safeHref(person.profilePicture);
  const collegeName = person.collegeId?.name || person.college || null;
  const isAlumni = person.role === 'alumni';
  const isOwnProfile = Boolean(
    currentUser?._id && person._id && String(currentUser._id) === String(person._id)
  );
  const myCollegeId = getCollegeId(currentUser?.collegeId);
  const targetCollegeId = getCollegeId(person.collegeId);
  const canReport = Boolean(
    !isOwnProfile &&
      currentUser?.role !== 'superAdmin' &&
      person.role !== 'superAdmin' &&
      myCollegeId &&
      targetCollegeId &&
      myCollegeId === targetCollegeId
  );
  const skills = Array.isArray(person.skills) ? person.skills : [];
  const badges = Array.isArray(person.badges) ? person.badges : [];

  return (
    <Card className="group flex flex-col overflow-hidden hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors">
      <div
        onClick={(e) => {
          if (!e.target.closest('.card-actions')) onProfileView(person._id);
        }}
        className="p-5 flex-1 cursor-pointer"
      >
        {/* Avatar + role badge */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="relative shrink-0">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={person.name || 'Member'}
                className="w-12 h-12 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
              />
            ) : (
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center font-semibold text-base border ${
                  isAlumni
                    ? 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border-indigo-200/70 dark:border-indigo-800/60'
                    : 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-800/60'
                }`}
              >
                {initials}
              </div>
            )}
            {isOnline && (
              <span
                title="Online"
                aria-label="Online"
                className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-500 border-2 border-white dark:border-slate-900 rounded-full"
              />
            )}
          </div>

          <div className="flex flex-col items-end gap-1">
            <Badge tone={isAlumni ? 'indigo' : 'emerald'}>
              {isAlumni ? 'Alumni' : 'Student'}
              {person.batch ? ` • ${person.batch}` : ''}
            </Badge>
            {isOnline && (
              <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                Online
              </span>
            )}
          </div>
        </div>

        {/* Name & headline */}
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50 truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
          {person.name || 'Campus Member'}
        </h3>
        {person.currentRole && (
          <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400 truncate mt-0.5">
            {person.currentRole}
          </p>
        )}

        {/* Badges for Alumni */}
        {isAlumni && badges.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-2.5">
            {badges.slice(0, 2).map((badge) => (
              <Badge key={badge} tone="sky">
                {badge}
              </Badge>
            ))}
          </div>
        )}

        {/* Meta info */}
        <div className="space-y-1.5 mt-3.5">
          {person.company && (
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              <span className="truncate">{person.company}</span>
            </div>
          )}
          {collegeName && (
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              <span className="truncate">{collegeName}</span>
            </div>
          )}
        </div>

        {/* Skills */}
        {skills.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-4">
            {skills.slice(0, 3).map((skill, idx) => (
              <Badge key={`${skill}-${idx}`} tone="slate">
                {skill}
              </Badge>
            ))}
            {skills.length > 3 && <Badge tone="slate">+{skills.length - 3}</Badge>}
          </div>
        )}
      </div>

      {/* Actions footer */}
      <div className="card-actions px-5 py-3.5 bg-slate-50/70 dark:bg-slate-900/60 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onProfileView(person._id)}
          aria-label={`View ${person.name || 'member'} profile`}
          title="View profile"
          className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors shrink-0"
        >
          <User className="w-4 h-4" aria-hidden="true" />
        </button>

        {currentUser?.role === 'student' && isAlumni ? (
          <>
            <Button
              size="sm"
              variant="primary"
              loading={busyKey === `mentor:${person._id}`}
              onClick={() => onMentorshipRequest(person._id)}
              className="flex-1 h-9"
            >
              <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
              Connect
            </Button>
            <button
              type="button"
              disabled={busyKey === `chat:${person._id}`}
              onClick={() => onChatRequest(person._id)}
              aria-label={`Send chat request to ${person.name || 'member'}`}
              title="Send chat request"
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors shrink-0 disabled:opacity-50"
            >
              <MessageSquare className="w-4 h-4" aria-hidden="true" />
            </button>
          </>
        ) : (
          <Button
            size="sm"
            variant="primary"
            loading={busyKey === `chat:${person._id}`}
            onClick={() => onChatRequest(person._id)}
            className="flex-1 h-9"
          >
            <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
            Message
          </Button>
        )}

        {person.email && (
          <a
            href={`mailto:${person.email}`}
            aria-label={`Email ${person.name || 'member'}`}
            title={`Email ${person.email}`}
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors shrink-0"
          >
            <Mail className="w-4 h-4" aria-hidden="true" />
          </a>
        )}

        {canReport && (
          <button
            type="button"
            onClick={() => onReport(person)}
            aria-label={`Report ${person.name || 'member'}`}
            title="Report member"
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-300 dark:hover:border-rose-700 transition-colors shrink-0"
          >
            <Flag className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </Card>
  );
};

/* ── Main Directory Component ─────────────────────────────────────────────── */
const Directory = () => {
  const { user } = useContext(AuthContext);
  const { onlineUsers } = useContext(SocketContext);
  const navigate = useNavigate();

  const userId = user?._id ? String(user._id) : null;
  const initialRole = user?.role === 'student' ? 'alumni' : '';

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isGlobal, setIsGlobal] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({ company: '', skills: '', role: initialRole });
  const [reportTarget, setReportTarget] = useState(null);
  const [busyKey, setBusyKey] = useState(null);

  const didInitForUserRef = useRef(null);
  const activeAbortRef = useRef(null);

  const fetchUsers = useCallback(
    async (nextFilters, nextGlobal) => {
      if (activeAbortRef.current) {
        activeAbortRef.current.abort();
      }
      const controller = new AbortController();
      activeAbortRef.current = controller;

      setLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams();
        if (nextGlobal) params.append('global', 'true');
        if (nextFilters.company?.trim()) params.append('company', nextFilters.company.trim());
        if (nextFilters.skills?.trim()) params.append('skills', nextFilters.skills.trim());
        if (nextFilters.role) params.append('role', nextFilters.role);

        const res = await api.get(`/users?${params.toString()}`, {
          signal: controller.signal,
        });
        const rawList = Array.isArray(res.data) ? res.data : [];

        // Exclude self and admin accounts from member directory cards
        const filtered = rawList.filter(
          (u) =>
            u &&
            String(u._id) !== userId &&
            u.role !== 'superAdmin' &&
            u.role !== 'collegeAdmin'
        );
        setUsers(filtered);
      } catch (err) {
        if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') return;
        const msg = err.response?.data?.message || 'Unable to load the member directory.';
        setError(msg);
        toast.error(msg);
      } finally {
        if (activeAbortRef.current === controller) {
          setLoading(false);
        }
      }
    },
    [userId]
  );

  // Set default role ONCE per logged-in user, preserving user-selected role (including "All Members") when toggling isGlobal
  useEffect(() => {
    if (!user || !userId) {
      setLoading(false);
      return;
    }

    if (didInitForUserRef.current !== userId) {
      didInitForUserRef.current = userId;
      const defaultRole = user.role === 'student' ? 'alumni' : '';
      const initialFilters = { company: '', skills: '', role: defaultRole };
      setFilters(initialFilters);
      fetchUsers(initialFilters, isGlobal);
      return;
    }

    fetchUsers(filters, isGlobal);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isGlobal, userId]);

  useEffect(() => {
    return () => {
      if (activeAbortRef.current) {
        activeAbortRef.current.abort();
      }
    };
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchUsers(filters, isGlobal);
  };

  const handleResetFilters = () => {
    const cleared = { company: '', skills: '', role: '' };
    setFilters(cleared);
    fetchUsers(cleared, isGlobal);
  };

  const handleMentorshipRequest = async (mentorId) => {
    setBusyKey(`mentor:${mentorId}`);
    try {
      await api.post('/mentorship/request', {
        mentorId,
        message: 'Hello, I would love to connect and learn from your experience.',
      });
      toast.success('Mentorship request sent.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to send mentorship request.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleChatRequest = async (receiverId) => {
    setBusyKey(`chat:${receiverId}`);
    try {
      await api.post('/chat/request', { receiverId });
      toast.success('Chat invitation sent.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to send chat invitation.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleProfileView = (targetId) => {
    if (!targetId) return;
    navigate(`/profile/${encodeURIComponent(targetId)}`);
  };

  const userCompanyTrimmed = user?.company?.trim() || '';
  const colleagues = useMemo(() => {
    if (user?.role !== 'alumni' || !userCompanyTrimmed) return [];
    const targetLower = userCompanyTrimmed.toLowerCase();
    return users
      .filter(
        (u) =>
          u.role === 'alumni' &&
          typeof u.company === 'string' &&
          u.company.trim().toLowerCase() === targetLower
      )
      .slice(0, 4);
  }, [user?.role, userCompanyTrimmed, users]);

  return (
    <div className="space-y-6 pb-16">
      {/* ── Page Header ── */}
      <PageHeader
        title="Member Directory"
        badge={isGlobal ? 'Global Network' : 'My Institution'}
        description={
          user?.role === 'alumni'
            ? 'Connect with fellow alumni and discover students to mentor across the community.'
            : 'Discover alumni mentors and peers across your institution or the wider network.'
        }
        actions={
          <div className="tab-switcher" role="group" aria-label="Network scope">
            <button
              type="button"
              onClick={() => setIsGlobal(false)}
              className={`tab-btn inline-flex items-center gap-1.5 ${
                !isGlobal ? 'tab-btn-active' : 'tab-btn-inactive'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
              Institutional
            </button>
            <button
              type="button"
              onClick={() => setIsGlobal(true)}
              className={`tab-btn inline-flex items-center gap-1.5 ${
                isGlobal ? 'tab-btn-active' : 'tab-btn-inactive'
              }`}
            >
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              Global Network
            </button>
          </div>
        }
      />

      {/* ── Search & Filters ── */}
      <Card className="p-4 sm:p-5">
        <button
          type="button"
          onClick={() => setShowFilters((prev) => !prev)}
          className="lg:hidden w-full py-2.5 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-center gap-2 mb-3"
        >
          <Filter className="w-4 h-4" aria-hidden="true" />
          {showFilters ? 'Hide Filters' : 'Show Filters'}
        </button>

        <form
          onSubmit={handleSearch}
          className={`flex-col lg:flex-row gap-3.5 items-end ${
            showFilters ? 'flex' : 'hidden lg:flex'
          }`}
        >
          <div className="w-full lg:w-44">
            <label htmlFor="dir-filter-role" className="field-label">
              Role
            </label>
            <select
              id="dir-filter-role"
              value={filters.role}
              onChange={(e) => setFilters((prev) => ({ ...prev, role: e.target.value }))}
              className="input-field cursor-pointer"
            >
              <option value="">All Members</option>
              <option value="alumni">Alumni</option>
              <option value="student">Students</option>
              <option value="top_mentors">Top Mentors</option>
            </select>
          </div>

          <div className="w-full lg:flex-1">
            <label htmlFor="dir-filter-company" className="field-label">
              Company
            </label>
            <div className="relative">
              <Briefcase
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="dir-filter-company"
                type="text"
                value={filters.company}
                onChange={(e) => setFilters((prev) => ({ ...prev, company: e.target.value }))}
                placeholder="Search by company..."
                className="input-field pl-9"
              />
            </div>
          </div>

          <div className="w-full lg:flex-1">
            <label htmlFor="dir-filter-skills" className="field-label">
              Skills
            </label>
            <div className="relative">
              <Sparkles
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="dir-filter-skills"
                type="text"
                value={filters.skills}
                onChange={(e) => setFilters((prev) => ({ ...prev, skills: e.target.value }))}
                placeholder="React, Python, Data Science..."
                className="input-field pl-9"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 w-full lg:w-auto">
            <Button type="submit" className="flex-1 lg:flex-none">
              <Search className="w-4 h-4" aria-hidden="true" />
              Search
            </Button>
            {(filters.company || filters.skills || filters.role) && (
              <Button type="button" variant="secondary" onClick={handleResetFilters}>
                Reset
              </Button>
            )}
          </div>
        </form>
      </Card>

      {/* ── Results ── */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[...Array(6)].map((_, i) => (
            <Card key={i} className="p-5 animate-pulse space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-slate-200 dark:bg-slate-800" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-2/3" />
                  <div className="h-3 bg-slate-100 dark:bg-slate-800/70 rounded w-1/2" />
                </div>
              </div>
              <div className="space-y-2">
                <div className="h-3 bg-slate-100 dark:bg-slate-800/70 rounded" />
                <div className="h-3 bg-slate-100 dark:bg-slate-800/70 rounded w-3/4" />
              </div>
            </Card>
          ))}
        </div>
      ) : error ? (
        <Card className="p-8 text-center">
          <div className="w-11 h-11 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto mb-3">
            <AlertCircle className="w-5 h-5" aria-hidden="true" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Could not load members
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{error}</p>
          <div className="mt-4">
            <Button onClick={() => fetchUsers(filters, isGlobal)}>
              <RefreshCw className="w-4 h-4" aria-hidden="true" /> Retry
            </Button>
          </div>
        </Card>
      ) : users.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No members found"
          description="Try broadening your role, company, or skill filters, or switch to the global network."
          action={
            <div className="flex items-center gap-2.5 flex-wrap justify-center">
              {(filters.company || filters.skills || filters.role) && (
                <Button variant="secondary" onClick={handleResetFilters}>
                  Clear Filters
                </Button>
              )}
              {!isGlobal && (
                <Button onClick={() => setIsGlobal(true)}>
                  <Globe className="w-4 h-4" aria-hidden="true" />
                  Search Global Network
                </Button>
              )}
            </div>
          }
        />
      ) : (
        <div className="space-y-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Showing <span className="font-semibold text-slate-900 dark:text-slate-100">{users.length}</span>{' '}
            {users.length === 1 ? 'member' : 'members'}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {users.map((person) => (
              <UserCard
                key={person._id}
                person={person}
                isOnline={isUserOnline(onlineUsers, person)}
                currentUser={user}
                busyKey={busyKey}
                onMentorshipRequest={handleMentorshipRequest}
                onChatRequest={handleChatRequest}
                onProfileView={handleProfileView}
                onReport={setReportTarget}
              />
            ))}
          </div>
        </div>
      )}

      {/* ── Colleagues at Current Company (Alumni Only, non-empty company required) ── */}
      {colleagues.length > 0 && (
        <section className="space-y-4 pt-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/70 dark:border-indigo-800/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
              <Building2 className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                Colleagues at {userCompanyTrimmed}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Alumni currently working at the same organization
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {colleagues.map((person) => {
              const avatarUrl = safeHref(person.profilePicture);
              return (
                <button
                  key={person._id}
                  type="button"
                  onClick={() => handleProfileView(person._id)}
                  className="text-left p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center gap-3 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors shadow-sm"
                >
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={person.name || 'Colleague'}
                      className="w-10 h-10 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold text-sm flex items-center justify-center shrink-0">
                      {getInitials(person.name)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {person.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {person.currentRole || 'Alumni'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* ── Career Assistant Callout (Students Only) ── */}
      {user?.role === 'student' && (
        <Card className="p-6 sm:p-8 bg-indigo-50/60 dark:bg-indigo-950/20 border-indigo-200/80 dark:border-indigo-900/60">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <Badge tone="indigo">Career Assistant</Badge>
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
                Prepare for your next role with AI-guided feedback
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Review your resume, identify missing skills, and generate a personalized learning roadmap before reaching out to mentors.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {['Resume Review', 'Skill Gap Analysis', 'Career Roadmap'].map((feature) => (
                  <Badge key={feature} tone="slate">
                    {feature}
                  </Badge>
                ))}
              </div>
            </div>

            <Link to="/ai" className="shrink-0">
              <Button size="lg">
                Open Career Assistant
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>
            </Link>
          </div>
        </Card>
      )}

      {/* ── Report Member Modal ── */}
      {reportTarget && (
        <ReportModal targetUser={reportTarget} onClose={() => setReportTarget(null)} />
      )}
    </div>
  );
};

export default Directory;
