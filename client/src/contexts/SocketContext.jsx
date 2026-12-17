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
  const { user } = useContext(AuthContext);

  const userId = user?._id || null;

  useEffect(() => {
    if (!userId) {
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

    const handleOnlineStatus = ({ userId: targetUserId, status }) => {
      if (!targetUserId) return;
      setOnlineUsers((prev) => ({ ...prev, [targetUserId]: Boolean(status) }));
    };

    const handleConnectError = (err) => {
      console.warn('Realtime connection unavailable:', err?.message || 'Connection error');
    };

    newSocket.on('onlineStatus', handleOnlineStatus);
    newSocket.on('connect_error', handleConnectError);
    setSocket(newSocket);

    return () => {
      newSocket.off('onlineStatus', handleOnlineStatus);
      newSocket.off('connect_error', handleConnectError);
      newSocket.disconnect();
      setSocket(null);
    };
  }, [userId]);

  return (
    <SocketContext.Provider value={{ socket, onlineUsers }}>
      {children}
    </SocketContext.Provider>
  );
};
