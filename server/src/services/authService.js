import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { signAccessToken } from '../utils/jwt.js';

const SALT_ROUNDS = 10;

export const signupUser = async ({ name, email, password }) => {
  const existingUser = await User.findOne({ email }).lean();
  if (existingUser) {
    throw ApiError.conflict('An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  // Public signup ALWAYS assigns 'fan' role server-side to prevent privilege escalation
  const user = await User.create({
    name,
    email,
    passwordHash,
    role: 'fan',
  });

  const safeUser = user.toSafeObject();
  const token = signAccessToken(safeUser);

  return { token, user: safeUser };
};

export const loginUser = async ({ email, password }) => {
  const user = await User.findOne({ email }).select('+passwordHash');

  // Always return the same generic error to prevent email enumeration attacks
  if (!user) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  const safeUser = user.toSafeObject();
  const token = signAccessToken(safeUser);

  return { token, user: safeUser };
};

export const getUserProfile = async (userId) => {
  const user = await User.findById(userId);
  if (!user) {
    throw ApiError.unauthorized('User account no longer exists');
  }
  return user.toSafeObject();
};
