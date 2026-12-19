import { useState, useEffect, useContext, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Check,
  Inbox,
  MessageSquare,
  UserCheck,
  HeartHandshake,
  MailOpen,
  Clock,
  Trash2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { SocketContext } from '../contexts/SocketContext';
import { AuthContext } from '../contexts/AuthContext';
import api from '../services/api';
import toast from 'react-hot-toast';
import { safeInternalPath, formatDateTime } from '../utils/sanitizeUrl';

const TYPE_META = {
  mentorship: {
    icon: UserCheck,
    label: 'Mentorship',
    color: 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60',
  },
  referral: {
    icon: Inbox,
    label: 'Referral',
    color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60',
  },
  message: {
    icon: MessageSquare,
    label: 'Message',
    color: 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/60',
  },
  request_accepted: {
    icon: Check,
    label: 'Accepted',
    color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60',
  },
  request_rejected: {
    icon: MailOpen,
    label: 'Update',
    color: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60',
  },
  donation: {
    icon: HeartHandshake,
    label: 'Donation',
    color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60',
  },
};

const deduplicateById = (list) => {
  const seen = new Set();
  const result = [];
  for (const item of list) {
    if (!item) continue;
    if (item._id) {
      const key = String(item._id);
      if (seen.has(key)) continue;
      seen.add(key);
    }
    result.push(item);
  }
  return result;
};

const NotificationCenter = () => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  const { socket } = useContext(SocketContext);
  const { user } = useContext(AuthContext);
  const dropdownRef = useRef(null);
  const abortRef = useRef(null);
  const navigate = useNavigate();

  const userId = user?._id || null;
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const fetchNotifications = useCallback(async () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }

    if (!userId) {
      setNotifications([]);
      setError(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);

    try {
      const { data } = await api.get('/notifications', {
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      const list = Array.isArray(data) ? data : [];
      setNotifications(deduplicateById(list));
    } catch (err) {
      if (
        err?.code === 'ERR_CANCELED' ||
        err?.name === 'CanceledError' ||
        controller.signal.aborted
      ) {
        return;
      }
      setError(err.response?.data?.message || 'Unable to load notifications.');
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }, [userId]);

  useEffect(() => {
    fetchNotifications();
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [fetchNotifications]);

  // Subscribe to real-time notification events with exact handler reference cleanup
  useEffect(() => {
    if (!socket || !userId) return;

    const eventName = `notification_${userId}`;
    const handleNotification = (newNotification) => {
      if (!newNotification) return;
      setNotifications((prev) => {
        if (
          newNotification._id &&
          prev.some((item) => String(item._id) === String(newNotification._id))
        ) {
          return prev;
        }
        return [newNotification, ...prev];
      });
    };

    socket.on(eventName, handleNotification);
    return () => {
      socket.off(eventName, handleNotification);
    };
  }, [socket, userId]);

  // Dismiss on outside click or Escape key
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const markOneRead = async (id) => {
    const target = notifications.find((item) => item._id === id);
    if (!target || target.isRead) return;

    setNotifications((prev) =>
      prev.map((item) => (item._id === id ? { ...item, isRead: true } : item))
    );

    try {
      await api.put(`/notifications/${id}/read`);
    } catch (err) {
      setNotifications((prev) =>
        prev.map((item) => (item._id === id ? { ...item, isRead: false } : item))
      );
      toast.error(err.response?.data?.message || 'Could not mark notification as read.');
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.put('/notifications/read');
      setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
      toast.success('All notifications marked as read');
    } catch {
      toast.error('Could not update notifications');
    }
  };

  const clearAllNotifications = async () => {
    if (!window.confirm('Clear all notifications permanently?')) return;
    try {
      await api.delete('/notifications');
      setNotifications([]);
      toast.success('Notifications cleared');
    } catch {
      toast.error('Could not clear notifications');
    }
  };

  const handleNotificationClick = (item) => {
    if (!item.isRead && item._id) {
      markOneRead(item._id);
    }
    setIsOpen(false);

    const safePath = safeInternalPath(item.link);
    if (safePath) {
      navigate(safePath);
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
        aria-expanded={isOpen}
        aria-haspopup="true"
        className="relative p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        <Bell className="w-5 h-5" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-[10px] font-bold text-white flex items-center justify-center ring-2 ring-white dark:ring-slate-900">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="region"
          aria-label="Notifications panel"
          className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg z-50 overflow-hidden animate-in fade-in"
        >
          {/* Header */}
          <div className="px-4 py-3 bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Notifications
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {unreadCount} unread
              </p>
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors"
                >
                  Mark all read
                </button>
              )}
              {notifications.length > 0 && (
                <button
                  type="button"
                  onClick={clearAllNotifications}
                  aria-label="Clear all notifications"
                  title="Clear all notifications"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-colors"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* List */}
          <div className="max-h-96 overflow-y-auto custom-scrollbar divide-y divide-slate-100 dark:divide-slate-800">
            {error && notifications.length === 0 ? (
              <div className="py-10 px-6 text-center" role="alert">
                <div className="w-11 h-11 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto mb-3">
                  <AlertCircle className="w-5 h-5" aria-hidden="true" />
                </div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Unable to load notifications
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {error}
                </p>
                <button
                  type="button"
                  onClick={fetchNotifications}
                  disabled={loading}
                  className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-950/80 transition-colors disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  Retry
                </button>
              </div>
            ) : loading && notifications.length === 0 ? (
              <div className="py-10 px-6 text-center">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Loading notifications...
                </p>
              </div>
            ) : notifications.length === 0 ? (
              <div className="py-12 px-6 text-center">
                <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 flex items-center justify-center mx-auto mb-3">
                  <Bell className="w-5 h-5" aria-hidden="true" />
                </div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  All caught up
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  You have no notifications right now.
                </p>
              </div>
            ) : (
              <>
                {error && (
                  <div
                    role="alert"
                    className="px-4 py-2.5 bg-rose-50 dark:bg-rose-950/40 flex items-center justify-between gap-2 text-xs text-rose-700 dark:text-rose-300"
                  >
                    <span className="truncate">{error}</span>
                    <button
                      type="button"
                      onClick={fetchNotifications}
                      disabled={loading}
                      className="inline-flex items-center gap-1 font-semibold hover:underline shrink-0"
                    >
                      <RefreshCw
                        className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      Retry
                    </button>
                  </div>
                )}
                {notifications.map((item) => {
                  const meta = TYPE_META[item.type] || {
                    icon: Bell,
                    label: 'Update',
                    color: 'text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800',
                  };
                  const Icon = meta.icon;

                  return (
                    <button
                      key={item._id}
                      type="button"
                      onClick={() => handleNotificationClick(item)}
                      className={`w-full text-left px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex gap-3 ${
                        !item.isRead ? 'bg-indigo-50/40 dark:bg-indigo-950/25' : ''
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-lg shrink-0 flex items-center justify-center ${meta.color}`}
                      >
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            {meta.label}
                          </span>
                          {!item.isRead && (
                            <span
                              className="w-2 h-2 rounded-full bg-indigo-600 dark:bg-indigo-400 shrink-0"
                              aria-label="Unread"
                            />
                          )}
                        </div>
                        <p
                          className={`text-xs mt-0.5 leading-relaxed ${
                            !item.isRead
                              ? 'text-slate-900 dark:text-slate-100 font-medium'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {item.message}
                        </p>
                        <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          <span>{formatDateTime(item.createdAt)}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationCenter;
