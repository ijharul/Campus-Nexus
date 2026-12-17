import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
});

// Attach active JWT token to outgoing requests
api.interceptors.request.use(
  (config) => {
    try {
      const token = localStorage.getItem('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // Ignore storage access failures in restricted environments
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Handle expired/invalid sessions globally without hard page reloads
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || '';
    const errMsg = error.response?.data?.message || '';
    const isLoginAttempt = requestUrl.includes('/auth/login');
    const isWrongCurrentPassword =
      requestUrl.includes('/auth/change-password') &&
      /current password/i.test(errMsg);

    if (status === 401 && !isLoginAttempt && !isWrongCurrentPassword) {
      try {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
      } catch {
        // Ignore storage errors
      }
      window.dispatchEvent(new CustomEvent('auth:unauthorized'));
    }

    return Promise.reject(error);
  }
);

export default api;
