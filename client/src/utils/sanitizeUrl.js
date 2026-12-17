/**
 * Shared URL sanitization and safe formatting utilities.
 */

/**
 * Returns the trimmed URL string ONLY if it parses as a valid http: or https: URL.
 * Blocks javascript:, data:, vbscript:, file:, and malformed URLs.
 *
 * @param {unknown} url
 * @returns {string | null}
 */
export const safeHref = (url) => {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
};

/**
 * Returns the trimmed path ONLY if it is a safe relative internal path
 * starting with a single `/` (and not `//`, `/\`, or containing control chars).
 * Prevents open redirects in client-side navigation.
 *
 * @param {unknown} path
 * @returns {string | null}
 */
export const safeInternalPath = (path) => {
  if (typeof path !== 'string') return null;
  const trimmed = path.trim();
  if (!trimmed) return null;
  if (!trimmed.startsWith('/')) return null;
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) return null;
  if (/[\r\n\t]/.test(trimmed)) return null;
  return trimmed;
};

/**
 * Safely computes up to 2 uppercase initials from a name string.
 * Falls back to '?' when name is missing or blank.
 *
 * @param {unknown} name
 * @returns {string}
 */
export const getInitials = (name) => {
  if (typeof name !== 'string') return '?';
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  const initials = parts
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
  return initials || '?';
};

/**
 * Formats a numeric value as Indian Rupees (₹), safely falling back to ₹0
 * for null, undefined, or non-finite values.
 *
 * @param {unknown} amount
 * @returns {string}
 */
export const formatINR = (amount) => {
  const numeric = Number(amount);
  const safeValue = Number.isFinite(numeric) ? numeric : 0;
  const fractionDigits = Number.isInteger(safeValue) ? 0 : 2;

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(safeValue);
};

/**
 * Formats a date input into a clean human-readable date string.
 * Falls back to '—' for null, empty, or invalid dates.
 *
 * @param {string | number | Date | null | undefined} dateStr
 * @returns {string}
 */
export const formatDate = (dateStr) => {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

/**
 * Formats a date input into a readable date + time string.
 * Falls back to '—' for invalid dates.
 *
 * @param {string | number | Date | null | undefined} dateStr
 * @returns {string}
 */
export const formatDateTime = (dateStr) => {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
};
