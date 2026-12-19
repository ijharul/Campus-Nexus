import { createContext, useState, useEffect, useCallback, useRef } from 'react';
import api from '../services/api';
import toast from 'react-hot-toast';
import { extractApiError } from '../utils/apiError';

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

const isJwtExpired = (token) => {
  if (typeof token !== 'string' || !token.trim()) return true;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const binary = atob(padded);
    let json = binary;
    if (typeof TextDecoder !== 'undefined') {
      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
      json = new TextDecoder().decode(bytes);
    }
    const payload = JSON.parse(json);
    if (typeof payload?.exp !== 'number') return false;
    return payload.exp * 1000 <= Date.now();
  } catch {
    return false;
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUserState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tokenVersion, setTokenVersion] = useState(0);

  const sessionGenRef = useRef(0);
  const userRef = useRef(null);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const setUser = useCallback((next) => {
    const resolved = typeof next === 'function' ? next(userRef.current) : next;
    userRef.current = resolved;
    persistUser(resolved);
    setUserState(resolved);
  }, []);

  const updateUser = useCallback((patch) => {
    if (!patch || typeof patch !== 'object') return;
    const prev = userRef.current;
    if (!prev && !patch._id) return;
    const updated = { ...(prev || {}), ...patch };
    userRef.current = updated;
    persistUser(updated);
    setUserState(updated);
  }, []);

  const updateSession = useCallback((newToken, nextUser) => {
    if (typeof newToken === 'string' && newToken.trim()) {
      const trimmedToken = newToken.trim();
      try {
        localStorage.setItem('token', trimmedToken);
      } catch {
        // Ignore storage write errors
      }
      sessionGenRef.current += 1;
      setTokenVersion((prev) => prev + 1);
    }

    if (nextUser && typeof nextUser === 'object') {
      const { token: _discardedToken, ...sanitizedUser } = nextUser;
      const prev = userRef.current;
      if (!prev && !sanitizedUser._id) return;
      const merged = prev ? { ...prev, ...sanitizedUser } : sanitizedUser;
      userRef.current = merged;
      persistUser(merged);
      setUserState(merged);
    }
  }, []);

  const setSessionToken = useCallback(
    (newToken) => {
      updateSession(newToken);
    },
    [updateSession]
  );

  // Listen for global HTTP 401 unauthorized, 403 suspended, and cross-tab storage events
  useEffect(() => {
    const handleUnauthorized = () => {
      const wasSignedIn = Boolean(userRef.current);
      sessionGenRef.current += 1;
      clearSessionStorage();
      userRef.current = null;
      setUserState(null);
      setLoading(false);
      if (wasSignedIn) {
        toast.error('Your session has expired. Please sign in again.', {
          id: 'auth-session-expired',
        });
      }
    };

    const handleSuspended = (event) => {
      sessionGenRef.current += 1;
      clearSessionStorage();
      userRef.current = null;
      setUserState(null);
      setLoading(false);
      toast.error(
        event?.detail?.message ||
          'Your account has been suspended. Please contact your administrator.',
        { id: 'auth-suspended' }
      );
    };

    const handleStorage = (event) => {
      if (event.storageArea && event.storageArea !== localStorage) return;
      if (event.key !== null && event.key !== 'token' && event.key !== 'user') return;

      sessionGenRef.current += 1;

      if (event.key === null) {
        userRef.current = null;
        setUserState(null);
        setLoading(false);
        setTokenVersion((prev) => prev + 1);
        return;
      }

      if (event.key === 'token') {
        if (!event.newValue) {
          userRef.current = null;
          setUserState(null);
          setLoading(false);
        } else {
          try {
            const rawUser = localStorage.getItem('user');
            if (rawUser) {
              const parsed = JSON.parse(rawUser);
              if (parsed && parsed._id) {
                userRef.current = parsed;
                setUserState(parsed);
              }
            }
          } catch {
            // Ignore malformed cached user
          }
        }
        setTokenVersion((prev) => prev + 1);
        return;
      }

      if (event.key === 'user') {
        if (!event.newValue) {
          let hasToken = false;
          try {
            hasToken = Boolean(localStorage.getItem('token'));
          } catch {
            hasToken = false;
          }
          if (!hasToken) {
            userRef.current = null;
            setUserState(null);
          }
          return;
        }

        try {
          const parsed = JSON.parse(event.newValue);
          if (parsed && parsed._id) {
            userRef.current = parsed;
            setUserState(parsed);
          }
        } catch {
          // Ignore malformed user payload
        }
      }
    };

    window.addEventListener('auth:unauthorized', handleUnauthorized);
    window.addEventListener('auth:suspended', handleSuspended);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('auth:unauthorized', handleUnauthorized);
      window.removeEventListener('auth:suspended', handleSuspended);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  // Hydrate cached user immediately (if JWT is not expired) and refresh fresh profile from backend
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

    const tokenExpired = isJwtExpired(storedToken);
    let hasCachedUser = false;
    if (storedUser && !tokenExpired) {
      try {
        const parsed = JSON.parse(storedUser);
        if (parsed && parsed._id) {
          userRef.current = parsed;
          setUserState(parsed);
          hasCachedUser = true;
          setLoading(false);
        }
      } catch {
        try {
          localStorage.removeItem('user');
        } catch {
          // Ignore storage removal errors
        }
      }
    }

    const gen = sessionGenRef.current;
    const tokenAtStart = storedToken;

    const hydrateProfile = async () => {
      try {
        const { data } = await api.get('/users/profile', { signal: controller.signal });
        let currentToken = null;
        try {
          currentToken = localStorage.getItem('token');
        } catch {
          currentToken = null;
        }

        if (!isMounted || gen !== sessionGenRef.current || currentToken !== tokenAtStart) {
          return;
        }
        if (!data || typeof data !== 'object' || !data._id) return;

        if (data.isBlocked) {
          clearSessionStorage();
          userRef.current = null;
          setUserState(null);
          return;
        }

        userRef.current = data;
        persistUser(data);
        setUserState(data);
      } catch (err) {
        if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') return;
        let currentToken = null;
        try {
          currentToken = localStorage.getItem('token');
        } catch {
          currentToken = null;
        }
        if (!isMounted || gen !== sessionGenRef.current || currentToken !== tokenAtStart) {
          return;
        }
        // 401 is handled by the api interceptor via 'auth:unauthorized'.
        // If there was no cached user and hydration failed, ensure clean unauthenticated state.
        if (!hasCachedUser) {
          userRef.current = null;
          setUserState(null);
        }
      } finally {
        if (isMounted && gen === sessionGenRef.current) {
          setLoading(false);
        }
      }
    };

    hydrateProfile();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, []);

  const login = useCallback(async (email, password) => {
    try {
      const { data } = await api.post('/auth/login', { email, password });
      if (
        !data ||
        typeof data !== 'object' ||
        typeof data.token !== 'string' ||
        !data.token.trim()
      ) {
        const message = 'Unexpected response from server. Please check the API configuration.';
        toast.error(message, { id: 'auth-login-error' });
        return { success: false, message };
      }

      const { token, ...userData } = data;
      const trimmedToken = token.trim();
      sessionGenRef.current += 1;
      try {
        localStorage.setItem('token', trimmedToken);
      } catch {
        // Ignore storage write errors
      }
      userRef.current = userData;
      persistUser(userData);
      setUserState(userData);
      setLoading(false);
      setTokenVersion((prev) => prev + 1);
      toast.success(`Welcome back, ${userData.name || 'member'}.`);
      return { success: true, user: userData };
    } catch (error) {
      const parsed = extractApiError(
        error,
        'Sign in failed. Please check your email and password.'
      );
      toast.error(parsed.message, { id: 'auth-login-error' });
      return {
        success: false,
        ...parsed,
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
      if (
        !data ||
        typeof data !== 'object' ||
        (!data._id && typeof data.token !== 'string')
      ) {
        const message = 'Unexpected response from server. Please check the API configuration.';
        toast.error(message, { id: 'auth-signup-error' });
        return { success: false, message };
      }

      const { token, ...userData } = data;

      if (typeof token === 'string' && token.trim()) {
        sessionGenRef.current += 1;
        try {
          localStorage.setItem('token', token.trim());
        } catch {
          // Ignore storage write errors
        }
        userRef.current = userData;
        persistUser(userData);
        setUserState(userData);
        setLoading(false);
        setTokenVersion((prev) => prev + 1);
      }

      toast.success('Account created successfully.');
      return { success: true, user: userData };
    } catch (error) {
      const parsed = extractApiError(
        error,
        'Registration failed. Please check your details and try again.'
      );
      toast.error(parsed.message, { id: 'auth-signup-error' });
      return { success: false, ...parsed };
    }
  }, []);

  const logout = useCallback(() => {
    sessionGenRef.current += 1;
    clearSessionStorage();
    userRef.current = null;
    setUserState(null);
    setLoading(false);
    toast.success('Signed out successfully.');
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        tokenVersion,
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
