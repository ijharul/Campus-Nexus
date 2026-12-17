import { createContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import toast from 'react-hot-toast';

export const AuthContext = createContext();

const persistUser = (userData) => {
  try {
    if (userData) {
      localStorage.setItem('user', JSON.stringify(userData));
    } else {
      localStorage.removeItem('user');
    }
  } catch {
    // Ignore storage access failures
  }
};

const clearSessionStorage = () => {
  try {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  } catch {
    // Ignore storage access failures
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUserState] = useState(null);
  const [loading, setLoading] = useState(true);

  const setUser = useCallback((next) => {
    setUserState((prev) => {
      const resolved = typeof next === 'function' ? next(prev) : next;
      persistUser(resolved);
      return resolved;
    });
  }, []);

  const updateUser = useCallback((patch) => {
    if (!patch || typeof patch !== 'object') return;
    setUserState((prev) => {
      if (!prev && !patch._id) return prev;
      const updated = { ...(prev || {}), ...patch };
      persistUser(updated);
      return updated;
    });
  }, []);

  const updateSession = useCallback((newToken, nextUser) => {
    if (typeof newToken === 'string' && newToken.trim()) {
      try {
        localStorage.setItem('token', newToken.trim());
      } catch {
        // Ignore storage write errors
      }
    }

    if (nextUser && typeof nextUser === 'object') {
      const { token: _discardedToken, ...sanitizedUser } = nextUser;
      setUserState((prev) => {
        if (!prev && !sanitizedUser._id) return prev;
        const merged = prev ? { ...prev, ...sanitizedUser } : sanitizedUser;
        persistUser(merged);
        return merged;
      });
    }
  }, []);

  const setSessionToken = useCallback(
    (newToken) => {
      updateSession(newToken);
    },
    [updateSession]
  );

  // Listen for global HTTP 401 unauthorized events from api.js
  useEffect(() => {
    const handleUnauthorized = () => {
      clearSessionStorage();
      setUserState(null);
      setLoading(false);
    };

    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, []);

  // Hydrate cached user immediately and refresh fresh profile from backend
  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    let storedToken = null;
    let storedUser = null;
    try {
      storedToken = localStorage.getItem('token');
      storedUser = localStorage.getItem('user');
    } catch {
      storedToken = null;
    }

    if (!storedToken) {
      clearSessionStorage();
      setLoading(false);
      return () => controller.abort();
    }

    let hasCachedUser = false;
    if (storedUser) {
      try {
        const parsed = JSON.parse(storedUser);
        if (parsed && parsed._id) {
          setUserState(parsed);
          hasCachedUser = true;
          setLoading(false);
        }
      } catch {
        localStorage.removeItem('user');
      }
    }

    const hydrateProfile = async () => {
      try {
        const { data } = await api.get('/users/profile', { signal: controller.signal });
        if (!isMounted || !data) return;

        if (data.isBlocked) {
          clearSessionStorage();
          setUserState(null);
          return;
        }

        updateUser(data);
      } catch (err) {
        if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') return;
        // 401 is handled by the api interceptor via 'auth:unauthorized'.
        // If there was no cached user and hydration failed, ensure clean unauthenticated state.
        if (!hasCachedUser && isMounted) {
          setUserState(null);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    hydrateProfile();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [updateUser]);

  const login = useCallback(async (email, password) => {
    try {
      const { data } = await api.post('/auth/login', { email, password });
      const { token, ...userData } = data;
      try {
        localStorage.setItem('token', token);
      } catch {
        // Ignore storage write errors
      }
      persistUser(userData);
      setUserState(userData);
      toast.success(`Welcome back, ${userData.name || 'member'}.`);
      return { success: true, user: userData };
    } catch (error) {
      const status = error.response?.status;
      const isLocked = status === 423;
      const retryAfterSeconds = error.response?.data?.retryAfterSeconds;
      const lockedUntil = error.response?.data?.lockedUntil;
      const message =
        error.response?.data?.message ||
        (isLocked
          ? 'Your account is temporarily locked due to too many failed sign-in attempts. Please wait a few minutes and try again, or reset your password.'
          : 'Sign in failed');
      toast.error(message);
      return {
        success: false,
        message,
        status,
        isLocked,
        retryAfterSeconds,
        lockedUntil,
      };
    }
  }, []);

  const register = useCallback(async (payloadOrName, ...legacyArgs) => {
    const payload =
      payloadOrName && typeof payloadOrName === 'object'
        ? payloadOrName
        : {
            name: payloadOrName,
            email: legacyArgs[0],
            password: legacyArgs[1],
            role: legacyArgs[2],
            collegeId: legacyArgs[3],
            pendingCollege: legacyArgs[4] || '',
            pendingCollegeAddress: legacyArgs[5] || '',
            pendingCollegeWebsite: legacyArgs[6] || '',
            batch: legacyArgs[7] || '',
          };

    try {
      const { data } = await api.post('/auth/signup', payload);
      const { token, ...userData } = data;

      if (token) {
        try {
          localStorage.setItem('token', token);
        } catch {
          // Ignore storage write errors
        }
        persistUser(userData);
        setUserState(userData);
      }

      toast.success('Account created successfully.');
      return { success: true, user: userData };
    } catch (error) {
      const message = error.response?.data?.message || 'Registration failed';
      toast.error(message);
      return { success: false, message };
    }
  }, []);

  const logout = useCallback(() => {
    clearSessionStorage();
    setUserState(null);
    toast.success('Signed out successfully.');
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        updateUser,
        updateSession,
        setSessionToken,
        login,
        register,
        logout,
        loading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
