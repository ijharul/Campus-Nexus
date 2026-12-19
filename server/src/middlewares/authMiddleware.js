import jwt from 'jsonwebtoken';
import User from '../models/User.js';

/**
 * Protect routes - Verifies JWT Token and attaches authenticated user to req.user
 */
export const protect = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401);
    return next(new Error('Not authorized, no token provided'));
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401);
    return next(new Error('Not authorized, no token provided'));
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    res.status(401);
    return next(new Error('Not authorized, token failed or expired'));
  }

  try {
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      res.status(401);
      return next(new Error('Not authorized, user no longer exists.'));
    }

    if (user.isBlocked) {
      const suspendedErr = new Error(
        'Your account has been suspended. Please contact your administrator.'
      );
      suspendedErr.errorCode = 'ACCOUNT_SUSPENDED';
      res.status(403);
      return next(suspendedErr);
    }

    if (
      user.passwordChangedAt &&
      decoded.iat &&
      decoded.iat * 1000 < user.passwordChangedAt.getTime() - 1000
    ) {
      res.status(401);
      return next(
        new Error('Session expired after password change. Please log in again.')
      );
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
};

/**
 * Grant access to specific roles
 * @param {...string} roles Permitted roles
 */
export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403);
      return next(
        new Error(
          `User role '${req.user ? req.user.role : 'Unknown'}' is not authorized to access this route`
        )
      );
    }
    return next();
  };
};

export const superAdminOnly = (req, res, next) => {
  if (req.user && req.user.role === 'superAdmin') {
    return next();
  }
  res.status(403);
  return next(new Error('Access restricted to platform super-administrators only.'));
};
