import toast from 'react-hot-toast';

const DEFAULT_FALLBACK = 'Something went wrong. Please try again.';

/**
 * Normalize Axios / network / HTTP errors into a consistent, user-friendly structure.
 *
 * @param {unknown} error
 * @param {string} [fallbackMessage]
 * @returns {{
 *   message: string,
 *   status: number | null,
 *   errorCode: string | null,
 *   isNetworkError: boolean,
 *   isTimeout: boolean,
 *   isLocked: boolean,
 *   isRateLimited: boolean,
 *   isSuspended: boolean,
 *   retryAfterSeconds: number | null,
 *   lockedUntil: string | number | null,
 * }}
 */
export const extractApiError = (error, fallbackMessage = DEFAULT_FALLBACK) => {
  const base = {
    message: fallbackMessage,
    status: null,
    errorCode: null,
    isNetworkError: false,
    isTimeout: false,
    isLocked: false,
    isRateLimited: false,
    isSuspended: false,
    retryAfterSeconds: null,
    lockedUntil: null,
  };

  if (!error) {
    return base;
  }

  const isTimeout =
    error?.code === 'ECONNABORTED' || /timeout/i.test(error?.message || '');

  if (isTimeout) {
    return {
      ...base,
      isTimeout: true,
      message:
        'The server is taking too long to respond (it may be waking up). Please wait a moment and try again.',
    };
  }

  if (!error?.response) {
    const isOffline =
      typeof navigator !== 'undefined' && navigator.onLine === false;

    return {
      ...base,
      isNetworkError: true,
      message: isOffline
        ? 'You appear to be offline. Please check your internet connection and try again.'
        : 'Unable to reach the server. Please verify the backend service is running and try again.',
    };
  }

  const { status = null, data } = error.response;
  const isObjectData = Boolean(data) && typeof data === 'object';
  const serverMsg =
    isObjectData && typeof data.message === 'string' ? data.message.trim() : '';
  const errorCode = isObjectData ? data.errorCode || null : null;
  const retryAfterSeconds = isObjectData ? data.retryAfterSeconds ?? null : null;
  const lockedUntil = isObjectData ? data.lockedUntil ?? null : null;

  const isLocked = status === 423;
  const isRateLimited = status === 429;
  const isSuspended =
    status === 403 &&
    (errorCode === 'ACCOUNT_SUSPENDED' || /suspended/i.test(serverMsg));

  let message;
  if (serverMsg) {
    message = serverMsg;
  } else if (status === 423) {
    message =
      'Your account is temporarily locked due to too many failed sign-in attempts. Please wait a few minutes and try again, or reset your password.';
  } else if (status === 429) {
    message = 'Too many attempts. Please wait a few minutes before trying again.';
  } else if (status === 502 || status === 503 || status === 504) {
    message =
      'The server is temporarily unavailable or waking up. Please try again in a few seconds.';
  } else if (typeof status === 'number' && status >= 500) {
    message = 'A server error occurred. Please try again shortly.';
  } else if (status === 404) {
    message =
      'Requested service endpoint was not found. Please check your API configuration.';
  } else {
    message = fallbackMessage;
  }

  return {
    message,
    status,
    errorCode,
    isNetworkError: false,
    isTimeout: false,
    isLocked,
    isRateLimited,
    isSuspended,
    retryAfterSeconds,
    lockedUntil,
  };
};

/**
 * Display a deduplicated error toast popup.
 *
 * @param {string} message
 * @param {string} [id]
 */
export const showErrorPopup = (message, id) => {
  const text =
    typeof message === 'string' && message.trim()
      ? message.trim()
      : DEFAULT_FALLBACK;
  return toast.error(text, id ? { id } : undefined);
};
