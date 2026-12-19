import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverEnvPath = path.resolve(__dirname, '../../.env');
const cwdEnvPath = path.resolve(process.cwd(), '.env');

const resolvedEnvPath = fs.existsSync(serverEnvPath) ? serverEnvPath : cwdEnvPath;

// Load environment variables early before any dependent module reads process.env.
// Never overwrite platform, CLI, or test-injected environment variables.
dotenv.config({
  path: resolvedEnvPath,
  override: false,
});

const PROD_DEFAULT_ALLOWED_ORIGINS = [
  'https://campus-nexus-ten.vercel.app',
];

const DEV_DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:5173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:5173',
  'https://campus-nexus-ten.vercel.app',
];

const VERCEL_PREVIEW_ORIGIN_REGEX =
  /^https:\/\/campus-nexus(?:-[a-z0-9-]+)?\.vercel\.app$/;
const LOCAL_DEV_ORIGIN_REGEX =
  /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d{1,5})?$/;

const normalizeOrigin = (origin) => {
  if (typeof origin !== 'string') return '';
  const trimmed = origin.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.origin && parsed.origin !== 'null') {
      return parsed.origin.toLowerCase();
    }
  } catch {
    // Fallback for non-standard origin formats
  }
  return trimmed.replace(/\/+$/, '').toLowerCase();
};

/**
 * Builds the authoritative CORS allowlist from environment variables + known safe origins.
 * Evaluated dynamically so tests or runtime env updates are respected.
 */
export const getAllowedOrigins = () => {
  const defaults =
    process.env.NODE_ENV === 'production'
      ? PROD_DEFAULT_ALLOWED_ORIGINS
      : DEV_DEFAULT_ALLOWED_ORIGINS;
  const origins = new Set(defaults.map(normalizeOrigin).filter(Boolean));

  if (process.env.FRONTEND_URL) {
    const normalizedFrontend = normalizeOrigin(process.env.FRONTEND_URL);
    if (normalizedFrontend) origins.add(normalizedFrontend);
  }

  if (process.env.ALLOWED_ORIGINS) {
    process.env.ALLOWED_ORIGINS.split(',')
      .map(normalizeOrigin)
      .filter(Boolean)
      .forEach((origin) => origins.add(origin));
  }

  return origins;
};

/**
 * Checks whether an incoming Origin header is permitted.
 * Requests without an Origin header (e.g. health checks, server-to-server) are allowed.
 */
export const isOriginAllowed = (origin) => {
  if (!origin) return true;
  const normalized = normalizeOrigin(origin);
  if (!normalized) return false;

  if (getAllowedOrigins().has(normalized)) {
    return true;
  }

  if (VERCEL_PREVIEW_ORIGIN_REGEX.test(normalized)) {
    return true;
  }

  if (process.env.NODE_ENV !== 'production' && LOCAL_DEV_ORIGIN_REGEX.test(normalized)) {
    return true;
  }

  return false;
};

/**
 * Validates critical security environment variables before starting the HTTP server.
 * Fails fast if JWT_SECRET is missing (in any non-test environment) or weaker than
 * 32 characters in production; logs a clear warning for short secrets in development.
 */
export const validateSecurityEnv = () => {
  if (process.env.NODE_ENV === 'test') {
    return;
  }

  const jwtSecret =
    typeof process.env.JWT_SECRET === 'string' ? process.env.JWT_SECRET.trim() : '';

  if (!jwtSecret) {
    throw new Error(
      'Security configuration error: JWT_SECRET must be set for secure token signing.'
    );
  }

  if (jwtSecret.length < 32) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'Security configuration error: JWT_SECRET must be at least 32 characters in production.'
      );
    }
    console.warn(
      '⚠️ Security Warning: JWT_SECRET is shorter than 32 characters. Rotate to a 32+ character secret in your hosting environment.'
    );
  }
};
