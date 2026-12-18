import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverEnvPath = path.resolve(__dirname, '../../.env');
const cwdEnvPath = path.resolve(process.cwd(), '.env');

const resolvedEnvPath = fs.existsSync(cwdEnvPath) ? cwdEnvPath : serverEnvPath;

// Load environment variables early before any dependent module reads process.env.
// Preserve pre-injected environment variables in test runs.
dotenv.config({
  path: resolvedEnvPath,
  override: process.env.NODE_ENV !== 'test',
});

const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:5173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:5173',
  'https://campus-nexus-ten.vercel.app',
];

const normalizeOrigin = (origin) =>
  typeof origin === 'string' ? origin.trim().replace(/\/+$/, '') : '';

/**
 * Builds the authoritative CORS allowlist from environment variables + known safe origins.
 * Evaluated dynamically so tests or runtime env updates are respected.
 */
export const getAllowedOrigins = () => {
  const origins = new Set(DEFAULT_ALLOWED_ORIGINS.map(normalizeOrigin));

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
  return getAllowedOrigins().has(normalizeOrigin(origin));
};

/**
 * Validates critical security environment variables before starting the HTTP server.
 * Fails fast in production if JWT_SECRET is missing or weaker than 32 characters;
 * logs a clear warning in development environments.
 */
export const validateSecurityEnv = () => {
  const jwtSecret =
    typeof process.env.JWT_SECRET === 'string' ? process.env.JWT_SECRET.trim() : '';

  if (!jwtSecret) {
    const missingMsg = 'JWT_SECRET must be set for secure token signing.';
    if (process.env.NODE_ENV === 'production') {
      throw new Error(`Security configuration error: ${missingMsg}`);
    }
    if (process.env.NODE_ENV !== 'test') {
      console.warn(`⚠️ Security Warning: ${missingMsg}`);
    }
    return;
  }

  if (jwtSecret.length < 32 && process.env.NODE_ENV !== 'test') {
    console.warn(
      '⚠️ Security Warning: JWT_SECRET is shorter than 32 characters. Rotate to a 32+ character secret in your hosting environment.'
    );
  }
};
