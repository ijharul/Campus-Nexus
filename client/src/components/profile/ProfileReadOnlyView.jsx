import { Link } from 'react-router-dom';
import {
  Building2,
  Briefcase,
  GraduationCap,
  GitBranch,
  Globe,
  ExternalLink,
  FileText,
  MessageSquare,
  ShieldAlert,
  Target,
  BookOpen,
  Award,
  HeartHandshake,
} from 'lucide-react';
import { getInitials, safeHref } from '../../utils/sanitizeUrl';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { getVerificationMeta } from './verificationMeta';

const ROLE_DISPLAY = {
  student: 'Student',
  alumni: 'Alumni',
  collegeAdmin: 'College Admin',
  superAdmin: 'Super Admin',
};

const getCollegeId = (ref) => {
  if (!ref) return null;
  if (typeof ref === 'object') return ref._id ? String(ref._id) : null;
  return String(ref);
};

const ProfileReadOnlyView = ({ profile, currentUser, onOpenReport }) => {
  if (!profile) return null;

  const isMemberRole = ['student', 'alumni'].includes(profile.role);
  const collegeName = profile.collegeId?.name || profile.college || '';
  const verificationMeta = getVerificationMeta(profile.verificationStatus);
  const safeResumeUrl = safeHref(profile.resume);
  const validSocialLinks = (profile.socialLinks || [])
    .map((item) => ({ ...item, safeUrl: safeHref(item?.url) }))
    .filter((item) => item.safeUrl);

  const initials = getInitials(profile.name);
  const canMessage = ['student', 'alumni', 'collegeAdmin'].includes(currentUser?.role);
  const canRequestMentorship =
    currentUser?.role === 'student' && profile.role === 'alumni';

  const isSelf = Boolean(
    currentUser?._id &&
      profile._id &&
      String(currentUser._id) === String(profile._id)
  );
  const myCollegeId = getCollegeId(currentUser?.collegeId);
  const targetCollegeId = getCollegeId(profile.collegeId);
  const canReport = Boolean(
    !isSelf &&
      currentUser?.role !== 'superAdmin' &&
      profile.role !== 'superAdmin' &&
      myCollegeId &&
      targetCollegeId &&
      myCollegeId === targetCollegeId
  );

  return (
    <div className="space-y-6">
      {/* Summary Header Card */}
      <Card>
        <CardContent className="flex flex-col md:flex-row md:items-center gap-6">
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden bg-indigo-50 dark:bg-indigo-950/60 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0 mx-auto md:mx-0">
            {profile.profilePicture ? (
              <img
                src={profile.profilePicture}
                alt={profile.name || 'Member avatar'}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                {initials}
              </span>
            )}
          </div>

          <div className="flex-1 min-w-0 text-center md:text-left space-y-2">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50 truncate">
                {profile.name}
              </h2>
              <Badge tone="indigo">
                {ROLE_DISPLAY[profile.role] || 'Member'}
              </Badge>
              {isMemberRole && (
                <Badge tone={verificationMeta.tone}>
                  {verificationMeta.label}
                </Badge>
              )}
            </div>

            {isMemberRole && profile.username && (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                @{profile.username}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-4 gap-y-1.5 text-sm text-slate-600 dark:text-slate-400">
              {(profile.currentRole || profile.company) && profile.role !== 'collegeAdmin' && (
                <span className="inline-flex items-center gap-1.5">
                  <Briefcase className="w-4 h-4 text-slate-400" aria-hidden="true" />
                  <span className="capitalize">{profile.currentRole || 'Member'}</span>
                  {profile.company ? ` at ${profile.company}` : ''}
                </span>
              )}
              {collegeName && (
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-slate-400" aria-hidden="true" />
                  <span>{collegeName}</span>
                </span>
              )}
              {profile.batch && (
                <span className="inline-flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4 text-slate-400" aria-hidden="true" />
                  <span>Class of {profile.batch}</span>
                </span>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-center md:justify-end gap-2.5 shrink-0">
            {canMessage && profile._id && (
              <Link
                to={`/chat?select=${encodeURIComponent(profile._id)}`}
                className="btn-primary"
              >
                <MessageSquare className="w-4 h-4" aria-hidden="true" />
                Message
              </Link>
            )}

            {canRequestMentorship && (
              <Link to="/mentorship" className="btn-secondary">
                <HeartHandshake className="w-4 h-4" aria-hidden="true" />
                Mentorship
              </Link>
            )}

            {isMemberRole && profile.username && profile.isPublic !== false && (
              <Link
                to={`/u/${encodeURIComponent(profile.username)}`}
                className="btn-secondary"
              >
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
                Public Portfolio
              </Link>
            )}

            {canReport && (
              <Button
                type="button"
                variant="ghost"
                onClick={onOpenReport}
                aria-label={`Report ${profile.name || 'this user'}`}
                className="text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-700"
              >
                <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                Report
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Main Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Sidebar Info */}
        <div className="space-y-6">
          {/* Academic / Institutional Details */}
          <Card>
            <CardHeader>
              <CardTitle>
                {profile.role === 'collegeAdmin'
                  ? 'Institutional Details'
                  : 'Overview'}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3.5 text-sm">
              {collegeName && (
                <div className="flex items-start gap-2.5">
                  <Building2 className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Institution</p>
                    <p className="font-medium text-slate-900 dark:text-slate-100">{collegeName}</p>
                  </div>
                </div>
              )}

              {profile.branch && (
                <div className="flex items-start gap-2.5">
                  <BookOpen className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Department / Branch</p>
                    <p className="font-medium text-slate-900 dark:text-slate-100">{profile.branch}</p>
                  </div>
                </div>
              )}

              {profile.year && (
                <div className="flex items-start gap-2.5">
                  <GraduationCap className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Current Year</p>
                    <p className="font-medium text-slate-900 dark:text-slate-100">Year {profile.year}</p>
                  </div>
                </div>
              )}

              {profile.batch && (
                <div className="flex items-start gap-2.5">
                  <GraduationCap className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Graduation Year</p>
                    <p className="font-medium text-slate-900 dark:text-slate-100">{profile.batch}</p>
                  </div>
                </div>
              )}

              {profile.cgpa !== undefined && profile.cgpa !== null && profile.cgpa !== '' && (
                <div className="flex items-start gap-2.5">
                  <Award className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">CGPA</p>
                    <p className="font-medium text-slate-900 dark:text-slate-100">{profile.cgpa} / 10</p>
                  </div>
                </div>
              )}

              {profile.careerGoal && (
                <div className="flex items-start gap-2.5">
                  <Target className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Career Goal</p>
                    <p className="font-medium text-slate-900 dark:text-slate-100">{profile.careerGoal}</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Skills */}
          {profile.skills?.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Skills</CardTitle>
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

          {/* Resume & Social Links */}
          {(safeResumeUrl || validSocialLinks.length > 0) && (
            <Card>
              <CardHeader>
                <CardTitle>Links &amp; Documents</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {safeResumeUrl && (
                  <a
                    href={safeResumeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-3 p-3 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950/80 transition-colors"
                  >
                    <span className="inline-flex items-center gap-2 text-sm font-medium">
                      <FileText className="w-4 h-4" aria-hidden="true" />
                      View Resume (PDF)
                    </span>
                    <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </a>
                )}

                {validSocialLinks.length > 0 && (
                  <div className="space-y-2">
                    {validSocialLinks.map((link, idx) => (
                      <a
                        key={`${link.platform}-${idx}`}
                        href={link.safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-300 hover:border-indigo-300 dark:hover:border-indigo-700 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                      >
                        <span className="inline-flex items-center gap-2 font-medium truncate">
                          <Globe className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                          {link.platform || 'Website'}
                        </span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Bio */}
          <Card>
            <CardHeader>
              <CardTitle>About</CardTitle>
            </CardHeader>
            <CardContent>
              {profile.bio ? (
                <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                  {profile.bio}
                </p>
              ) : (
                <p className="text-sm text-slate-500 dark:text-slate-400 italic">
                  No biography provided yet.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Experience */}
          {profile.role !== 'collegeAdmin' && (
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2.5">
                  <Briefcase className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                  <CardTitle>Work Experience</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                {profile.experience?.length > 0 ? (
                  <div className="space-y-6">
                    {profile.experience.map((exp, idx) => (
                      <div
                        key={exp._id || `exp-ro-${idx}`}
                        className="relative pl-5 border-l-2 border-slate-200 dark:border-slate-800 space-y-1"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                          <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {exp.role || 'Role'}
                          </h4>
                          {exp.duration && (
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                              {exp.duration}
                            </span>
                          )}
                        </div>
                        {exp.company && (
                          <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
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
          )}

          {/* Projects */}
          {profile.role !== 'collegeAdmin' && (
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2.5">
                  <GitBranch className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <CardTitle>Projects</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                {profile.projects?.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {profile.projects.map((proj, idx) => (
                      <div
                        key={proj._id || `proj-ro-${idx}`}
                        className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3"
                      >
                        <div>
                          <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {proj.title || 'Untitled Project'}
                          </h4>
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
                ) : (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    No projects listed yet.
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProfileReadOnlyView;
