import { useState, useEffect, useContext, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  User,
  Save,
  Building2,
  Briefcase,
  Loader2,
  UserX,
  ArrowLeft,
  RefreshCw,
} from 'lucide-react';
import api from '../services/api';
import { AuthContext } from '../contexts/AuthContext';
import { safeHref } from '../utils/sanitizeUrl';
import { getRoleHome } from '../components/ProtectedRoute';
import ReportModal from '../components/ReportModal';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import PageHeader from '../components/ui/PageHeader';
import EmptyState from '../components/ui/EmptyState';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';
import ProfileIdentityCard from '../components/profile/ProfileIdentityCard';
import ProfileExperienceSection from '../components/profile/ProfileExperienceSection';
import ProfileProjectsSection from '../components/profile/ProfileProjectsSection';
import ProfileSocialLinksSection from '../components/profile/ProfileSocialLinksSection';
import ProfileResumeSection from '../components/profile/ProfileResumeSection';
import ProfileSecuritySection from '../components/profile/ProfileSecuritySection';
import ProfileReadOnlyView from '../components/profile/ProfileReadOnlyView';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

const INITIAL_FORM_STATE = {
  name: '',
  bio: '',
  company: '',
  currentRole: '',
  skills: '',
  batch: '',
  branch: '',
  year: '',
  cgpa: '',
  careerGoal: '',
  isPublic: true,
  username: '',
  experience: [],
  projects: [],
  socialLinks: [],
};

const Profile = () => {
  const { userId } = useParams();
  const { user, updateUser } = useContext(AuthContext);

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [isReporting, setIsReporting] = useState(false);
  const [isOwnProfile, setIsOwnProfile] = useState(() => !userId || userId === user?._id);

  const [resumeFile, setResumeFile] = useState(null);
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const avatarPreviewRef = useRef(null);

  const [claiming, setClaiming] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM_STATE);

  // Revoke object URL on unmount to prevent memory leaks
  useEffect(() => {
    return () => {
      if (avatarPreviewRef.current) {
        URL.revokeObjectURL(avatarPreviewRef.current);
        avatarPreviewRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    let active = true;
    const own = !userId || userId === user?._id;
    setIsOwnProfile(own);
    setLoading(true);
    setLoadError('');

    const fetchProfile = async () => {
      try {
        const endpoint = own
          ? '/users/profile'
          : `/users/${encodeURIComponent(userId)}/profile`;

        const { data } = await api.get(endpoint);
        if (!active) return;

        setProfile(data);

        if (own) {
          setFormData({
            name: data.name || '',
            bio: data.bio || '',
            company: data.company || '',
            currentRole: data.currentRole || (data.role === 'student' ? 'student' : ''),
            skills: Array.isArray(data.skills) ? data.skills.join(', ') : '',
            batch: data.batch !== undefined && data.batch !== null ? String(data.batch) : '',
            branch: data.branch || '',
            year: data.year !== undefined && data.year !== null ? String(data.year) : '',
            cgpa: data.cgpa !== undefined && data.cgpa !== null ? String(data.cgpa) : '',
            careerGoal: data.careerGoal || '',
            isPublic: data.isPublic !== false,
            username: data.username || '',
            experience: Array.isArray(data.experience) ? data.experience : [],
            projects: Array.isArray(data.projects)
              ? data.projects.map((p) => ({
                  ...p,
                  techStack: Array.isArray(p.techStack)
                    ? p.techStack.join(', ')
                    : p.techStack || '',
                }))
              : [],
            socialLinks: Array.isArray(data.socialLinks) ? data.socialLinks : [],
          });
        }
      } catch (err) {
        if (!active) return;
        const msg = err.response?.data?.message || 'Unable to load profile details.';
        setLoadError(msg);
        setProfile(null);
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
  }, [userId, user?._id, retryKey]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const replaceAvatarPreview = (nextUrl) => {
    if (avatarPreviewRef.current) {
      URL.revokeObjectURL(avatarPreviewRef.current);
    }
    avatarPreviewRef.current = nextUrl;
    setAvatarPreview(nextUrl);
  };

  const handleAvatarChange = (e) => {
    const selected = e.target.files?.[0];
    e.target.value = '';
    if (!selected) return;

    if (!selected.type.startsWith('image/')) {
      toast.error('Please select a valid image file (PNG, JPG, or WebP).');
      return;
    }

    if (selected.size > MAX_FILE_SIZE_BYTES) {
      toast.error('Profile photo must be 5MB or smaller.');
      return;
    }

    setAvatarFile(selected);
    replaceAvatarPreview(URL.createObjectURL(selected));
  };

  const handleClearAvatar = () => {
    setAvatarFile(null);
    replaceAvatarPreview(null);
  };

  const handleResumeChange = (e) => {
    const selected = e.target.files?.[0];
    e.target.value = '';
    if (!selected) return;

    if (selected.type !== 'application/pdf') {
      toast.error('Resume must be a PDF file.');
      return;
    }

    if (selected.size > MAX_FILE_SIZE_BYTES) {
      toast.error('Resume file must be 5MB or smaller.');
      return;
    }

    setResumeFile(selected);
  };

  const handleClearResume = () => {
    setResumeFile(null);
  };

  // Immutable array helpers
  const handleAddArrayItem = (key, defaultObj) => {
    setFormData((prev) => ({
      ...prev,
      [key]: [...prev[key], defaultObj],
    }));
  };

  const handleRemoveArrayItem = (key, index) => {
    setFormData((prev) => ({
      ...prev,
      [key]: prev[key].filter((_, i) => i !== index),
    }));
  };

  const handleArrayChange = (key, index, field, value) => {
    setFormData((prev) => ({
      ...prev,
      [key]: prev[key].map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      ),
    }));
  };

  const handleClaimUsername = async () => {
    const cleaned = formData.username.trim().toLowerCase();
    if (!cleaned) return;
    if (!/^[a-z0-9_]{3,20}$/.test(cleaned)) {
      toast.error(
        'Handle must be 3–20 characters and contain only lowercase letters, numbers, or underscores.'
      );
      return;
    }

    setClaiming(true);
    try {
      const { data } = await api.put('/users/username', { username: cleaned });
      const finalUsername = data?.username || cleaned;
      toast.success('Public profile handle claimed.');
      setProfile((prev) => (prev ? { ...prev, username: finalUsername } : prev));
      setFormData((prev) => ({ ...prev, username: finalUsername }));
      updateUser({ username: finalUsername });
    } catch (err) {
      toast.error(err.response?.data?.message || 'That handle is unavailable.');
    } finally {
      setClaiming(false);
    }
  };

  const handleRequestVerification = async () => {
    setVerifying(true);
    try {
      await api.post('/users/verify-request', {
        graduationYear: formData.batch ? Number(formData.batch) : undefined,
      });
      toast.success('Verification request submitted for review.');
      setProfile((prev) => (prev ? { ...prev, verificationStatus: 'pending' } : prev));
      updateUser({ verificationStatus: 'pending' });
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Unable to submit verification request.'
      );
    } finally {
      setVerifying(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const trimmedName = formData.name.trim();
    if (!trimmedName) {
      toast.error('Full name cannot be empty.');
      return;
    }

    if (formData.batch !== '') {
      const batchNum = Number(formData.batch);
      if (!Number.isInteger(batchNum) || batchNum < 1950 || batchNum > 2035) {
        toast.error('Graduation year must be a valid year between 1950 and 2035.');
        return;
      }
    }

    if (user?.role === 'student' && formData.year !== '') {
      const yearNum = Number(formData.year);
      if (!Number.isInteger(yearNum) || yearNum < 1 || yearNum > 6) {
        toast.error('Current academic year must be between 1 and 6.');
        return;
      }
    }

    if (user?.role === 'student' && formData.cgpa !== '') {
      const cgpaNum = Number(formData.cgpa);
      if (Number.isNaN(cgpaNum) || cgpaNum < 0 || cgpaNum > 10) {
        toast.error('CGPA must be a number between 0 and 10.');
        return;
      }
    }

    // Validate & clean social links
    const cleanedSocialLinks = [];
    for (const item of formData.socialLinks) {
      const platform = (item.platform || '').trim();
      const url = (item.url || '').trim();
      if (!platform && !url) continue;
      if (!platform || !url) {
        toast.error('Each social link requires both a platform and a valid URL.');
        return;
      }
      if (!safeHref(url)) {
        toast.error(`Invalid URL for ${platform}. URLs must start with http:// or https://.`);
        return;
      }
      cleanedSocialLinks.push({ platform, url });
    }

    // Normalize projects techStack into string arrays
    const normalizedProjects = formData.projects
      .map((proj) => ({
        title: (proj.title || '').trim(),
        description: (proj.description || '').trim(),
        techStack: Array.isArray(proj.techStack)
          ? proj.techStack.map((t) => String(t).trim()).filter(Boolean)
          : String(proj.techStack || '')
              .split(',')
              .map((t) => t.trim())
              .filter(Boolean),
      }))
      .filter((p) => p.title || p.description || p.techStack.length > 0);

    const normalizedExperience = formData.experience
      .map((exp) => ({
        role: (exp.role || '').trim(),
        company: (exp.company || '').trim(),
        duration: (exp.duration || '').trim(),
        description: (exp.description || '').trim(),
      }))
      .filter((exp) => exp.role || exp.company || exp.duration || exp.description);

    const resolvedCompany =
      user?.role === 'student' && formData.currentRole !== 'intern'
        ? ''
        : formData.company.trim();

    const updateData = new FormData();
    updateData.append('name', trimmedName);
    updateData.append('bio', formData.bio.trim());
    updateData.append('company', resolvedCompany);
    updateData.append('currentRole', formData.currentRole);
    updateData.append('skills', formData.skills);
    updateData.append('branch', formData.branch.trim());
    updateData.append('careerGoal', formData.careerGoal.trim());
    updateData.append('isPublic', String(Boolean(formData.isPublic)));

    updateData.append(
      'batch',
      formData.batch !== '' ? String(Number(formData.batch)) : ''
    );
    if (user?.role === 'student') {
      updateData.append(
        'year',
        formData.year !== '' ? String(Number(formData.year)) : ''
      );
      updateData.append(
        'cgpa',
        formData.cgpa !== '' ? String(Number(formData.cgpa)) : ''
      );
    }

    // Simultaneous avatar + resume uploads using dedicated field names
    if (avatarFile) {
      updateData.append('avatar', avatarFile);
    }
    if (resumeFile) {
      updateData.append('resume', resumeFile);
    }

    updateData.append('experience', JSON.stringify(normalizedExperience));
    updateData.append('projects', JSON.stringify(normalizedProjects));
    updateData.append('socialLinks', JSON.stringify(cleanedSocialLinks));

    setSaving(true);
    try {
      const { data } = await api.put('/users/profile', updateData);

      setProfile(data);
      updateUser(data);

      setFormData((prev) => ({
        ...prev,
        company: data.company || '',
        batch: data.batch !== undefined && data.batch !== null ? String(data.batch) : '',
        year: data.year !== undefined && data.year !== null ? String(data.year) : '',
        cgpa: data.cgpa !== undefined && data.cgpa !== null ? String(data.cgpa) : '',
        experience: Array.isArray(data.experience) ? data.experience : normalizedExperience,
        projects: Array.isArray(data.projects)
          ? data.projects.map((p) => ({
              ...p,
              techStack: Array.isArray(p.techStack) ? p.techStack.join(', ') : '',
            }))
          : normalizedProjects.map((p) => ({
              ...p,
              techStack: p.techStack.join(', '),
            })),
        socialLinks: Array.isArray(data.socialLinks) ? data.socialLinks : cleanedSocialLinks,
      }));

      setAvatarFile(null);
      replaceAvatarPreview(null);
      setResumeFile(null);

      toast.success('Profile updated successfully.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to save profile changes.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 text-indigo-600 dark:text-indigo-400 animate-spin" aria-hidden="true" />
        <p className="text-sm text-slate-500 dark:text-slate-400">Loading profile...</p>
      </div>
    );
  }

  const fallbackPath =
    user?.role === 'superAdmin' ? getRoleHome(user.role) : '/directory';
  const fallbackLabel =
    user?.role === 'superAdmin' ? 'Back to Dashboard' : 'Back to Directory';

  if (loadError || !profile) {
    return (
      <div className="max-w-2xl mx-auto py-12">
        <EmptyState
          icon={UserX}
          title="Profile unavailable"
          description={loadError || 'We could not find the requested member profile.'}
          action={
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Button
                type="button"
                variant="primary"
                onClick={() => setRetryKey((prev) => prev + 1)}
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                Retry
              </Button>
              <Link to={fallbackPath} className="btn-secondary">
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                {fallbackLabel}
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  const avatarSrc = avatarPreview || profile?.profilePicture || null;
  const collegeName = profile?.collegeId?.name || profile?.college || 'Not assigned';
  const isAdminRole = user?.role === 'collegeAdmin' || user?.role === 'superAdmin';
  const isStudent = user?.role === 'student';

  return (
    <div className="max-w-4xl mx-auto w-full pb-12 space-y-6 animate-in fade-in">
      <PageHeader
        title={isOwnProfile ? 'Profile Settings' : profile.name || 'Member Profile'}
        description={
          isOwnProfile
            ? 'Manage your academic profile, career milestones, resume, and public portfolio visibility.'
            : 'View member background, projects, and campus affiliation.'
        }
        actions={
          !isOwnProfile && (
            <Link to={fallbackPath} className="btn-secondary">
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              {user?.role === 'superAdmin' ? 'Dashboard' : 'Directory'}
            </Link>
          )
        }
      />

      {isOwnProfile ? (
        <div className="space-y-6">
          <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          {/* Avatar, Verification & Public Handle */}
          <ProfileIdentityCard
            profile={profile}
            formData={formData}
            setFormData={setFormData}
            avatarSrc={avatarSrc}
            avatarFile={avatarFile}
            onAvatarChange={handleAvatarChange}
            onClearAvatar={handleClearAvatar}
            verifying={verifying}
            onRequestVerification={handleRequestVerification}
            claiming={claiming}
            onClaimUsername={handleClaimUsername}
          />

          {/* Basic & Academic Information */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/60 flex items-center justify-center shrink-0">
                  <User className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <CardTitle>Personal &amp; Academic Details</CardTitle>
                  <CardDescription>
                    Keep your profile details accurate so peers, mentors, and recruiters can find you.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <Input
                id="profile-name"
                name="name"
                label="Full name"
                required
                value={formData.name}
                onChange={handleChange}
                placeholder="Your full name"
              />

              {/* Institution Read-Only Display */}
              <div>
                <span className="field-label">Institution</span>
                <div className="flex items-center gap-2.5 h-[42px] px-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-300">
                  <Building2 className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                  <span className="truncate font-medium">{collegeName}</span>
                </div>
              </div>

              {!isAdminRole && (
                <>
                  <Input
                    id="profile-branch"
                    name="branch"
                    label="Department / Branch"
                    value={formData.branch}
                    onChange={handleChange}
                    placeholder="e.g. Computer Science & Engineering"
                  />

                  <Input
                    id="profile-batch"
                    name="batch"
                    type="number"
                    min={1950}
                    max={2035}
                    label="Graduation year"
                    value={formData.batch}
                    onChange={handleChange}
                    placeholder="e.g. 2026"
                  />

                  {isStudent && (
                    <>
                      <Input
                        id="profile-year"
                        name="year"
                        type="number"
                        min={1}
                        max={6}
                        label="Current year of study"
                        value={formData.year}
                        onChange={handleChange}
                        placeholder="e.g. 3"
                      />

                      <Input
                        id="profile-cgpa"
                        name="cgpa"
                        type="number"
                        step="0.01"
                        min={0}
                        max={10}
                        label="CGPA (0–10)"
                        value={formData.cgpa}
                        onChange={handleChange}
                        placeholder="e.g. 8.50"
                      />
                    </>
                  )}

                  <Input
                    id="profile-career-goal"
                    name="careerGoal"
                    label="Career goal"
                    value={formData.careerGoal}
                    onChange={handleChange}
                    placeholder="e.g. Full-Stack Engineer, Data Scientist"
                    containerClassName={isStudent ? 'md:col-span-2' : ''}
                  />

                  {isStudent ? (
                    <div className="md:col-span-2 flex items-center justify-between gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                      <div>
                        <label
                          htmlFor="profile-intern-toggle"
                          className="text-sm font-medium text-slate-900 dark:text-slate-100 cursor-pointer"
                        >
                          Currently serving an internship
                        </label>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Enable to display your current organization and internship experience.
                        </p>
                      </div>
                      <input
                        id="profile-intern-toggle"
                        type="checkbox"
                        checked={formData.currentRole === 'intern'}
                        onChange={(e) => {
                          const isIntern = e.target.checked;
                          setFormData((prev) => ({
                            ...prev,
                            currentRole: isIntern ? 'intern' : 'student',
                            company: isIntern ? prev.company : '',
                          }));
                        }}
                        className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 cursor-pointer accent-indigo-600 shrink-0"
                      />
                    </div>
                  ) : (
                    <div>
                      <label htmlFor="profile-current-role" className="field-label">
                        Current status
                      </label>
                      <select
                        id="profile-current-role"
                        name="currentRole"
                        value={formData.currentRole}
                        onChange={handleChange}
                        className="input-field"
                      >
                        <option value="">Select status</option>
                        <option value="employee">Working Professional</option>
                        <option value="founder">Founder / Entrepreneur</option>
                        <option value="intern">Intern</option>
                        <option value="student">Higher Studies</option>
                      </select>
                    </div>
                  )}

                  {!(isStudent && formData.currentRole !== 'intern') && (
                    <Input
                      id="profile-company"
                      name="company"
                      label="Current organization / company"
                      icon={Briefcase}
                      value={formData.company}
                      onChange={handleChange}
                      placeholder="e.g. Microsoft, Razorpay, Stripe"
                      containerClassName="md:col-span-2"
                    />
                  )}
                </>
              )}

              <div className="md:col-span-2">
                <label htmlFor="profile-bio" className="field-label">
                  Short biography
                </label>
                <textarea
                  id="profile-bio"
                  name="bio"
                  rows={3}
                  value={formData.bio}
                  onChange={handleChange}
                  placeholder="Share a concise summary of your academic background, interests, and experience..."
                  className="input-field resize-y"
                />
              </div>

              {!isAdminRole && (
                <Input
                  id="profile-skills"
                  name="skills"
                  label="Skills (comma-separated)"
                  value={formData.skills}
                  onChange={handleChange}
                  placeholder="React, Node.js, Python, System Design"
                  containerClassName="md:col-span-2"
                />
              )}
            </CardContent>
          </Card>

          {/* Social Links */}
          <ProfileSocialLinksSection
            socialLinks={formData.socialLinks}
            onAdd={handleAddArrayItem}
            onRemove={handleRemoveArrayItem}
            onChange={handleArrayChange}
          />

          {/* Experience, Projects & Resume (Non-Admin Roles) */}
          {!isAdminRole && (
            <>
              <ProfileExperienceSection
                experience={formData.experience}
                onAdd={handleAddArrayItem}
                onRemove={handleRemoveArrayItem}
                onChange={handleArrayChange}
              />

              <ProfileProjectsSection
                projects={formData.projects}
                onAdd={handleAddArrayItem}
                onRemove={handleRemoveArrayItem}
                onChange={handleArrayChange}
              />

              <ProfileResumeSection
                resumeUrl={profile.resume}
                resumeFile={resumeFile}
                onResumeChange={handleResumeChange}
                onClearResume={handleClearResume}
              />
            </>
          )}

          {/* Save Action Bar */}
          <div className="flex items-center justify-end pt-2">
            <Button type="submit" size="lg" loading={saving} className="w-full sm:w-auto">
              {!saving && <Save className="w-4 h-4" aria-hidden="true" />}
              {saving ? 'Saving changes...' : 'Save Changes'}
            </Button>
          </div>
          </form>

          {/* Password & Account Security (available to all 4 roles) */}
          <ProfileSecuritySection />
        </div>
      ) : (
        <ProfileReadOnlyView
          profile={profile}
          currentUser={user}
          onOpenReport={() => setIsReporting(true)}
        />
      )}

      {isReporting && (
        <ReportModal
          targetUser={profile}
          onClose={() => setIsReporting(false)}
        />
      )}
    </div>
  );
};

export default Profile;
