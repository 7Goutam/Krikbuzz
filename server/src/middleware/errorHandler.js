import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const normalizeError = (err) => {
  if (err instanceof ApiError) {
    return err;
  }

  // Zod input validation error (v4 uses err.issues)
  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      field: issue.path.join('.') || 'body',
      message: issue.message,
    }));
    return ApiError.badRequest('Validation failed', details);
  }

  // Invalid JSON request body
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return ApiError.badRequest('Malformed JSON in request body');
  }

  // Mongoose invalid ObjectId / type cast
  if (err.name === 'CastError') {
    return ApiError.badRequest(`Invalid value for field: ${err.path}`);
  }

  // Mongoose schema validation error
  if (err.name === 'ValidationError' && err.errors) {
    const details = Object.values(err.errors).map((fieldErr) => ({
      field: fieldErr.path,
      message: fieldErr.message,
    }));
    return ApiError.badRequest('Database validation failed', details);
  }

  // MongoDB duplicate key error
  if (err.code === 11000) {
    const duplicateField = Object.keys(err.keyPattern ?? {})[0] || 'field';
    return ApiError.conflict(`Duplicate value for ${duplicateField}`);
  }

  // JWT errors that bubble past auth middleware
  if (err.name === 'TokenExpiredError') {
    return ApiError.unauthorized('Authentication token has expired');
  }
  if (err.name === 'JsonWebTokenError') {
    return ApiError.unauthorized('Invalid authentication token');
  }

  // CORS origin rejection
  if (err.message === 'CORS_NOT_ALLOWED') {
    return ApiError.forbidden('Origin is not allowed by CORS policy');
  }

  return new ApiError(500, 'Internal server error', {
    code: 'INTERNAL_ERROR',
  });
};

export const errorHandler = (err, _req, res, _next) => {
  const normalized = normalizeError(err);

  if (normalized.statusCode >= 500) {
    console.error('❌ Unhandled server error:', err);
  }

  const payload = {
    success: false,
    error: {
      code: normalized.code,
      message: normalized.message,
      ...(normalized.details ? { details: normalized.details } : {}),
    },
  };

  if (!env.isProduction && err?.stack && normalized.statusCode >= 500) {
    payload.error.stack = err.stack;
  }

  res.status(normalized.statusCode).json(payload);
};
