/**
 * 404 Not Found Middleware
 * Catches requests for routes that do not exist
 */
const notFound = (req, res, next) => {
  const error = new Error(`Not Found - ${req.originalUrl}`);
  res.status(404);
  return next(error);
};

/**
 * Centralized Error Handler Middleware
 * Maps Mongoose, Multer, and JSON parse errors to clean HTTP status codes
 * and omits stack traces in production.
 */
const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  let statusCode = err.statusCode || (res.statusCode === 200 ? 500 : res.statusCode);
  let message = err.message || 'Internal Server Error';

  // Mongoose invalid ObjectId / CastError
  if (err.name === 'CastError') {
    statusCode = 404;
    message = 'Resource not found';
  }
  // Mongoose schema ValidationError
  else if (err.name === 'ValidationError') {
    statusCode = 400;
    const validationMessages = Object.values(err.errors || {})
      .map((val) => val.message)
      .filter(Boolean);
    message = validationMessages.length
      ? validationMessages.join(', ')
      : 'Validation failed';
  }
  // MongoDB duplicate key error
  else if (err.code === 11000) {
    statusCode = 409;
    const duplicateField = Object.keys(err.keyPattern || err.keyValue || {})[0];
    message = duplicateField
      ? `A record with that ${duplicateField} already exists`
      : 'Duplicate field value entered';
  }
  // Multer upload limit / file handling error
  else if (err.name === 'MulterError') {
    statusCode = 400;
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = 'File too large. Maximum allowed size is 5MB.';
    } else if (err.code === 'LIMIT_FILE_COUNT') {
      message = 'Too many files uploaded. Maximum allowed is 2 files.';
    } else {
      message = err.message || 'File upload failed';
    }
  }
  // Malformed JSON request payload
  else if (
    err.type === 'entity.parse.failed' ||
    (err instanceof SyntaxError && err.status === 400 && 'body' in err)
  ) {
    statusCode = 400;
    message = 'Invalid JSON payload';
  }
  // JWT errors forwarded directly
  else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Not authorized, token failed or expired';
  }

  const responsePayload = { message };
  if (err.errorCode) {
    responsePayload.errorCode = err.errorCode;
  }
  if (typeof err.remainingTokens === 'number') {
    responsePayload.remainingTokens = err.remainingTokens;
  }
  if (typeof err.retryAfterSeconds === 'number') {
    responsePayload.retryAfterSeconds = err.retryAfterSeconds;
  }
  if (err.lockedUntil) {
    responsePayload.lockedUntil = err.lockedUntil;
  }
  if (process.env.NODE_ENV !== 'production') {
    responsePayload.stack = err.stack;
  }

  return res.status(statusCode).json(responsePayload);
};

export { notFound, errorHandler };
