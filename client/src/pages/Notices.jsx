import { useState, useEffect, useContext, useMemo, useCallback } from 'react';
import { AuthContext } from '../contexts/AuthContext';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  Bell,
  Inbox,
  Plus,
  Search,
  Trash2,
  ExternalLink,
  Clock,
  Megaphone,
  Calendar,
  Video,
  Briefcase,
  Sparkles,
  AlertCircle,
  RefreshCw,
  X,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import { safeHref, getInitials, formatDate } from '../utils/sanitizeUrl';

const NOTICE_TYPES = ['Announcement', 'Event', 'Webinar', 'Job Alert', 'Opportunity'];
const FILTER_OPTIONS = ['All', ...NOTICE_TYPES];

const TYPE_CONFIG = {
  Announcement: {
    tone: 'indigo',
    bar: 'bg-indigo-600 dark:bg-indigo-500',
    icon: Megaphone,
  },
  Event: {
    tone: 'sky',
    bar: 'bg-sky-600 dark:bg-sky-500',
    icon: Calendar,
  },
  Webinar: {
    tone: 'amber',
    bar: 'bg-amber-500',
    icon: Video,
  },
  'Job Alert': {
    tone: 'emerald',
    bar: 'bg-emerald-600 dark:bg-emerald-500',
    icon: Briefcase,
  },
  Opportunity: {
    tone: 'emerald',
    bar: 'bg-emerald-600 dark:bg-emerald-500',
    icon: Sparkles,
  },
};

const ROLE_LABELS = {
  student: 'Student',
  alumni: 'Alumni',
  collegeAdmin: 'College Admin',
  superAdmin: 'Super Admin',
};

const canDeleteNotice = (notice, user) => {
  if (!notice || !user) return false;
  const isAuthor = Boolean(
    user?._id &&
      (notice.authorId === user._id ||
        (typeof notice.authorId === 'object' && notice.authorId?._id === user._id))
  );
  const isAdmin = ['collegeAdmin', 'superAdmin'].includes(user?.role);
  return isAuthor || isAdmin;
};

const NoticeCard = ({ notice, canDelete, isDeleting, onRequestDelete }) => {
  const cfg = TYPE_CONFIG[notice.type] || TYPE_CONFIG.Announcement;
  const Icon = cfg.icon;
  const externalUrl = safeHref(notice.externalLink);
  const authorName = notice.authorName || 'Institution Member';
  const roleLabel = ROLE_LABELS[notice.authorRole] || notice.authorRole || 'Member';

  return (
    <Card className="overflow-hidden flex flex-col">
      <div className={`h-1 ${cfg.bar}`} aria-hidden="true" />
      <CardContent className="p-5 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 mb-3">
          <Badge tone={cfg.tone}>
            <Icon className="w-3 h-3" aria-hidden="true" />
            {notice.type || 'Announcement'}
          </Badge>
          <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            {formatDate(notice.createdAt)}
          </span>
        </div>

        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50 leading-snug">
          {notice.title}
        </h3>

        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line break-words flex-1">
          {notice.content}
        </p>

        {externalUrl && (
          <div className="mt-4">
            <a
              href={externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors"
            >
              Learn More
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        )}
      </CardContent>

      <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-xs font-semibold flex items-center justify-center shrink-0">
            {getInitials(authorName)}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
              {authorName}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {roleLabel}
            </p>
          </div>
        </div>

        {canDelete && (
          <Button
            variant="ghost"
            size="sm"
            loading={isDeleting}
            disabled={isDeleting}
            onClick={() => onRequestDelete(notice)}
            aria-label={`Delete notice "${notice.title}"`}
            className="text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 px-2.5"
          >
            {!isDeleting && <Trash2 className="w-4 h-4" aria-hidden="true" />}
            <span className="sr-only sm:not-sr-only">Delete</span>
          </Button>
        )}
      </div>
    </Card>
  );
};

const Notices = () => {
  const { user } = useContext(AuthContext);
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [selectedType, setSelectedType] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [form, setForm] = useState({
    title: '',
    content: '',
    type: 'Announcement',
    externalLink: '',
  });
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deletingId, setDeletingId] = useState(null);
  const [noticeToDelete, setNoticeToDelete] = useState(null);

  const canPost = ['alumni', 'collegeAdmin', 'superAdmin'].includes(user?.role);

  const triggerReload = useCallback(() => {
    setError(null);
    setLoading(true);
    setReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    const loadNotices = async () => {
      try {
        const { data } = await api.get('/notices', { signal: controller.signal });
        if (!isActive) return;
        setNotices(Array.isArray(data) ? data : []);
        setError(null);
      } catch (err) {
        if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError' || !isActive) return;
        const message = err?.response?.data?.message || 'Unable to load institutional notices.';
        setError(message);
        toast.error(message);
      } finally {
        if (isActive) setLoading(false);
      }
    };

    loadNotices();

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [reloadKey]);

  // Close delete modal on Escape key
  useEffect(() => {
    if (!noticeToDelete) return;
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !deletingId) {
        setNoticeToDelete(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [noticeToDelete, deletingId]);

  const filteredNotices = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return notices.filter((notice) => {
      if (selectedType !== 'All' && notice.type !== selectedType) return false;
      if (!query) return true;
      const hay = `${notice.title || ''} ${notice.content || ''} ${notice.authorName || ''}`.toLowerCase();
      return hay.includes(query);
    });
  }, [notices, selectedType, searchQuery]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const title = form.title.trim();
    const content = form.content.trim();
    const rawLink = form.externalLink.trim();

    if (!title || !content) {
      setFormError('Title and message are required.');
      return;
    }

    if (rawLink && !safeHref(rawLink)) {
      setFormError('External link must be a valid http:// or https:// URL.');
      return;
    }

    setFormError('');
    setIsSubmitting(true);
    try {
      const payload = {
        title,
        content,
        type: form.type,
        ...(rawLink ? { externalLink: rawLink } : {}),
      };
      const { data } = await api.post('/notices', payload);
      toast.success('Notice published.');
      setForm({ title: '', content: '', type: 'Announcement', externalLink: '' });
      if (data && data._id) {
        setNotices((prev) => [data, ...prev]);
      } else {
        triggerReload();
      }
    } catch (err) {
      const message = err?.response?.data?.message || 'Failed to publish notice.';
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!noticeToDelete?._id) return;
    const targetId = noticeToDelete._id;
    setDeletingId(targetId);
    try {
      await api.delete(`/notices/${targetId}`);
      setNotices((prev) => prev.filter((item) => item._id !== targetId));
      setNoticeToDelete(null);
      toast.success('Notice deleted.');
    } catch (err) {
      const message = err?.response?.data?.message || 'Unable to delete this notice.';
      toast.error(message);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
      <PageHeader
        title="Notice Board"
        description="Institutional announcements, upcoming events, webinars, and job alerts."
        badge={
          <Badge tone="indigo">
            <Bell className="w-3 h-3" aria-hidden="true" />
            {notices.length} {notices.length === 1 ? 'Notice' : 'Notices'}
          </Badge>
        }
      />

      {/* Filters & Search Bar */}
      <Card>
        <CardContent className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label="Filter notices by category"
            className="flex items-center gap-1.5 flex-wrap"
          >
            {FILTER_OPTIONS.map((typeOption) => {
              const isSelected = selectedType === typeOption;
              return (
                <button
                  key={typeOption}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedType(typeOption)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    isSelected
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {typeOption}
                </button>
              );
            })}
          </div>

          <div className="w-full lg:w-72 relative">
            <Input
              id="notices-search"
              type="search"
              icon={Search}
              placeholder="Search notices..."
              aria-label="Search notices"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {error && (
        <Card className="border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/30">
          <CardContent className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-rose-900 dark:text-rose-200">
                  Failed to load notices
                </p>
                <p className="text-xs text-rose-700 dark:text-rose-300 mt-0.5">{error}</p>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={triggerReload}>
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      <div className={`grid grid-cols-1 ${canPost ? 'lg:grid-cols-12' : ''} gap-6 items-start`}>
        {/* Publish Notice Form */}
        {canPost && (
          <Card className="lg:col-span-4 lg:sticky lg:top-24">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Plus className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                Post a Notice
              </CardTitle>
              <CardDescription>Share an update with members of your institution.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div>
                  <label htmlFor="notice-type" className="field-label">
                    Category
                  </label>
                  <select
                    id="notice-type"
                    value={form.type}
                    onChange={(e) => setForm((prev) => ({ ...prev, type: e.target.value }))}
                    className="input-field"
                  >
                    {NOTICE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <Input
                  id="notice-title"
                  label="Title"
                  type="text"
                  placeholder="Enter notice headline"
                  value={form.title}
                  onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                  required
                />

                <div>
                  <label htmlFor="notice-content" className="field-label">
                    Message
                  </label>
                  <textarea
                    id="notice-content"
                    rows={4}
                    placeholder="Write the full announcement details..."
                    value={form.content}
                    onChange={(e) => setForm((prev) => ({ ...prev, content: e.target.value }))}
                    required
                    className="input-field resize-y"
                  />
                </div>

                <Input
                  id="notice-link"
                  label="External Link (Optional)"
                  type="url"
                  placeholder="https://example.com/register"
                  value={form.externalLink}
                  onChange={(e) => setForm((prev) => ({ ...prev, externalLink: e.target.value }))}
                  hint="Include an https:// link for registration or extra details."
                />

                {formError && (
                  <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                    {formError}
                  </p>
                )}

                <Button type="submit" loading={isSubmitting} className="w-full">
                  Publish Notice
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Notices Grid */}
        <div className={canPost ? 'lg:col-span-8' : ''}>
          {loading ? (
            <div className={`grid grid-cols-1 ${!canPost ? 'md:grid-cols-2' : ''} gap-4 animate-pulse`}>
              {[1, 2, 3, 4].map((item) => (
                <div
                  key={item}
                  className="h-44 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                />
              ))}
            </div>
          ) : filteredNotices.length === 0 ? (
            <EmptyState
              icon={Inbox}
              title={notices.length === 0 ? 'No notices posted yet' : 'No matching notices'}
              description={
                notices.length === 0
                  ? canPost
                    ? 'Use the form to publish the first notice for your institution.'
                    : 'Check back later for announcements, events, and job alerts.'
                  : 'Try adjusting your category filter or search term.'
              }
              action={
                (selectedType !== 'All' || searchQuery) && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setSelectedType('All');
                      setSearchQuery('');
                    }}
                  >
                    Clear filters
                  </Button>
                )
              }
            />
          ) : (
            <div className={`grid grid-cols-1 ${!canPost ? 'md:grid-cols-2' : ''} gap-4`}>
              {filteredNotices.map((notice) => (
                <NoticeCard
                  key={notice._id}
                  notice={notice}
                  canDelete={canDeleteNotice(notice, user)}
                  isDeleting={deletingId === notice._id}
                  onRequestDelete={setNoticeToDelete}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Accessible Delete Confirmation Modal */}
      {noticeToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-notice-title"
          onClick={() => {
            if (!deletingId) setNoticeToDelete(null);
          }}
        >
          <Card
            className="w-full max-w-md shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <CardHeader className="flex flex-row items-center justify-between gap-3">
              <CardTitle id="delete-notice-title">Delete Notice</CardTitle>
              <button
                type="button"
                onClick={() => setNoticeToDelete(null)}
                disabled={Boolean(deletingId)}
                aria-label="Close confirmation dialog"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Are you sure you want to delete{' '}
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  &ldquo;{noticeToDelete.title}&rdquo;
                </span>
                ? This action cannot be undone.
              </p>
              <div className="flex items-center justify-end gap-2.5">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={Boolean(deletingId)}
                  onClick={() => setNoticeToDelete(null)}
                >
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  loading={deletingId === noticeToDelete._id}
                  onClick={confirmDelete}
                >
                  Delete Notice
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};

export default Notices;
