import { useState, useEffect, useContext } from 'react';
import { useParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Briefcase,
  GraduationCap,
  Globe,
  Code2,
  ShieldCheck,
  Building2,
  ExternalLink,
  FileText,
  MessageSquare,
  HeartHandshake,
  Sun,
  Moon,
  Loader2,
  ArrowLeft,
  CheckCircle2,
  BookOpen,
  Quote,
  Award,
  Pencil,
} from 'lucide-react';
import api from '../services/api';
import { AuthContext } from '../contexts/AuthContext';
import { ThemeContext } from '../contexts/ThemeContext';
import { getRoleHome } from '../components/ProtectedRoute';
import { safeHref, getInitials } from '../utils/sanitizeUrl';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { getVerificationMeta } from '../components/profile/verificationMeta';

const PublicTopNav = ({ user, isDark, toggleTheme }) => (
  <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800">
    <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
      <Link
        to={user ? getRoleHome(user.role) : '/login'}
        className="inline-flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg"
      >
        <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center shadow-sm">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className="w-4 h-4 text-white"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <path d="M12 4L4 8L12 12L20 8L12 4Z" fill="currentColor" />
            <path
              d="M4 12.5L12 16.5L20 12.5"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-50">
          Campus Nexus
        </span>
      </Link>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          {isDark ? (
            <Sun className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Moon className="w-4 h-4" aria-hidden="true" />
          )}
        </button>

        {user ? (
          <Link to={getRoleHome(user.role)} className="btn-secondary">
            Dashboard
          </Link>
        ) : (
          <>
            <Link
              to="/login"
              className="text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-50 px-3 py-2 transition-colors"
            >
              Sign in
            </Link>
            <Link to="/signup" className="btn-primary">
              Join Campus Nexus
            </Link>
          </>
        )}
      </div>
    </div>
  </header>
);

const PublicProfile = () => {
  const { username, id } = useParams();
  const { user } = useContext(AuthContext);
  const { isDark, toggleTheme } = useContext(ThemeContext);

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  // Real mentorship request workflow for authenticated students
  const [showMentorshipForm, setShowMentorshipForm] = useState(false);
  const [mentorshipMessage, setMentorshipMessage] = useState('');
  const [requestingMentorship, setRequestingMentorship] = useState(false);
  const [mentorshipRequested, setMentorshipRequested] = useState(false);

  useEffect(() => {
    let active = true;

    // Reset state cleanly whenever the route param changes (fixes permanently locked error state)
    setError(null);
    setProfile(null);
    setAvatarFailed(false);
    setShowMentorshipForm(false);
    setMentorshipMessage('');
    setMentorshipRequested(false);
    setLoading(true);

    const fetchProfile = async () => {
      if (!id && !username) {
        if (active) {
          setError('No profile identifier provided.');
          setLoading(false);
        }
        return;
      }

      try {
        const endpoint = id
          ? `/users/${encodeURIComponent(id)}`
          : `/users/u/${encodeURIComponent(username)}`;
        const { data } = await api.get(endpoint);
        if (active) {
          setProfile(data || null);
          if (!data) {
            setError('This profile could not be found.');
          }
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message ||
              'This profile is private or does not exist.'
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchProfile();
    return () => {
      active = false;
    };
  }, [username, id]);

  const handleMentorshipSubmit = async (e) => {
    e.preventDefault();
    if (!profile?._id || requestingMentorship) return;

    const note =
      mentorshipMessage.trim() ||
      `Hi ${profile.name}, I would love to connect for career guidance and mentorship.`;

    setRequestingMentorship(true);
    try {
      await api.post('/mentorship/request', {
        mentorId: profile._id,
        message: note,
      });
      setMentorshipRequested(true);
      setShowMentorshipForm(false);
      setMentorshipMessage('');
      toast.success('Mentorship request sent.');
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Unable to send mentorship request.'
      );
    } finally {
      setRequestingMentorship(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-50">
        <PublicTopNav user={user} isDark={isDark} toggleTheme={toggleTheme} />
        <div className="flex-1 flex flex-col items-center justify-center px-4">
          <Loader2
            className="w-8 h-8 text-indigo-600 dark:text-indigo-400 animate-spin"
            aria-hidden="true"
          />
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            Loading portfolio...
          </p>
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-50">
        <PublicTopNav user={user} isDark={isDark} toggleTheme={toggleTheme} />
        <main className="flex-1 flex items-center justify-center px-4 py-12">
          <div className="max-w-md w-full">
            <EmptyState
              icon={Globe}
              title="Portfolio unavailable"
              description={
                error || 'This portfolio is either set to private or no longer exists.'
              }
              action={
                <Link
                  to={user ? getRoleHome(user.role) : '/login'}
                  className="btn-primary"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  {user ? 'Return to Dashboard' : 'Sign in to Campus Nexus'}
                </Link>
              }
            />
          </div>
        </main>
      </div>
    );
  }

  const initials = getInitials(profile.name);
  const collegeName = profile.collegeId?.name || profile.college || '';
  const verificationMeta = getVerificationMeta(profile.verificationStatus);
  const safeResumeHref = safeHref(profile.resume);
  const validSocialLinks = (profile.socialLinks || [])
    .map((item) => ({ ...item, safeUrl: safeHref(item?.url) }))
    .filter((item) => item.safeUrl);

  const isOwn = Boolean(user && user._id === profile._id);
  const isStudentViewingAlumni =
    Boolean(user && !isOwn && user.role === 'student' && profile.role === 'alumni');
  const canDirectMessage = Boolean(
    user &&
      !isOwn &&
      ['student', 'alumni', 'collegeAdmin'].includes(user.role)
  );
  const hasTestimonials =
    profile.role === 'alumni' &&
    Array.isArray(profile.testimonials) &&
    profile.testimonials.length > 0;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-50 transition-colors duration-200">
      <PublicTopNav user={user} isDark={isDark} toggleTheme={toggleTheme} />

      {/* Clean CSS Header Banner (no external textures) */}
      <div className="h-40 sm:h-48 w-full bg-gradient-to-r from-indigo-600 via-indigo-700 to-slate-800 dark:from-indigo-950 dark:via-slate-900 dark:to-slate-950 border-b border-indigo-700/20 dark:border-slate-800" />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 -mt-20 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Identity Card + Stats + Skills + Links */}
          <div className="lg:col-span-4 space-y-6">
            <Card>
              <CardContent className="p-6 text-center space-y-5">
                {/* Avatar */}
                <div className="relative inline-block">
                  <div className="w-28 h-28 rounded-2xl overflow-hidden bg-indigo-50 dark:bg-indigo-950/70 border-4 border-white dark:border-slate-900 shadow-sm flex items-center justify-center mx-auto">
                    {profile.profilePicture && !avatarFailed ? (
                      <img
                        src={profile.profilePicture}
                        alt={profile.name || 'Member avatar'}
                        onError={() => setAvatarFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-3xl font-bold text-indigo-600 dark:text-indigo-400">
                        {initials}
                      </span>
                    )}
                  </div>

                  {profile.verificationStatus === 'verified' && (
                    <span
                      title="Verified institutional member"
                      className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-lg bg-emerald-600 text-white border-2 border-white dark:border-slate-900 flex items-center justify-center shadow-sm"
                    >
                      <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    </span>
                  )}
                </div>

                {/* Name & Badges */}
                <div className="space-y-1.5">
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
                    {profile.name}
                  </h1>
                  {profile.username && (
                    <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">
                      @{profile.username}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                    <Badge tone="indigo" className="capitalize">
                      {profile.role === 'collegeAdmin' ? 'College Admin' : profile.role || 'Member'}
                    </Badge>
                    <Badge tone={verificationMeta.tone}>
                      {verificationMeta.label}
                    </Badge>
                  </div>
                </div>

                {/* Alumni Impact / Contribution Stats */}
                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                  {profile.role === 'alumni' ? (
                    <>
                      <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
                        <p className="text-lg font-bold text-slate-900 dark:text-slate-50">
                          {profile.impactStats?.studentsHelped || 0}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Students Mentored
                        </p>
                      </div>
                      <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
                        <p className="text-lg font-bold text-slate-900 dark:text-slate-50">
                          {profile.impactStats?.referralsGiven || 0}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Referrals Shared
                        </p>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
                        <p className="text-lg font-bold text-slate-900 dark:text-slate-50">
                          {profile.contributionScore || 0}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Points
                        </p>
                      </div>
                      <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
                        <p className="text-lg font-bold text-slate-900 dark:text-slate-50">
                          {profile.badges?.length || 0}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Badges
                        </p>
                      </div>
                    </>
                  )}
                </div>

                {/* Key Info List */}
                <div className="space-y-2.5 text-left text-sm pt-2 border-t border-slate-200 dark:border-slate-800">
                  {(profile.currentRole || profile.company) && (
                    <div className="flex items-center gap-2.5 text-slate-600 dark:text-slate-300">
                      <Briefcase className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        <span className="capitalize">{profile.currentRole || 'Member'}</span>
                        {profile.company ? ` at ${profile.company}` : ''}
                      </span>
                    </div>
                  )}

                  {collegeName && (
                    <div className="flex items-center gap-2.5 text-slate-600 dark:text-slate-300">
                      <Building2 className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                      <span className="truncate">{collegeName}</span>
                    </div>
                  )}

                  {profile.branch && (
                    <div className="flex items-center gap-2.5 text-slate-600 dark:text-slate-300">
                      <BookOpen className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                      <span className="truncate">{profile.branch}</span>
                    </div>
                  )}

                  {profile.batch && (
                    <div className="flex items-center gap-2.5 text-slate-600 dark:text-slate-300">
                      <GraduationCap className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                      <span>Class of {profile.batch}</span>
                    </div>
                  )}
                </div>

                {/* Earned Badges */}
                {profile.badges?.length > 0 && (
                  <div className="flex flex-wrap justify-center gap-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                    {profile.badges.map((badge) => (
                      <Badge key={badge} tone="sky">
                        <Award className="w-3 h-3" aria-hidden="true" />
                        {badge}
                      </Badge>
                    ))}
                  </div>
                )}

                {/* Real Actions */}
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  {!user ? (
                    <Link to="/login" className="btn-primary w-full">
                      Sign in to connect
                    </Link>
                  ) : isOwn ? (
                    <Link to="/profile" className="btn-secondary w-full">
                      <Pencil className="w-4 h-4" aria-hidden="true" />
                      Edit your profile
                    </Link>
                  ) : (
                    <>
                      {isStudentViewingAlumni && (
                        <>
                          {mentorshipRequested ? (
                            <div className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 text-xs font-medium">
                              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                              Mentorship request sent
                            </div>
                          ) : showMentorshipForm ? (
                            <form
                              onSubmit={handleMentorshipSubmit}
                              className="text-left space-y-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800"
                            >
                              <label
                                htmlFor="public-mentorship-note"
                                className="field-label"
                              >
                                Introduction message
                              </label>
                              <textarea
                                id="public-mentorship-note"
                                rows={3}
                                value={mentorshipMessage}
                                onChange={(e) => setMentorshipMessage(e.target.value)}
                                placeholder="Introduce yourself and share what guidance you are looking for..."
                                className="input-field text-xs resize-y"
                              />
                              <div className="flex items-center gap-2">
                                <Button
                                  type="submit"
                                  size="sm"
                                  loading={requestingMentorship}
                                  className="flex-1"
                                >
                                  Send Request
                                </Button>
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => setShowMentorshipForm(false)}
                                  disabled={requestingMentorship}
                                >
                                  Cancel
                                </Button>
                              </div>
                            </form>
                          ) : (
                            <Button
                              type="button"
                              className="w-full"
                              onClick={() => setShowMentorshipForm(true)}
                            >
                              <HeartHandshake className="w-4 h-4" aria-hidden="true" />
                              Request Mentorship
                            </Button>
                          )}

                          <Link to="/mentorship" className="btn-secondary w-full">
                            View Mentorship Hub
                          </Link>
                        </>
                      )}

                      {canDirectMessage && profile._id && (
                        <Link
                          to={`/chat?select=${encodeURIComponent(profile._id)}`}
                          className={
                            isStudentViewingAlumni ? 'btn-secondary w-full' : 'btn-primary w-full'
                          }
                        >
                          <MessageSquare className="w-4 h-4" aria-hidden="true" />
                          Send Message
                        </Link>
                      )}
                    </>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Skills */}
            {profile.skills?.length > 0 && (
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Code2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                    <CardTitle>Skills</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {profile.skills.map((skill, idx) => (
                      <Badge key={`${skill}-${idx}`} tone="slate">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* External Links & Resume */}
            {(safeResumeHref || validSocialLinks.length > 0) && (
              <Card>
                <CardHeader>
                  <CardTitle>Links &amp; Resume</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {safeResumeHref && (
                    <a
                      href={safeResumeHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 p-3 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800/60 text-sm font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950/80 transition-colors"
                    >
                      <span className="inline-flex items-center gap-2">
                        <FileText className="w-4 h-4" aria-hidden="true" />
                        View Resume (PDF)
                      </span>
                      <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </a>
                  )}

                  {validSocialLinks.map((link, idx) => (
                    <a
                      key={`${link.platform}-${idx}`}
                      href={link.safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-sm font-medium text-slate-700 dark:text-slate-300 hover:border-indigo-300 dark:hover:border-indigo-700 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <Globe className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                        {link.platform || 'Website'}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </a>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Alumni Testimonials (gated accurately on profile.testimonials?.length > 0) */}
            {hasTestimonials && (
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Quote className="w-4 h-4 text-amber-500" aria-hidden="true" />
                    <CardTitle>Student Testimonials</CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {profile.testimonials.slice(0, 3).map((item, idx) => (
                    <blockquote
                      key={item._id || `testimonial-${idx}`}
                      className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 leading-relaxed"
                    >
                      &ldquo;{item.text}&rdquo;
                    </blockquote>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>

          {/* Right Column: Bio, Experience, Projects */}
          <div className="lg:col-span-8 space-y-6">
            {/* Bio */}
            <Card>
              <CardHeader>
                <CardTitle>About</CardTitle>
              </CardHeader>
              <CardContent>
                {profile.bio ? (
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                    {profile.bio}
                  </p>
                ) : (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    No biography added yet.
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Experience */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                  <CardTitle>Work Experience</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                {profile.experience?.length > 0 ? (
                  <div className="space-y-6">
                    {profile.experience.map((exp, idx) => (
                      <div
                        key={exp._id || `pub-exp-${idx}`}
                        className="pl-5 border-l-2 border-slate-200 dark:border-slate-800 space-y-1"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                            {exp.role || 'Role'}
                          </h3>
                          {exp.duration && (
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                              {exp.duration}
                            </span>
                          )}
                        </div>
                        {exp.company && (
                          <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">
                            {exp.company}
                          </p>
                        )}
                        {exp.description && (
                          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed pt-1">
                            {exp.description}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    No work experience listed yet.
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Projects */}
            {profile.projects?.length > 0 && (
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Code2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    <CardTitle>Projects</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {profile.projects.map((proj, idx) => (
                      <div
                        key={proj._id || `pub-proj-${idx}`}
                        className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3"
                      >
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                            {proj.title || 'Project'}
                          </h3>
                          {proj.description && (
                            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                              {proj.description}
                            </p>
                          )}
                        </div>
                        {proj.techStack?.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {proj.techStack.map((tech, tIdx) => (
                              <Badge key={`${tech}-${tIdx}`} tone="slate">
                                {tech}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 py-6 text-center">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Campus Nexus &middot; Verified Institutional Student &amp; Alumni Network
        </p>
      </footer>
    </div>
  );
};

export default PublicProfile;
