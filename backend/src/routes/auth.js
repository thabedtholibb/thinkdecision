const express = require('express');
const jwt = require('jsonwebtoken');
const Joi = require('joi');
const authService = require('../services/authService');
const authenticate = require('../middleware/authenticate');
const validate = require('../middleware/validate');
const asyncHandler = require('../middleware/asyncHandler');
const { AppError } = require('../middleware/errorHandler');
const { authLogger } = require('../services/loggerService');
const { loginLimiter } = require('../middleware/rateLimiter');
const methods = require('../services/methods');

const router = express.Router();

/**
 * @swagger
 * /auth/register:
 *   post:
 *     summary: Register a new creator account
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, institution, email, password]
 *             properties:
 *               name: { type: string, example: "John Creator" }
 *               institution: { type: string, example: "IPB University" }
 *               email: { type: string, format: email, example: "creator@example.com" }
 *               password: { type: string, example: "secure_password_123" }
 *               defaultMethod: { type: string, enum: [AHP, ANP, FUZZY_AHP, FUZZY_ANP, ISM], example: "AHP" }
 *     responses:
 *       201:
 *         description: Creator registered successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 message: { type: string }
 *                 data: { $ref: '#/components/schemas/User' }
 *       400:
 *         description: Validation error
 *       409:
 *         description: Email already registered
 */

/**
 * @swagger
 * /auth/login/creator:
 *   post:
 *     summary: Login as creator
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email: { type: string, format: email }
 *               password: { type: string }
 *     responses:
 *       200:
 *         description: Login successful
 *         headers:
 *           Set-Cookie:
 *             schema:
 *               type: string
 *               example: authToken=jwt_token; Path=/; HttpOnly; Secure; SameSite=Strict
 *       401:
 *         description: Invalid credentials
 *       429:
 *         description: Too many login attempts
 */

/**
 * @swagger
 * /auth/login/expert:
 *   post:
 *     summary: Login as expert
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email: { type: string, format: email }
 *               password: { type: string }
 *     responses:
 *       200:
 *         description: Login successful
 */

/**
 * @swagger
 * /auth/logout:
 *   post:
 *     summary: Logout user
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Logout successful
 */

/**
 * @swagger
 * /auth/refresh:
 *   post:
 *     summary: Refresh access token
 *     tags: [Authentication]
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Token refreshed successfully
 *       401:
 *         description: Refresh token expired or missing
 */

const registerSchema = Joi.object({
  name: Joi.string().required(),
  institution: Joi.string().required(),
  email: Joi.string().email().required(),
  password: Joi.string().min(6).required(),
  defaultMethod: methods.methodSchema,
});

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required(),
});

router.post('/register', loginLimiter, validate(registerSchema), asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await authService.registerCreator(req.validatedBody);

  authLogger.info('Creator registered', {
    userId: user.id,
    email: user.email,
    name: user.name,
    ip: req.ip,
  });

  // Set httpOnly cookies
  res.cookie('authToken', accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 10 * 60 * 1000 // 10 minutes
  });

  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  });

  res.status(201).json({
    success: true,
    message: 'Creator registered successfully',
    data: user,
    token: accessToken,
  });
}));

router.post('/login/creator', loginLimiter, validate(loginSchema), asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await authService.loginCreator(
    req.validatedBody.email,
    req.validatedBody.password
  );

  authLogger.info('Creator logged in', {
    userId: user.id,
    email: user.email,
    ip: req.ip,
  });

  // Set httpOnly cookies
  res.cookie('authToken', accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 10 * 60 * 1000 // 10 minutes
  });

  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  });

  res.json({
    success: true,
    data: user,
    token: accessToken,
  });
}));

router.post('/login/expert', loginLimiter, validate(loginSchema), asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await authService.loginExpert(
    req.validatedBody.email,
    req.validatedBody.password
  );

  // Set httpOnly cookies
  res.cookie('authToken', accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 10 * 60 * 1000 // 10 minutes
  });

  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  });

  res.json({
    success: true,
    data: user,
    token: accessToken,
  });
}));

router.post('/logout', asyncHandler(async (req, res) => {
  // Logout must never 401: a client with an expired/missing session still
  // needs to clear cookies (and revoke a lingering refresh). Identify the
  // user best-effort from the access token when present.
  let userId;
  let email;
  try {
    const token = req.cookies?.authToken || req.headers.authorization?.split(' ')[1];
    if (token) {
      const jwt = require('jsonwebtoken');
      const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
      if (!decoded.type || decoded.type === 'access') {
        userId = decoded.id;
        email = decoded.email;
      }
    }
  } catch (_) { /* expired/invalid — still log out */ }

  authLogger.info('User logged out', { userId, email, ip: req.ip });

  // Revoke the refresh token so a stolen copy can't be reused after logout.
  // Access token (10m) expires naturally.
  try {
    const refreshToken = req.cookies?.refreshToken;
    if (refreshToken) {
      const decoded = authService.verifyRefreshToken(refreshToken);
      if (decoded.jti) await authService.revokeRefreshToken(decoded.jti);
    }
  } catch (_) { /* already invalid — still clear cookies */ }

  res.clearCookie('authToken');
  res.clearCookie('refreshToken');
  res.json({
    success: true,
    message: 'Logged out successfully',
  });
}));

router.post('/refresh', asyncHandler(async (req, res) => {
  const refreshToken = req.cookies.refreshToken;

  if (!refreshToken) {
    authLogger.warn('Refresh token missing', { ip: req.ip });
    throw new AppError('Refresh token not found', 401, 'NO_REFRESH_TOKEN');
  }

  const decoded = await authService.verifyRefreshTokenAsync(refreshToken);

  // Rotation: deny the presented refresh token, issue a fresh pair.
  if (decoded.jti) await authService.revokeRefreshToken(decoded.jti);

  // Get user data
  const user = await authService.getMe(decoded.id);

  authLogger.info('Token refreshed', {
    userId: user.id,
    email: user.email,
    ip: req.ip,
  });

  // Generate new access + refresh tokens (rotation)
  const newAccessToken = authService.generateAccessToken({
    id: user.id,
    email: user.email,
    role: user.role
  });
  const newRefreshToken = authService.generateRefreshToken({
    id: user.id,
    email: user.email,
    role: user.role
  });

  // Set new cookies
  res.cookie('authToken', newAccessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 10 * 60 * 1000 // 10 minutes
  });
  res.cookie('refreshToken', newRefreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  });

  res.json({
    success: true,
    message: 'Token refreshed successfully',
    data: user
  });
}));

// ============================================================
// GOOGLE OAUTH 2.0 (GMAIL SIGN-IN) — Web & Desktop Loopback
// ============================================================
const isValidDesktopLoopback = (url) => {
  if (!url) return false;
  return /^http:\/\/127\.0\.0\.1:\d{2,5}\/callback$/.test(url);
};

router.get('/google/config', (req, res) => {
  res.json({
    success: true,
    data: {
      configured: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    },
  });
});

router.get('/google', (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return res.status(503).json({
      success: false,
      message: 'Google Sign-In is not configured on this server (missing GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET).',
    });
  }
  const role = req.query.role === 'expert' ? 'expert' : 'creator';
  const desktopRedirect = isValidDesktopLoopback(req.query.desktop_redirect) ? req.query.desktop_redirect : null;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || `${req.protocol}://${req.get("host")}/api/v1/auth/google/callback`;
  const state = jwt.sign({ role, desktopRedirect }, process.env.JWT_SECRET, { expiresIn: "10m" });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    prompt: 'select_account',
    state,
  });
  return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

router.get('/google/callback', asyncHandler(async (req, res) => {
  const { code, state, error: oauthErr } = req.query;
  const frontendUrl = process.env.FRONTEND_URL || (process.env.CORS_ORIGIN ? `${process.env.CORS_ORIGIN.replace(/\/$/, '')}/DecideAI.html` : 'http://localhost:8000/DecideAI.html');
  if (oauthErr || !code || !state) {
    return res.redirect(`${frontendUrl}?authError=${encodeURIComponent(oauthErr || "Google sign-in cancelled")}`);
  }

  let decodedState;
  try {
    decodedState = jwt.verify(String(state), process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch (_) {
    return res.redirect(`${frontendUrl}?authError=${encodeURIComponent("Invalid or expired OAuth state")}`);
  }

  const redirectUri = process.env.GOOGLE_REDIRECT_URI || `${req.protocol}://${req.get("host")}/api/v1/auth/google/callback`;
  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code: String(code),
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  });
  const tokenData = await tokenRes.json();
  if (!tokenRes.ok || !tokenData.access_token) {
    return res.redirect(`${frontendUrl}?authError=${encodeURIComponent("Google token exchange failed")}`);
  }

  const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });
  const profile = await profileRes.json();
  if (!profileRes.ok || !profile.email || profile.email_verified === false) {
    return res.redirect(`${frontendUrl}?authError=${encodeURIComponent("Verified Gmail address required")}`);
  }

  let result;
  try {
    result = await authService.loginOrCreateGoogleUser({
      email: profile.email,
      name: profile.name,
      roleHint: decodedState.role,
    });
  } catch (err) {
    const target = decodedState.desktopRedirect || frontendUrl;
    return res.redirect(`${target}?error=${encodeURIComponent(err.message || "Login failed")}`);
  }

  const { user, accessToken, refreshToken, isNewUser } = result;
  if (decodedState.desktopRedirect && isValidDesktopLoopback(decodedState.desktopRedirect)) {
    const cbParams = new URLSearchParams({
      token: accessToken,
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      newUser: isNewUser ? '1' : '0',
    });
    return res.redirect(`${decodedState.desktopRedirect}?${cbParams.toString()}`);
  }

  res.cookie('authToken', accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 10 * 60 * 1000,
  });
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  return res.redirect(`${frontendUrl}#googleToken=${encodeURIComponent(accessToken)}&newUser=${isNewUser ? '1' : '0'}`);
}));

module.exports = router;
