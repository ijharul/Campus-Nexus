import { createContext, useEffect, useState, useContext } from 'react';
import { io } from 'socket.io-client';
import { AuthContext } from './AuthContext';

export const SocketContext = createContext({
  socket: null,
  onlineUsers: {},
});

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const [onlineUsers, setOnlineUsers] = useState({});
  const { user, tokenVersion } = useContext(AuthContext);

  const userId = user?._id || null;

  useEffect(() => {
    if (!userId || tokenVersion < 0) {
      setSocket(null);
      setOnlineUsers({});
      return;
    }

    let token = null;
    try {
      token = localStorage.getItem('token');
    } catch {
      token = null;
    }

    if (!token) {
      setSocket(null);
      setOnlineUsers({});
      return;
    }

    const newSocket = io(SOCKET_URL, {
      auth: { token },
      reconnectionAttempts: 5,
      reconnectionDelay: 2000,
    });

    const handleOnlineUsers = (userIds) => {
      if (Array.isArray(userIds)) {
        const snapshot = {};
        userIds.forEach((id) => {
          if (id) snapshot[String(id)] = true;
        });
        setOnlineUsers(snapshot);
      } else if (userIds && typeof userIds === 'object') {
        setOnlineUsers(userIds);
      }
    };

    const handleOnlineStatus = ({ userId: targetUserId, status }) => {
      if (!targetUserId) return;
      setOnlineUsers((prev) => ({ ...prev, [targetUserId]: Boolean(status) }));
    };

    const handleConnectError = (err) => {
      console.warn('Realtime connection unavailable:', err?.message || 'Connection error');
    };

    newSocket.on('onlineUsers', handleOnlineUsers);
    newSocket.on('onlineStatus', handleOnlineStatus);
    newSocket.on('connect_error', handleConnectError);
    setSocket(newSocket);

    return () => {
      newSocket.off('onlineUsers', handleOnlineUsers);
      newSocket.off('onlineStatus', handleOnlineStatus);
      newSocket.off('connect_error', handleConnectError);
      newSocket.disconnect();
      setSocket(null);
    };
  }, [userId, tokenVersion]);

  return (
    <SocketContext.Provider value={{ socket, onlineUsers }}>
      {children}
    </SocketContext.Provider>
  );
};
