import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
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

// Handle expired/invalid or suspended sessions globally without hard page reloads
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || '';
    const responseData = error.response?.data;
    const isObjectData = Boolean(responseData) && typeof responseData === 'object';
    const errMsg =
      isObjectData && typeof responseData.message === 'string'
        ? responseData.message
        : '';
    const errorCode = isObjectData ? responseData.errorCode : undefined;

    const isPublicAuthRequest = [
      '/auth/login',
      '/auth/signup',
      '/auth/forgotpassword',
      '/auth/resetpassword',
    ].some((p) => requestUrl.includes(p));

    const isWrongCurrentPassword =
      requestUrl.includes('/auth/change-password') &&
      (errorCode === 'INVALID_CURRENT_PASSWORD' || /current password/i.test(errMsg));

    if (status === 401 && !isPublicAuthRequest && !isWrongCurrentPassword) {
      try {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
      } catch {
        // Ignore storage errors
      }
      window.dispatchEvent(new CustomEvent('auth:unauthorized'));
    }

    if (
      status === 403 &&
      !isPublicAuthRequest &&
      (errorCode === 'ACCOUNT_SUSPENDED' || /suspended/i.test(errMsg))
    ) {
      try {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
      } catch {
        // Ignore storage errors
      }
      window.dispatchEvent(
        new CustomEvent('auth:suspended', { detail: { message: errMsg } })
      );
    }

    return Promise.reject(error);
  }
);

export default api;
