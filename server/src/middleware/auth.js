import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { verifyAccessToken } from '../utils/jwt.js';

const extractBearerToken = (req) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice(7).trim();
  return token || null;
};

const resolveUserFromToken = async (token) => {
  const decoded = verifyAccessToken(token);
  const userId = decoded?.sub;

  if (!userId) {
    throw ApiError.unauthorized('Invalid authentication token');
  }

  const user = await User.findById(userId);
  if (!user) {
    throw ApiError.unauthorized('User account no longer exists');
  }

  return user.toSafeObject();
};

export const requireAuth = async (req, _res, next) => {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return next(
        ApiError.unauthorized('Missing Bearer token in Authorization header')
      );
    }

    req.user = await resolveUserFromToken(token);
    return next();
  } catch (err) {
    if (err?.name === 'TokenExpiredError') {
      return next(ApiError.unauthorized('Authentication token has expired'));
    }
    if (err?.name === 'JsonWebTokenError') {
      return next(ApiError.unauthorized('Invalid authentication token'));
    }
    return next(err);
  }
};

export const optionalAuth = async (req, _res, next) => {
  const token = extractBearerToken(req);
  if (!token) {
    return next();
  }

  try {
    req.user = await resolveUserFromToken(token);
  } catch {
    // Ignore invalid/expired token on optional-auth routes
    req.user = undefined;
  }
  return next();
};

export const requireRole = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(ApiError.unauthorized('Authentication required'));
  }

  if (!allowedRoles.includes(req.user.role)) {
    return next(
      ApiError.forbidden('You do not have permission to perform this action')
    );
  }

  return next();
};
