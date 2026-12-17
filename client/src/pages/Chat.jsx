import { useState, useEffect, useContext, useRef, useCallback, useMemo } from 'react';
import { AuthContext } from '../contexts/AuthContext';
import { SocketContext } from '../contexts/SocketContext';
import api from '../services/api';
import toast from 'react-hot-toast';
import { useLocation } from 'react-router-dom';
import {
  Send,
  Users,
  User,
  MessageSquare,
  Search,
  Paperclip,
  MoreVertical,
  ShieldCheck,
  Globe,
  ShieldAlert,
  ChevronLeft,
  GraduationCap,
  Edit2,
  Trash2,
  Loader2,
  X,
  FileText,
  ExternalLink,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import ReportModal from '../components/ReportModal';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { safeHref, getInitials } from '../utils/sanitizeUrl';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const isUserOnline = (onlineUsers, id) => {
  if (!id || !onlineUsers) return false;
  const val = onlineUsers[id];
  return val === true || val === 'online';
};

const getEntityId = (ref) => {
  if (!ref) return null;
  if (typeof ref === 'object') return ref._id ? String(ref._id) : null;
  return String(ref);
};

export default function Chat() {
  const { user } = useContext(AuthContext);
  const { socket, onlineUsers } = useContext(SocketContext);

  const userId = user?._id ? String(user._id) : null;

  const [rooms, setRooms] = useState([]);
  const [activeRoom, setActiveRoom] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [error, setError] = useState(null);
  const [chatType, setChatType] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingMsgId, setEditingMsgId] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [requestBusyId, setRequestBusyId] = useState(null);
  const [isReporting, setIsReporting] = useState(false);
  const [isMobileListOpen, setIsMobileListOpen] = useState(true);
  const [showMenu, setShowMenu] = useState(false);

  const location = useLocation();
  const selectId = useMemo(
    () => new URLSearchParams(location.search).get('select'),
    [location.search]
  );

  const messagesEndRef = useRef(null);
  const prevGroupIdRef = useRef(null);
  const historyAbortRef = useRef(null);
  const menuRef = useRef(null);
  const fileInputRef = useRef(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  // Close header action menu on outside click or Escape
  useEffect(() => {
    if (!showMenu) return;
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setShowMenu(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setShowMenu(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [showMenu]);

  const handleRoomSelect = useCallback(
    async (room) => {
      if (!room) return;

      // Cancel any previous message history request
      if (historyAbortRef.current) {
        historyAbortRef.current.abort();
      }
      const controller = new AbortController();
      historyAbortRef.current = controller;

      // Leave previous group room before joining a new room
      const previousGroupId = prevGroupIdRef.current;
      if (socket && previousGroupId && previousGroupId !== room.groupId) {
        socket.emit('leaveRoom', previousGroupId);
      }
      prevGroupIdRef.current = room.groupId || null;

      // Reset compose / edit state on room change
      setEditingMsgId(null);
      setNewMessage('');
      setShowMenu(false);
      setActiveRoom(room);
      setIsMobileListOpen(false);
      setHistoryLoading(true);

      try {
        const params = room.groupId
          ? { groupId: room.groupId }
          : { receiverId: room.user?._id };
        const { data } = await api.get('/chat/messages', {
          params,
          signal: controller.signal,
        });
        setMessages(Array.isArray(data) ? data : []);
        if (socket && room.groupId) {
          socket.emit('joinRoom', room.groupId);
        }
      } catch (err) {
        if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') return;
        toast.error(err.response?.data?.message || 'Unable to load conversation history.');
        setMessages([]);
      } finally {
        if (historyAbortRef.current === controller) {
          setHistoryLoading(false);
        }
      }
    },
    [socket]
  );

  // Leave active group room & abort history fetch on unmount
  useEffect(() => {
    return () => {
      if (historyAbortRef.current) {
        historyAbortRef.current.abort();
      }
      if (socket && prevGroupIdRef.current) {
        socket.emit('leaveRoom', prevGroupIdRef.current);
      }
    };
  }, [socket]);

  const fetchInitialData = useCallback(
    async (signal) => {
      if (!user || !userId) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const role = user.role?.toLowerCase();
        const mentorshipPath =
          role === 'alumni' || role === 'collegeadmin'
            ? '/mentorship/mentor-requests'
            : '/mentorship/my-requests';

        const [reqsRes, mentorRes] = await Promise.all([
          api.get('/chat/requests', { signal }),
          api.get(mentorshipPath, { signal }).catch((err) => {
            if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') throw err;
            return { data: [] };
          }),
        ]);

        const rawReqs = Array.isArray(reqsRes.data) ? reqsRes.data : [];
        const rawMentorships = Array.isArray(mentorRes.data) ? mentorRes.data : [];

        const acceptedRequests = rawReqs.filter((r) => r && r.status === 'accepted');
        setRequests(
          rawReqs.filter(
            (r) => r && r.status === 'pending' && getEntityId(r.receiver) === userId
          )
        );

        const cId = getEntityId(user.collegeId);
        const roomsList = [
          {
            id: 'global_hub',
            name: 'Global Community',
            description: 'All campuses & support',
            groupId: 'global_community',
            type: 'group',
            icon: Globe,
          },
        ];

        if (cId) {
          roomsList.push({
            id: 'general',
            name: 'Campus General',
            description: 'Open campus discussion',
            groupId: `${cId}_general`,
            type: 'group',
            icon: Users,
          });
          if (role === 'alumni' || role === 'collegeadmin') {
            roomsList.push({
              id: 'alumni_network',
              name: 'Alumni Circle',
              description: 'Graduates & mentors',
              groupId: `${cId}_alumni`,
              type: 'group',
              icon: ShieldCheck,
            });
          }
          if (role === 'student' || role === 'collegeadmin') {
            roomsList.push({
              id: 'student_network',
              name: 'Student Lounge',
              description: 'Peer discussion',
              groupId: `${cId}_students`,
              type: 'group',
              icon: GraduationCap,
            });
          }
        }

        const privateRoomsMap = new Map();
        acceptedRequests.forEach((r) => {
          const senderId = getEntityId(r.sender);
          const other = senderId === userId ? r.receiver : r.sender;
          const otherId = getEntityId(other);
          if (other && otherId) {
            privateRoomsMap.set(otherId, {
              id: otherId,
              name: other.name || 'Member',
              user: { ...other, requestId: r._id },
              type: 'private',
              icon: User,
            });
          }
        });

        rawMentorships
          .filter((m) => m && m.status === 'accepted')
          .forEach((m) => {
            const other = role === 'student' ? m.mentor : m.student;
            const otherId = getEntityId(other);
            if (other && otherId) {
              privateRoomsMap.set(otherId, {
                id: otherId,
                name: other.name || 'Connected Member',
                user: { ...other, requestId: m._id },
                type: 'private',
                icon: User,
              });
            }
          });

        const allRooms = [...roomsList, ...Array.from(privateRoomsMap.values())];
        setRooms(allRooms);

        if (selectId) {
          const targetRoom = allRooms.find((r) => String(r.id) === String(selectId));
          if (targetRoom) {
            handleRoomSelect(targetRoom);
          } else {
            try {
              const { data: targetUser } = await api.get(
                `/users/${encodeURIComponent(selectId)}/profile`,
                { signal }
              );
              if (targetUser && targetUser._id) {
                const newRoom = {
                  id: String(targetUser._id),
                  name: targetUser.name || 'Member',
                  user: targetUser,
                  type: 'private',
                  icon: User,
                };
                setRooms([newRoom, ...allRooms]);
                handleRoomSelect(newRoom);
              } else if (allRooms.length > 0) {
                handleRoomSelect(allRooms[0]);
              }
            } catch (err) {
              if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') throw err;
              if (allRooms.length > 0) handleRoomSelect(allRooms[0]);
            }
          }
        } else if (allRooms.length > 0 && window.innerWidth >= 768) {
          handleRoomSelect(allRooms[0]);
        }
      } catch (err) {
        if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') return;
        setError(err.response?.data?.message || 'Unable to load your conversations.');
        toast.error('Unable to load conversations.');
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [user, userId, selectId, handleRoomSelect]
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchInitialData(controller.signal);
    return () => controller.abort();
  }, [fetchInitialData]);

  // Scoped socket listeners using exact named handler references
  useEffect(() => {
    if (!socket || !userId) return;

    const handleReceiveMessage = (message) => {
      if (!message || !activeRoom) return;

      if (activeRoom.groupId) {
        if (message.groupId !== activeRoom.groupId) return;
      } else {
        // Strict private DM check: reject group messages and unrelated DM threads
        if (message.groupId) return;
        const peerId = getEntityId(activeRoom.user);
        const senderId = getEntityId(message.sender);
        const receiverId = getEntityId(message.receiver);
        if (!peerId || !senderId || !receiverId) return;

        const belongsToThread =
          (senderId === peerId && receiverId === userId) ||
          (senderId === userId && receiverId === peerId);
        if (!belongsToThread) return;
      }

      setMessages((prev) => {
        if (message._id && prev.some((m) => m._id === message._id)) {
          return prev;
        }
        return [...prev, message];
      });
    };

    const handleMessageEdited = (updatedMsg) => {
      if (!updatedMsg?._id) return;
      setMessages((prev) =>
        prev.map((m) => (m._id === updatedMsg._id ? { ...m, ...updatedMsg } : m))
      );
    };

    const handleMessageDeleted = (data) => {
      if (!data?.id) return;
      setMessages((prev) =>
        prev.map((m) =>
          m._id === data.id
            ? {
                ...m,
                isDeleted: true,
                content: 'This message was deleted.',
                mediaUrl: null,
                mediaType: 'none',
              }
            : m
        )
      );
    };

    const handleSocketError = (payload) => {
      if (payload?.message) {
        toast.error(payload.message);
      }
    };

    socket.on('receiveMessage', handleReceiveMessage);
    socket.on('messageEdited', handleMessageEdited);
    socket.on('messageDeleted', handleMessageDeleted);
    socket.on('socketError', handleSocketError);

    return () => {
      socket.off('receiveMessage', handleReceiveMessage);
      socket.off('messageEdited', handleMessageEdited);
      socket.off('messageDeleted', handleMessageDeleted);
      socket.off('socketError', handleSocketError);
    };
  }, [socket, activeRoom, userId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const sendMessage = async (e) => {
    e.preventDefault();
    const trimmed = newMessage.trim();
    if (!trimmed || uploading || !activeRoom) return;

    if (editingMsgId) {
      try {
        const { data } = await api.put(`/chat/message/${encodeURIComponent(editingMsgId)}`, {
          content: trimmed,
        });
        if (data?._id) {
          setMessages((prev) =>
            prev.map((m) => (m._id === data._id ? { ...m, ...data } : m))
          );
        }
        setEditingMsgId(null);
        setNewMessage('');
      } catch (err) {
        toast.error(err.response?.data?.message || 'Unable to edit message.');
      }
      return;
    }

    if (!socket) {
      toast.error('Real-time connection is unavailable. Please retry in a moment.');
      return;
    }

    const payload = {
      content: trimmed,
      groupId: activeRoom.groupId || null,
      receiverId: activeRoom.groupId ? null : activeRoom.user?._id || null,
    };

    socket.emit('sendMessage', payload);
    setNewMessage('');
  };

  const deleteMsg = async (id) => {
    if (!id) return;
    try {
      await api.delete(`/chat/message/${encodeURIComponent(id)}`);
      setMessages((prev) =>
        prev.map((m) =>
          m._id === id
            ? {
                ...m,
                isDeleted: true,
                content: 'This message was deleted.',
                mediaUrl: null,
                mediaType: 'none',
              }
            : m
        )
      );
      if (editingMsgId === id) {
        setEditingMsgId(null);
        setNewMessage('');
      }
      toast.success('Message deleted.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to delete message.');
    }
  };

  const handleMediaUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !activeRoom) return;

    const isAllowedType =
      file.type.startsWith('image/') ||
      file.type === 'application/pdf' ||
      file.name.toLowerCase().endsWith('.pdf');

    if (!isAllowedType) {
      toast.error('Only images and PDF documents are supported.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      toast.error('File must be 5 MB or smaller.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const formData = new FormData();
    formData.append('file', file);
    if (activeRoom.groupId) {
      formData.append('groupId', activeRoom.groupId);
    } else if (activeRoom.user?._id) {
      formData.append('receiverId', activeRoom.user._id);
    }

    setUploading(true);
    try {
      const { data } = await api.post('/chat/media', formData);
      if (data) {
        setMessages((prev) => {
          if (data._id && prev.some((m) => m._id === data._id)) return prev;
          return [...prev, data];
        });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'File upload failed.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRequest = async (id, status) => {
    setRequestBusyId(id);
    try {
      await api.put(`/chat/request/${encodeURIComponent(id)}`, { status });
      toast.success(status === 'accepted' ? 'Chat request accepted.' : 'Chat request declined.');
      await fetchInitialData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to update request.');
    } finally {
      setRequestBusyId(null);
    }
  };

  const handleLeaveGroupRoom = () => {
    if (socket && activeRoom?.groupId) {
      socket.emit('leaveRoom', activeRoom.groupId);
    }
    prevGroupIdRef.current = null;
    setActiveRoom(null);
    setMessages([]);
    setEditingMsgId(null);
    setNewMessage('');
    setShowMenu(false);
    setIsMobileListOpen(true);
  };

  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rooms.filter((room) => {
      if (chatType === 'groups' && room.type !== 'group') return false;
      if (chatType === 'private' && room.type !== 'private') return false;
      if (!q) return true;
      const haystacks = [
        room.name,
        room.description,
        room.user?.company,
        room.user?.role,
      ];
      return haystacks.some((val) => typeof val === 'string' && val.toLowerCase().includes(q));
    });
  }, [rooms, chatType, searchQuery]);

  if (loading) {
    return (
      <div className="h-[60vh] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 text-indigo-600 dark:text-indigo-400 animate-spin" aria-hidden="true" />
        <p className="text-sm text-slate-500 dark:text-slate-400">Loading messages...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-lg mx-auto my-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center shadow-sm">
        <div className="w-12 h-12 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto mb-4">
          <AlertCircle className="w-6 h-6" aria-hidden="true" />
        </div>
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Unable to load Messages
        </h2>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{error}</p>
        <div className="mt-5">
          <Button onClick={() => fetchInitialData()}>
            <RefreshCw className="w-4 h-4" aria-hidden="true" /> Retry
          </Button>
        </div>
      </div>
    );
  }

  const activePeerOnline =
    activeRoom?.type === 'private' && isUserOnline(onlineUsers, activeRoom.user?._id);

  return (
    <div className="relative flex h-[calc(100vh-140px)] md:h-[calc(100vh-120px)] bg-white dark:bg-slate-900 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm">
      {/* ── Sidebar (Conversation List) ── */}
      <aside
        aria-label="Conversations"
        className={`absolute inset-0 z-20 w-full bg-white dark:bg-slate-900 md:relative md:w-80 lg:w-[340px] flex flex-col border-r border-slate-200 dark:border-slate-800 transition-transform duration-200 ${
          isMobileListOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Sidebar Header */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <h1 className="text-lg font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              Messages
            </h1>
            <Badge tone="slate">{rooms.length}</Badge>
          </div>

          <div className="relative">
            <label htmlFor="chat-room-search" className="sr-only">
              Search conversations
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="chat-room-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search conversations..."
              className="input-field pl-9 pr-8 py-2 text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="tab-switcher w-full grid grid-cols-3" role="tablist" aria-label="Filter conversations">
            {[
              { id: 'all', label: 'All' },
              { id: 'groups', label: 'Channels' },
              { id: 'private', label: 'Direct' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={chatType === tab.id}
                onClick={() => setChatType(tab.id)}
                className={`tab-btn text-center ${
                  chatType === tab.id ? 'tab-btn-active' : 'tab-btn-inactive'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Pending Requests + Rooms */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1.5 custom-scrollbar">
          {requests.length > 0 && (
            <div className="space-y-2 mb-3">
              <p className="section-label px-2">Pending Requests ({requests.length})</p>
              {requests.map((r) => (
                <div
                  key={r._id}
                  className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 space-y-2.5"
                >
                  <p className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                    Chat request from {r.sender?.name || 'Member'}
                  </p>
                  {r.message && (
                    <p className="text-xs text-amber-800/80 dark:text-amber-300/80 line-clamp-2">
                      {r.message}
                    </p>
                  )}
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="primary"
                      loading={requestBusyId === r._id}
                      onClick={() => handleRequest(r._id, 'accepted')}
                      className="flex-1"
                    >
                      Accept
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={requestBusyId === r._id}
                      onClick={() => handleRequest(r._id, 'rejected')}
                      className="flex-1"
                    >
                      Decline
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {filteredRooms.length === 0 ? (
            <div className="py-10 px-4 text-center">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                No conversations match your filter
              </p>
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="mt-2 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Reset search
                </button>
              )}
            </div>
          ) : (
            filteredRooms.map((room) => {
              const isActive = activeRoom?.id === room.id;
              const online =
                room.type === 'private' && isUserOnline(onlineUsers, room.user?._id);
              const RoomIcon = room.icon;

              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => handleRoomSelect(room)}
                  className={`w-full flex items-center gap-3 p-2.5 rounded-lg text-left transition-colors border ${
                    isActive
                      ? 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200 dark:border-indigo-800/70'
                      : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="relative shrink-0">
                    {room.type === 'private' && safeHref(room.user?.profilePicture) ? (
                      <img
                        src={safeHref(room.user.profilePicture)}
                        alt={room.name}
                        className="w-10 h-10 rounded-lg object-cover border border-slate-200 dark:border-slate-700"
                      />
                    ) : room.type === 'private' ? (
                      <div className="w-10 h-10 rounded-lg bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-semibold text-sm flex items-center justify-center border border-indigo-200/70 dark:border-indigo-800/60">
                        {getInitials(room.name)}
                      </div>
                    ) : (
                      <div
                        className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                          isActive
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <RoomIcon className="w-4 h-4" aria-hidden="true" />
                      </div>
                    )}
                    {online && (
                      <span
                        title="Online"
                        className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 border-2 border-white dark:border-slate-900 rounded-full"
                      />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p
                      className={`text-sm font-semibold truncate ${
                        isActive
                          ? 'text-indigo-700 dark:text-indigo-300'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {room.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {room.type === 'group'
                        ? room.description
                        : online
                        ? 'Online'
                        : room.user?.role
                        ? `${room.user.role.charAt(0).toUpperCase()}${room.user.role.slice(1)}`
                        : 'Offline'}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* ── Main Chat Panel ── */}
      <section className="flex-1 flex flex-col min-w-0 bg-slate-50/50 dark:bg-slate-950/40">
        {!activeRoom ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="w-14 h-14 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center mb-4">
              <MessageSquare className="w-7 h-7" aria-hidden="true" />
            </div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Select a conversation
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-xs">
              Choose a campus channel or direct message from the sidebar to start chatting.
            </p>
          </div>
        ) : (
          <>
            {/* Top Bar */}
            <header className="h-16 px-4 sm:px-6 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setIsMobileListOpen(true)}
                  aria-label="Back to conversation list"
                  className="md:hidden p-1.5 -ml-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                </button>

                {activeRoom.type === 'private' ? (
                  <div className="w-9 h-9 rounded-lg bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-semibold text-sm flex items-center justify-center shrink-0">
                    {getInitials(activeRoom.name)}
                  </div>
                ) : (
                  <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                    <activeRoom.icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                )}

                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">
                    {activeRoom.name}
                  </h2>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        activeRoom.type === 'group' || activePeerOnline
                          ? 'bg-emerald-500'
                          : 'bg-slate-300 dark:bg-slate-600'
                      }`}
                    />
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {activeRoom.type === 'group'
                        ? activeRoom.description || 'Channel active'
                        : activePeerOnline
                        ? 'Online'
                        : 'Offline'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {activeRoom.type === 'private' && (
                  <button
                    type="button"
                    onClick={() => setIsReporting(true)}
                    aria-label="Report member"
                    title="Report member"
                    className="p-2 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
                  >
                    <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}

                <div className="relative" ref={menuRef}>
                  <button
                    type="button"
                    onClick={() => setShowMenu((prev) => !prev)}
                    aria-label="Conversation options"
                    aria-expanded={showMenu}
                    aria-haspopup="menu"
                    className="p-2 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <MoreVertical className="w-4 h-4" aria-hidden="true" />
                  </button>

                  {showMenu && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-1.5 w-48 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg py-1 z-30"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMessages([]);
                          setShowMenu(false);
                          toast.success('Cleared view locally.');
                        }}
                        className="w-full text-left px-3.5 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                      >
                        Clear view
                      </button>
                      {activeRoom.type === 'private' && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setIsReporting(true);
                            setShowMenu(false);
                          }}
                          className="w-full text-left px-3.5 py-2 text-sm text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                        >
                          Report member
                        </button>
                      )}
                      {activeRoom.type === 'group' && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={handleLeaveGroupRoom}
                          className="w-full text-left px-3.5 py-2 text-sm text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors"
                        >
                          Leave channel
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </header>

            {/* Messages Feed */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-4 custom-scrollbar">
              {historyLoading ? (
                <div className="h-full flex flex-col items-center justify-center gap-2 text-slate-500 dark:text-slate-400">
                  <Loader2 className="w-5 h-5 animate-spin text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                  <p className="text-xs">Loading messages...</p>
                </div>
              ) : messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                    No messages yet
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-500">
                    Start the conversation below.
                  </p>
                </div>
              ) : (
                messages.map((m, idx) => {
                  const senderId = getEntityId(m.sender);
                  const isMe = Boolean(userId && senderId === userId);
                  const senderName =
                    typeof m.sender === 'object' && m.sender?.name
                      ? m.sender.name
                      : isMe
                      ? 'You'
                      : 'Member';
                  const mediaSafeUrl = safeHref(m.mediaUrl);
                  const isImage = Boolean(mediaSafeUrl && m.mediaType === 'image');
                  const isDocument = Boolean(
                    mediaSafeUrl &&
                      (m.mediaType === 'document' ||
                        (m.mediaType && m.mediaType !== 'image' && m.mediaType !== 'none'))
                  );
                  const timestamp = m.createdAt
                    ? new Date(m.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '';

                  return (
                    <div
                      key={m._id || `msg-${idx}`}
                      className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[85%] md:max-w-[70%] flex flex-col space-y-1 relative group ${
                          isMe ? 'items-end' : 'items-start'
                        }`}
                      >
                        {activeRoom.type === 'group' && (
                          <span
                            className={`text-xs font-medium px-1 ${
                              isMe
                                ? 'text-indigo-600 dark:text-indigo-400'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {senderName}
                          </span>
                        )}

                        <div
                          className={`relative px-4 py-2.5 text-sm leading-relaxed rounded-2xl ${
                            isMe
                              ? 'bg-indigo-600 text-white rounded-br-sm shadow-sm'
                              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 rounded-bl-sm shadow-sm'
                          }`}
                        >
                          {/* Edit / Delete actions for own active messages */}
                          {isMe && !m.isDeleted && m._id && (
                            <div className="absolute top-1 right-full mr-2 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity flex rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-sm">
                              {!mediaSafeUrl && (
                                <button
                                  type="button"
                                  aria-label="Edit message"
                                  onClick={() => {
                                    setEditingMsgId(m._id);
                                    setNewMessage(m.content || '');
                                  }}
                                  className="w-7 h-7 flex items-center justify-center text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                                >
                                  <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              )}
                              <button
                                type="button"
                                aria-label="Delete message"
                                onClick={() => deleteMsg(m._id)}
                                className="w-7 h-7 flex items-center justify-center text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          )}

                          {/* Image attachment */}
                          {isImage && !m.isDeleted && (
                            <a
                              href={mediaSafeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block mb-2 rounded-lg overflow-hidden border border-black/10 dark:border-white/10"
                            >
                              <img
                                src={mediaSafeUrl}
                                alt={m.content || 'Shared image'}
                                className="max-h-60 w-full object-cover"
                              />
                            </a>
                          )}

                          {/* Document / PDF attachment */}
                          {isDocument && !m.isDeleted && (
                            <a
                              href={mediaSafeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border mb-1.5 transition-colors ${
                                isMe
                                  ? 'bg-indigo-700/60 border-indigo-400/40 text-white hover:bg-indigo-700'
                                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700'
                              }`}
                            >
                              <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span className="text-xs font-medium truncate max-w-[200px]">
                                {m.content || 'Document attachment'}
                              </span>
                              <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-80" aria-hidden="true" />
                            </a>
                          )}

                          {/* Text content (skip redundant filename text if rendered in document pill) */}
                          {(!isDocument || m.isDeleted) && (
                            <p
                              className={`whitespace-pre-wrap break-words ${
                                m.isDeleted ? 'italic opacity-75' : ''
                              }`}
                            >
                              {m.content}
                            </p>
                          )}

                          <div
                            className={`text-[11px] mt-1.5 flex items-center justify-end gap-1.5 ${
                              isMe ? 'text-indigo-200' : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            <span>{timestamp}</span>
                            {m.isEdited && !m.isDeleted && <span>• Edited</span>}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} className="h-1" />
            </div>

            {/* Composer */}
            <div className="p-3 sm:p-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800">
              {editingMsgId && (
                <div className="flex items-center justify-between px-3 py-1.5 mb-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800/60 text-xs text-indigo-700 dark:text-indigo-300">
                  <span>Editing message</span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingMsgId(null);
                      setNewMessage('');
                    }}
                    aria-label="Cancel editing"
                    className="p-0.5 hover:text-indigo-900 dark:hover:text-indigo-100"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              <form onSubmit={sendMessage} className="flex items-center gap-2">
                <label
                  title="Attach image or PDF (max 5 MB)"
                  className={`p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0 ${
                    uploading ? 'opacity-60 pointer-events-none' : ''
                  }`}
                >
                  <span className="sr-only">Attach image or PDF</span>
                  {uploading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                  ) : (
                    <Paperclip className="w-4 h-4" aria-hidden="true" />
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    hidden
                    disabled={uploading}
                    onChange={handleMediaUpload}
                    accept="image/*,application/pdf,.pdf"
                  />
                </label>

                <label htmlFor="chat-message-input" className="sr-only">
                  {editingMsgId ? 'Edit message' : 'Write a message'}
                </label>
                <input
                  id="chat-message-input"
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder={
                    editingMsgId
                      ? 'Update your message and press Enter...'
                      : `Message ${activeRoom.name}...`
                  }
                  className="input-field flex-1"
                />

                <Button
                  type="submit"
                  disabled={!newMessage.trim() || uploading}
                  aria-label={editingMsgId ? 'Save message' : 'Send message'}
                  className="shrink-0"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span className="hidden sm:inline">{editingMsgId ? 'Save' : 'Send'}</span>
                </Button>
              </form>
            </div>
          </>
        )}
      </section>

      {/* Report Member Modal */}
      {isReporting && activeRoom?.type === 'private' && activeRoom.user && (
        <ReportModal
          targetUser={activeRoom.user}
          onClose={() => setIsReporting(false)}
        />
      )}
    </div>
  );
}
