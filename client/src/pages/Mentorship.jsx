import { useState, useEffect, useContext, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import toast from 'react-hot-toast';
import { AuthContext } from '../contexts/AuthContext';
import {
  MessageSquare,
  Check,
  X,
  UserPlus,
  ChevronRight,
  ArrowRight,
  Loader2,
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  Users,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import { safeHref, getInitials } from '../utils/sanitizeUrl';

const STATUS_TONE = {
  pending: 'amber',
  accepted: 'emerald',
  rejected: 'rose',
  completed: 'sky',
};

const MemberAvatar = ({ person, size = 'md' }) => {
  const avatarUrl = safeHref(person?.profilePicture);
  const sizeClass = size === 'lg' ? 'w-12 h-12 text-base' : 'w-10 h-10 text-sm';

  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={person?.name || 'Member'}
        className={`${sizeClass} rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/60 flex items-center justify-center font-semibold shrink-0`}
    >
      {getInitials(person?.name)}
    </div>
  );
};

const Mentorship = () => {
  const { user } = useContext(AuthContext);
  const userId = user?._id || null;
  const userRole = user?.role || null;
  const isStudent = userRole === 'student';

  const [requests, setRequests] = useState([]);
  const [recommendedMentors, setRecommendedMentors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMentors, setLoadingMentors] = useState(false);
  const [error, setError] = useState(null);
  const [sendingMentorId, setSendingMentorId] = useState(null);
  const [busyActions, setBusyActions] = useState({});

  const fetchRequests = useCallback(
    async (signal) => {
      if (!userId || !userRole) {
        setLoading(false);
        return;
      }
      setError(null);
      try {
        const endpoint =
          userRole === 'student'
            ? '/mentorship/my-requests'
            : '/mentorship/mentor-requests';
        const { data } = await api.get(endpoint, { signal });
        setRequests(Array.isArray(data) ? data : []);
      } catch (err) {
        if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') return;
        const msg = err.response?.data?.message || 'Unable to load mentorship requests.';
        setError(msg);
        toast.error(msg);
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [userId, userRole]
  );

  const fetchRecommendedMentors = useCallback(
    async (signal) => {
      if (!userId || userRole !== 'student') {
        setLoadingMentors(false);
        return;
      }
      setLoadingMentors(true);
      try {
        const { data } = await api.get('/mentorship/recommended', { signal });
        setRecommendedMentors(Array.isArray(data) ? data : []);
      } catch (err) {
        if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') return;
        // Non-blocking: show empty state rather than failing entire page
        setRecommendedMentors([]);
      } finally {
        if (!signal?.aborted) setLoadingMentors(false);
      }
    },
    [userId, userRole]
  );

  useEffect(() => {
    if (!userId || !userRole) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    fetchRequests(controller.signal);
    if (userRole === 'student') {
      fetchRecommendedMentors(controller.signal);
    }
    return () => controller.abort();
  }, [userId, userRole, fetchRequests, fetchRecommendedMentors]);

  const handleRetry = () => {
    setLoading(true);
    fetchRequests();
    if (isStudent) fetchRecommendedMentors();
  };

  const updateStatus = async (id, status) => {
    if (busyActions[id]) return;
    setBusyActions((prev) => ({ ...prev, [id]: status }));
    try {
      await api.put(`/mentorship/${encodeURIComponent(id)}`, { status });
      toast.success(`Request marked as ${status}.`);
      await fetchRequests();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to update request status.');
    } finally {
      setBusyActions((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
  };

  const sendMentorshipRequest = async (mentorId) => {
    if (sendingMentorId === mentorId) return;
    setSendingMentorId(mentorId);
    try {
      await api.post('/mentorship/request', {
        mentorId,
        message: 'Requesting mentorship for career guidance.',
      });
      toast.success('Mentorship request sent.');
      await Promise.all([fetchRequests(), fetchRecommendedMentors()]);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to send mentorship request.');
    } finally {
      setSendingMentorId(null);
    }
  };

  if (loading) {
    return (
      <div className="h-[60vh] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 text-indigo-600 dark:text-indigo-400 animate-spin" aria-hidden="true" />
        <p className="text-sm text-slate-500 dark:text-slate-400">Loading mentorships...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <EmptyState
        icon={Users}
        title="Sign in required"
        description="Please sign in to view and manage your mentorship connections."
      />
    );
  }

  return (
    <div className="space-y-8 pb-16">
      {/* ── Page Header ── */}
      <PageHeader
        title="Mentorship"
        badge={isStudent ? 'Student View' : 'Mentor View'}
        description={
          isStudent
            ? 'Connect with experienced alumni for career guidance, interview prep, and ongoing mentorship.'
            : 'Review incoming mentorship requests and support students in your community.'
        }
        actions={
          isStudent && (
            <Link to="/directory">
              <Button variant="secondary">
                Browse Directory
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </Button>
            </Link>
          )
        }
      />

      {/* ── Error Banner ── */}
      {error && (
        <Card className="p-5 border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-rose-900 dark:text-rose-200">
                Unable to load mentorship data
              </p>
              <p className="text-xs text-rose-700 dark:text-rose-300 mt-0.5">{error}</p>
            </div>
          </div>
          <Button size="sm" variant="secondary" onClick={handleRetry} className="shrink-0">
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" /> Retry
          </Button>
        </Card>
      )}

      {/* ── Recommended Mentors (Students Only) ── */}
      {isStudent && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                Recommended Mentors
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Alumni matched to your skills and institution
              </p>
            </div>
          </div>

          {loadingMentors ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[...Array(3)].map((_, i) => (
                <Card key={i} className="p-5 animate-pulse space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-slate-200 dark:bg-slate-800" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-2/3" />
                      <div className="h-3 bg-slate-100 dark:bg-slate-800/70 rounded w-1/2" />
                    </div>
                  </div>
                  <div className="h-9 bg-slate-100 dark:bg-slate-800/70 rounded-lg" />
                </Card>
              ))}
            </div>
          ) : recommendedMentors.length === 0 ? (
            <EmptyState
              icon={UserPlus}
              title="No new recommendations right now"
              description="Explore the member directory to find alumni across companies and industries."
              action={
                <Link to="/directory">
                  <Button variant="secondary" size="sm">
                    Browse Directory
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {recommendedMentors.map((mentor) => {
                const skills = Array.isArray(mentor.skills) ? mentor.skills : [];
                return (
                  <Card
                    key={mentor._id}
                    className="p-5 flex flex-col hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors"
                  >
                    <div className="flex items-center gap-3.5 mb-4">
                      <Link to={`/profile/${encodeURIComponent(mentor._id)}`}>
                        <MemberAvatar person={mentor} size="lg" />
                      </Link>
                      <div className="flex-1 min-w-0">
                        <Link
                          to={`/profile/${encodeURIComponent(mentor._id)}`}
                          className="text-sm font-semibold text-slate-900 dark:text-slate-50 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors block truncate"
                        >
                          {mentor.name || 'Alumni Mentor'}
                        </Link>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {mentor.currentRole || 'Alumni'}
                          {mentor.company ? ` at ${mentor.company}` : ''}
                        </p>
                      </div>
                    </div>

                    {skills.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mb-5">
                        {skills.slice(0, 3).map((skill, idx) => (
                          <Badge key={`${skill}-${idx}`} tone="slate">
                            {skill}
                          </Badge>
                        ))}
                        {skills.length > 3 && (
                          <Badge tone="slate">+{skills.length - 3}</Badge>
                        )}
                      </div>
                    )}

                    <Button
                      onClick={() => sendMentorshipRequest(mentor._id)}
                      loading={sendingMentorId === mentor._id}
                      disabled={sendingMentorId === mentor._id}
                      className="mt-auto w-full"
                    >
                      <UserPlus className="w-4 h-4" aria-hidden="true" />
                      {sendingMentorId === mentor._id ? 'Sending...' : 'Request Mentorship'}
                    </Button>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ── Mentorship Requests List ── */}
      <section className="space-y-4">
        <div className="flex items-center gap-2.5">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
            {isStudent ? 'My Requests' : 'Incoming Requests'}
          </h2>
          <Badge tone="indigo">{requests.length}</Badge>
        </div>

        {!error && requests.length === 0 ? (
          <EmptyState
            icon={MessageSquare}
            title={isStudent ? 'No mentorship requests yet' : 'No incoming requests'}
            description={
              isStudent
                ? 'Send a mentorship request to a recommended mentor or browse the directory.'
                : 'When students reach out for mentorship, their requests will appear here.'
            }
          />
        ) : requests.length > 0 ? (
          <div className="space-y-3">
            {requests.map((req) => {
              const targetUser = isStudent ? req.mentor : req.student;
              if (!targetUser) return null;

              const busyAction = busyActions[req._id] || null;
              const isBusy = Boolean(busyAction);
              const skills = Array.isArray(targetUser.skills) ? targetUser.skills : [];
              const subtitle = [
                targetUser.branch || targetUser.company || (isStudent ? 'Alumni' : 'Student'),
                skills.length > 0 ? skills.slice(0, 2).join(', ') : null,
              ]
                .filter(Boolean)
                .join(' • ');

              return (
                <Card
                  key={req._id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                    <Link
                      to={`/profile/${encodeURIComponent(targetUser._id)}`}
                      className="shrink-0"
                    >
                      <MemberAvatar person={targetUser} />
                    </Link>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/profile/${encodeURIComponent(targetUser._id)}`}
                          className="text-sm font-semibold text-slate-900 dark:text-slate-50 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors truncate"
                        >
                          {targetUser.name || 'Member'}
                        </Link>
                        <Badge tone={STATUS_TONE[req.status] || 'slate'} className="capitalize">
                          {req.status}
                        </Badge>
                      </div>

                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {subtitle}
                      </p>

                      {req.message && (
                        <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/70 rounded-lg px-3 py-2 max-w-xl">
                          {req.message}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {req.status === 'accepted' && (
                      <Link to={`/chat?select=${encodeURIComponent(targetUser._id)}`}>
                        <Button size="sm" variant="primary">
                          <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                          Message
                        </Button>
                      </Link>
                    )}

                    {!isStudent && req.status === 'accepted' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={busyAction === 'completed'}
                        disabled={isBusy}
                        onClick={() => updateStatus(req._id, 'completed')}
                      >
                        {busyAction !== 'completed' && (
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        Mark Completed
                      </Button>
                    )}

                    {!isStudent && req.status === 'pending' && (
                      <>
                        <Button
                          size="sm"
                          variant="primary"
                          loading={busyAction === 'accepted'}
                          disabled={isBusy}
                          onClick={() => updateStatus(req._id, 'accepted')}
                          aria-label={`Accept mentorship request from ${targetUser.name || 'student'}`}
                        >
                          {busyAction !== 'accepted' && (
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          Accept
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          loading={busyAction === 'rejected'}
                          disabled={isBusy}
                          onClick={() => updateStatus(req._id, 'rejected')}
                          aria-label={`Decline mentorship request from ${targetUser.name || 'student'}`}
                        >
                          {busyAction !== 'rejected' && (
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          Decline
                        </Button>
                      </>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        ) : null}
      </section>
    </div>
  );
};

export default Mentorship;
