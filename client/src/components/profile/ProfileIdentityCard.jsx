import { Link } from 'react-router-dom';
import {
  Camera,
  ShieldCheck,
  Clock,
  ShieldAlert,
  Copy,
  ExternalLink,
  Globe,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getInitials } from '../../utils/sanitizeUrl';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../ui/Card';
import { getVerificationMeta } from './verificationMeta';

const ProfileIdentityCard = ({
  profile,
  formData,
  setFormData,
  avatarSrc,
  avatarFile,
  onAvatarChange,
  onClearAvatar,
  verifying,
  onRequestVerification,
  claiming,
  onClaimUsername,
}) => {
  const isMemberRole = ['student', 'alumni'].includes(profile?.role);
  const initials = getInitials(formData.name || profile?.name);
  const verificationStatus = profile?.verificationStatus || 'none';
  const verificationMeta = getVerificationMeta(verificationStatus);
  const isVerified = verificationStatus === 'verified';
  const isPending = verificationStatus === 'pending';

  const publicUrl = profile?.username
    ? `${window.location.origin}/u/${profile.username}`
    : '';

  const handleCopyUrl = async () => {
    if (!publicUrl) return;
    try {
      await navigator.clipboard.writeText(publicUrl);
      toast.success('Public profile URL copied to clipboard.');
    } catch {
      toast.error('Unable to copy link. You can select and copy it manually.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Avatar Card */}
      <Card>
        <CardContent className="flex flex-col sm:flex-row items-center gap-6">
          <div className="relative shrink-0">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden bg-indigo-50 dark:bg-indigo-950/60 border border-slate-200 dark:border-slate-700 flex items-center justify-center">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={formData.name || 'Profile avatar'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                  {initials}
                </span>
              )}
            </div>

            <label
              htmlFor="profile-avatar-upload"
              aria-label="Upload profile photo"
              title="Upload profile photo"
              className="absolute -bottom-2 -right-2 w-9 h-9 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center cursor-pointer shadow-sm border-2 border-white dark:border-slate-900 transition-colors focus-within:ring-2 focus-within:ring-indigo-500"
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
              <input
                id="profile-avatar-upload"
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={onAvatarChange}
              />
            </label>
          </div>

          <div className="flex-1 text-center sm:text-left min-w-0">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50 truncate">
                {formData.name || profile?.name || 'Your Profile'}
              </h2>
              {isMemberRole && (
                <Badge tone={verificationMeta.tone}>{verificationMeta.label}</Badge>
              )}
            </div>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Upload a square PNG, JPG, or WebP photo up to 5MB.
            </p>

            {avatarFile && (
              <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/60 text-xs font-medium text-indigo-700 dark:text-indigo-300 max-w-full">
                <span className="truncate">Selected: {avatarFile.name}</span>
                <button
                  type="button"
                  onClick={onClearAvatar}
                  aria-label="Remove selected avatar"
                  className="text-indigo-500 hover:text-indigo-700 dark:hover:text-indigo-200 shrink-0"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Verification & Public Handle Grid (Student & Alumni only) */}
      {isMemberRole && (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Institutional Verification */}
        <Card className="flex flex-col">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Institutional Verification</CardTitle>
              <Badge tone={verificationMeta.tone}>{verificationMeta.label}</Badge>
            </div>
            <CardDescription>
              Verify your affiliation with your college to build trust across mentorship and referrals.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex-1 flex flex-col justify-between gap-4">
            {isVerified ? (
              <div className="flex items-center gap-3 p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 text-sm font-medium">
                <ShieldCheck className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>Your institutional identity is verified.</span>
              </div>
            ) : isPending ? (
              <div className="flex items-center gap-3 p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-700 dark:text-amber-300 text-sm font-medium">
                <Clock className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>Your verification request is currently under review by administrators.</span>
              </div>
            ) : (
              <div className="space-y-4">
                {verificationStatus === 'rejected' && (
                  <div className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-xs">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Your previous request was declined. Confirm your graduation year and submit again.
                    </span>
                  </div>
                )}
                <Button
                  type="button"
                  variant="secondary"
                  loading={verifying}
                  onClick={onRequestVerification}
                  className="w-full"
                >
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  {verifying ? 'Submitting request...' : 'Request Verification'}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Public Portfolio Handle & Visibility */}
        <Card className="flex flex-col">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Public Portfolio Link</CardTitle>
              <Badge tone={formData.isPublic ? 'indigo' : 'slate'}>
                <Globe className="w-3 h-3" aria-hidden="true" />
                {formData.isPublic ? 'Public' : 'Private'}
              </Badge>
            </div>
            <CardDescription>
              Share your Campus Nexus portfolio on resumes, GitHub, and applications.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex-1 flex flex-col justify-between gap-4">
            {profile?.username ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 p-3 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                  <span className="text-xs sm:text-sm font-mono text-indigo-600 dark:text-indigo-400 truncate">
                    {publicUrl}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={handleCopyUrl}
                      aria-label="Copy public profile link"
                    >
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      Copy
                    </Button>
                    <Link
                      to={`/u/${encodeURIComponent(profile.username)}`}
                      className="inline-flex items-center justify-center h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                      aria-label="View public profile"
                      title="Open public profile"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <label
                  htmlFor="profile-handle-input"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Claim your handle
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="flex-1 flex items-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden focus-within:ring-2 focus-within:ring-indigo-500/25 focus-within:border-indigo-500">
                    <span className="pl-3 pr-1 text-xs text-slate-400 dark:text-slate-500 select-none shrink-0">
                      /u/
                    </span>
                    <input
                      id="profile-handle-input"
                      type="text"
                      name="username"
                      value={formData.username}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          username: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''),
                        }))
                      }
                      placeholder="your_handle"
                      maxLength={20}
                      className="w-full py-2 pr-3 text-sm bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
                    />
                  </div>
                  <Button
                    type="button"
                    size="md"
                    loading={claiming}
                    disabled={claiming || !formData.username.trim()}
                    onClick={onClaimUsername}
                  >
                    {claiming ? 'Claiming...' : 'Claim'}
                  </Button>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  3–20 characters: lowercase letters, numbers, or underscores.
                </p>
              </div>
            )}

            {/* Public Visibility Toggle */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <label
                  htmlFor="profile-public-toggle"
                  className="text-sm font-medium text-slate-900 dark:text-slate-100 cursor-pointer"
                >
                  Make portfolio publicly accessible
                </label>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Allow anyone with your link to view your profile details.
                </p>
              </div>
              <input
                id="profile-public-toggle"
                type="checkbox"
                checked={Boolean(formData.isPublic)}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, isPublic: e.target.checked }))
                }
                className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 cursor-pointer accent-indigo-600 shrink-0"
              />
            </div>
          </CardContent>
        </Card>
      </div>
      )}
    </div>
  );
};

export default ProfileIdentityCard;
