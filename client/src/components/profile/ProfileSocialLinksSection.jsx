import { Globe, Plus, Trash2 } from 'lucide-react';
import Button from '../ui/Button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../ui/Card';

const PLATFORMS = ['LinkedIn', 'GitHub', 'Twitter', 'Portfolio', 'LeetCode', 'Other'];

const ProfileSocialLinksSection = ({
  socialLinks,
  onAdd,
  onRemove,
  onChange,
}) => {
  return (
    <Card>
      <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 border border-sky-100 dark:border-sky-900/60 flex items-center justify-center shrink-0">
            <Globe className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <CardTitle>Social &amp; Portfolio Links</CardTitle>
            <CardDescription>
              Link your LinkedIn, GitHub, or personal website using https:// URLs.
            </CardDescription>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onAdd('socialLinks', { platform: 'LinkedIn', url: '' })}
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Add Link
        </Button>
      </CardHeader>

      <CardContent className="space-y-3">
        {socialLinks.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-6 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
            No external links added yet.
          </p>
        ) : (
          socialLinks.map((social, index) => (
            <div
              key={social._id || `social-${index}`}
              className="group flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800"
            >
              <div className="sm:w-40 shrink-0">
                <label htmlFor={`social-platform-${index}`} className="sr-only">
                  Platform
                </label>
                <select
                  id={`social-platform-${index}`}
                  value={social.platform || ''}
                  onChange={(e) => onChange('socialLinks', index, 'platform', e.target.value)}
                  className="input-field"
                >
                  <option value="" disabled>
                    Select platform
                  </option>
                  {PLATFORMS.map((platform) => (
                    <option key={platform} value={platform}>
                      {platform}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex-1 min-w-0">
                <label htmlFor={`social-url-${index}`} className="sr-only">
                  Profile URL
                </label>
                <input
                  id={`social-url-${index}`}
                  type="url"
                  value={social.url || ''}
                  onChange={(e) => onChange('socialLinks', index, 'url', e.target.value)}
                  placeholder="https://github.com/username"
                  className="input-field"
                />
              </div>

              <button
                type="button"
                onClick={() => onRemove('socialLinks', index)}
                aria-label={`Remove social link ${index + 1}`}
                className="self-end sm:self-center p-2 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-all opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 shrink-0"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
};

export default ProfileSocialLinksSection;
