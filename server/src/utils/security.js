import crypto from 'crypto';
import streamifier from 'streamifier';
import cloudinary from '../config/cloudinary.js';

const HTML_ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const COMMON_WEAK_PASSWORDS = new Set([
  'password',
  'password123',
  'password@123',
  '12345678',
  'qwerty123',
  'welcome@123',
  'changeme@123',
]);

// SHA-256 digests of normalized (trimmed, lowercased) previously exposed credentials
const COMPROMISED_PASSWORD_HASHES = new Set([
  '7676aaafb027c825bd9abab78b234070e702752f625b752e55e55b48e607e358',
  'a7064ca7d45b9b4fe50b12cbf57429110f409b4187bd5c13b45d3c64042e238f',
]);

/**
 * Validates password complexity and blocks common/previously-exposed passwords.
 * Enforces 8–128 characters (preventing bcrypt truncation/DoS), uppercase,
 * lowercase, digit, and special character requirements.
 */
export const validatePasswordStrength = (password) => {
  if (typeof password !== 'string' || password.trim().length === 0) {
    return { valid: false, message: 'Password is required.' };
  }

  if (password.length < 8) {
    return {
      valid: false,
      message: 'Password must be at least 8 characters long.',
    };
  }

  if (password.length > 128) {
    return {
      valid: false,
      message: 'Password must be 128 characters or fewer.',
    };
  }

  const lowered = password.toLowerCase();
  const normalized = lowered.trim();
  const normalizedHash = crypto
    .createHash('sha256')
    .update(normalized)
    .digest('hex');

  if (
    COMMON_WEAK_PASSWORDS.has(lowered) ||
    COMMON_WEAK_PASSWORDS.has(normalized) ||
    COMPROMISED_PASSWORD_HASHES.has(normalizedHash)
  ) {
    return {
      valid: false,
      message:
        'This password is too common or previously exposed. Please choose a stronger password.',
    };
  }

  if (
    !/[A-Z]/.test(password) ||
    !/[a-z]/.test(password) ||
    !/\d/.test(password) ||
    !/[^A-Za-z0-9\s]/.test(password)
  ) {
    return {
      valid: false,
      message:
        'Password must include at least 1 uppercase letter, 1 lowercase letter, 1 number, and 1 special character.',
    };
  }

  return { valid: true };
};

/**
 * Escapes special regular expression characters in untrusted user input
 * to prevent ReDoS and regex injection attacks.
 */
export const escapeRegex = (str) => {
  if (typeof str !== 'string') return '';
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

/**
 * Returns true if and only if the supplied value is a valid http: or https: URL.
 * Blocks javascript:, data:, vbscript:, file:, and malformed URLs.
 */
export const isSafeHttpUrl = (url) => {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

/**
 * Escapes HTML special characters for safe interpolation inside HTML email templates.
 */
export const escapeHtml = (str) => {
  if (str === null || str === undefined) return '';
  return String(str).replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
};

/**
 * Authorizes a user to join or send messages in a named Socket.io / chat group room.
 */
export const isAuthorizedForGroupRoom = (user, groupId) => {
  if (!user || typeof groupId !== 'string') return false;
  const trimmedRoom = groupId.trim();
  if (!trimmedRoom) return false;

  if (trimmedRoom === 'global_community') {
    return true;
  }

  const rawCollegeId = user.collegeId?._id || user.collegeId;
  if (!rawCollegeId) return false;

  const cId = rawCollegeId.toString();

  if (trimmedRoom === `${cId}_general`) {
    return true;
  }

  if (['alumni', 'collegeAdmin'].includes(user.role) && trimmedRoom === `${cId}_alumni`) {
    return true;
  }

  if (['student', 'collegeAdmin'].includes(user.role) && trimmedRoom === `${cId}_students`) {
    return true;
  }

  return false;
};

/**
 * Streams an in-memory file buffer directly to Cloudinary.
 */
export const uploadToCloudinary = (buffer, options = {}) =>
  new Promise((resolve, reject) => {
    if (!buffer || !Buffer.isBuffer(buffer)) {
      return reject(new Error('Invalid file buffer provided for Cloudinary upload'));
    }

    const stream = cloudinary.uploader.upload_stream(options, (error, result) => {
      if (error) return reject(error);
      return resolve(result);
    });

    streamifier.createReadStream(buffer).pipe(stream);
  });

/**
 * Safely parses and clamps page/limit query parameters for paginated endpoints.
 */
export const parsePagination = (query = {}, defaultLimit = 50, maxLimit = 100) => {
  const safeMax = Number.isFinite(maxLimit) && maxLimit > 0 ? Math.floor(maxLimit) : 100;
  const safeDefault =
    Number.isFinite(defaultLimit) && defaultLimit > 0
      ? Math.min(Math.floor(defaultLimit), safeMax)
      : Math.min(50, safeMax);

  const parsedPage = Number.parseInt(query?.page, 10);
  const parsedLimit = Number.parseInt(query?.limit, 10);

  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const limit =
    Number.isFinite(parsedLimit) && parsedLimit > 0
      ? Math.min(parsedLimit, safeMax)
      : safeDefault;
  const skip = (page - 1) * limit;

  return { page, limit, skip };
};
