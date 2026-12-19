import { rateLimit } from 'express-rate-limit';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_SANITIZE_DEPTH = 20;

/**
 * Recursively strips MongoDB operator keys (starting with `$` or containing `.`)
 * and prototype-pollution keys in-place without reassigning Express request properties.
 */
const sanitizeObjectInPlace = (target, seen = new WeakSet(), depth = 0) => {
  if (!target || typeof target !== 'object') return;
  if (depth > MAX_SANITIZE_DEPTH) return;
  if (seen.has(target)) return;
  seen.add(target);

  if (Array.isArray(target)) {
    for (let i = 0; i < target.length; i += 1) {
      sanitizeObjectInPlace(target[i], seen, depth + 1);
    }
    return;
  }

  for (const key of Object.keys(target)) {
    if (key.startsWith('$') || key.includes('.') || FORBIDDEN_KEYS.has(key)) {
      delete target[key];
    } else {
      sanitizeObjectInPlace(target[key], seen, depth + 1);
    }
  }
};

/**
 * Express middleware that neutralizes NoSQL operator injection in body, query, and params.
 */
export const sanitizeRequest = (req, res, next) => {
  if (req.body && typeof req.body === 'object') {
    sanitizeObjectInPlace(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    sanitizeObjectInPlace(req.query);
  }
  if (req.params && typeof req.params === 'object') {
    sanitizeObjectInPlace(req.params);
  }
  next();
};

const skipInTest = () => process.env.NODE_ENV === 'test';

/**
 * General API rate limiter across all `/api/*` endpoints.
 */
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 500,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: skipInTest,
  message: {
    message: 'Too many requests from this IP, please try again later.',
  },
});

/**
 * Strict rate limiter for authentication & password reset routes.
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 25,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: skipInTest,
  message: {
    message: 'Too many authentication attempts, please try again after 15 minutes.',
  },
});

/**
 * Granular rate limiter for login attempts (only counts failed attempts).
 */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 20,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: skipInTest,
  message: {
    message:
      'Too many failed sign-in attempts from your network. Please try again in 15 minutes.',
  },
});

/**
 * Granular rate limiter for new account registrations.
 */
export const signupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: skipInTest,
  message: {
    message:
      'Too many registration attempts from your network. Please try again in 15 minutes.',
  },
});

/**
 * Strict rate limiter for forgot-password email triggers.
 */
export const forgotPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: skipInTest,
  message: {
    message: 'Too many password reset requests. Please try again in 15 minutes.',
  },
});

/**
 * Dedicated rate limiter for OpenAI-backed AI routes to protect token quotas and cost.
 */
export const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: skipInTest,
  message: {
    message: 'AI request rate limit exceeded. Please wait a few minutes before retrying.',
  },
});
