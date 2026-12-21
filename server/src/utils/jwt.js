import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ApiError } from './ApiError.js';

const assertJwtConfigured = () => {
  if (!env.jwtSecret || env.isPlaceholderJwtSecret) {
    throw ApiError.internal(
      'Server JWT_SECRET is not properly configured in server/.env'
    );
  }
};

export const signAccessToken = (user) => {
  assertJwtConfigured();

  const payload = {
    sub: user.id ?? user._id.toString(),
    email: user.email,
    role: user.role,
    name: user.name,
  };

  return jwt.sign(payload, env.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: env.jwtExpiresIn,
  });
};

export const verifyAccessToken = (token) => {
  assertJwtConfigured();

  return jwt.verify(token, env.jwtSecret, {
    algorithms: ['HS256'],
  });
};
