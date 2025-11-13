const asyncHandler = require('express-async-handler');
const User = require('../models/User');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

const REFRESH_TOKEN_EXPIRE_DAYS = 30; // refresh token expiry

// Utility to generate refresh token and store on user
async function createAndStoreRefreshToken(user) {
  const refreshToken = crypto.randomBytes(40).toString('hex');
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60 * 1000);

  user.refreshTokens = user.refreshTokens || [];
  user.refreshTokens.push({ token: refreshToken, expiresAt });
  await user.save();

  return refreshToken;
}

// @desc Register new user
// @route POST /api/auth/register
// @access Public
exports.register = asyncHandler(async (req, res) => {
  const { email, password, role, profile } = req.body;

  if (!email || !password || !role || !profile || !profile.firstName) {
    return res.status(400).json({ success: false, error: { message: 'Missing required fields' } });
  }

  // Check duplicate
  const existing = await User.findOne({ email });
  if (existing) return res.status(400).json({ success: false, error: { message: 'Email already registered' } });

  const user = await User.create({ email, password, role, profile });

  // generate tokens
  const accessToken = user.getSignedJwtToken();
  const refreshToken = await createAndStoreRefreshToken(user);

  // Remove sensitive fields
  const userObj = await User.findById(user._id).select('-password -refreshTokens');

  res.status(201).json({
    success: true,
    data: {
      user: userObj,
      tokens: {
        accessToken,
        refreshToken,
        expiresIn: process.env.JWT_EXPIRE
      }
    }
  });
});

// @desc Login user
// @route POST /api/auth/login
// @access Public
exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ success: false, error: { message: 'Please provide email and password' } });

  const user = await User.findOne({ email }).select('+password');
  if (!user) return res.status(401).json({ success: false, error: { message: 'Invalid credentials' } });

  const isMatch = await user.matchPassword(password);
  if (!isMatch) return res.status(401).json({ success: false, error: { message: 'Invalid credentials' } });

  // generate tokens
  const accessToken = user.getSignedJwtToken();
  const refreshToken = await createAndStoreRefreshToken(user);

  const userObj = await User.findById(user._id).select('-password -refreshTokens');

  res.json({
    success: true,
    data: {
      user: userObj,
      tokens: {
        accessToken,
        refreshToken,
        expiresIn: process.env.JWT_EXPIRE
      }
    }
  });
});

// @desc Refresh access token
// @route POST /api/auth/refresh-token
// @access Public
exports.refreshToken = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) return res.status(400).json({ success: false, error: { message: 'refreshToken required' } });

  // Find user with this refresh token
  const user = await User.findOne({ 'refreshTokens.token': refreshToken });
  if (!user) return res.status(401).json({ success: false, error: { message: 'Invalid refresh token' } });

  // Find matching token and check expiry
  const tokenEntry = (user.refreshTokens || []).find(t => t.token === refreshToken);
  if (!tokenEntry) return res.status(401).json({ success: false, error: { message: 'Invalid refresh token' } });

  if (new Date(tokenEntry.expiresAt) < new Date()) {
    // remove expired token
    user.refreshTokens = (user.refreshTokens || []).filter(t => t.token !== refreshToken);
    await user.save();
    return res.status(401).json({ success: false, error: { message: 'Refresh token expired' } });
  }

  // Optionally rotate refresh token: remove old and add new
  user.refreshTokens = (user.refreshTokens || []).filter(t => t.token !== refreshToken);
  const newRefreshToken = await createAndStoreRefreshToken(user);

  const accessToken = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE });

  res.json({ success: true, data: { accessToken, refreshToken: newRefreshToken, expiresIn: process.env.JWT_EXPIRE } });
});

// @desc Logout (revoke refresh token)
// @route POST /api/auth/logout
// @access Public
exports.logout = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) return res.status(400).json({ success: false, error: { message: 'refreshToken required' } });

  const user = await User.findOne({ 'refreshTokens.token': refreshToken });
  if (!user) return res.status(200).json({ success: true, message: 'Logged out' });

  user.refreshTokens = (user.refreshTokens || []).filter(t => t.token !== refreshToken);
  await user.save();

  res.json({ success: true, message: 'Logged out' });
});

// @desc Get current logged in user
// @route GET /api/auth/me
// @access Private
exports.getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('-password -refreshTokens');
  res.json({ success: true, data: user });
});
