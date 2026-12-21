import { loginUser, signupUser } from '../services/authService.js';

export const signup = async (req, res) => {
  const result = await signupUser(req.body);

  res.status(201).json({
    success: true,
    token: result.token,
    user: result.user,
  });
};

export const login = async (req, res) => {
  const result = await loginUser(req.body);

  res.status(200).json({
    success: true,
    token: result.token,
    user: result.user,
  });
};

export const getMe = async (req, res) => {
  res.status(200).json({
    success: true,
    user: req.user,
  });
};
