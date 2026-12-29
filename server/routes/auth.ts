import crypto from 'node:crypto';
import { Router } from 'express';
import { dbStore, toPublicUser } from '../config/store';
import { createRateLimiter } from '../middleware/rateLimit';
import { sendOtpEmail } from '../services/emailService';
import { seedSampleWorkspaceForUser } from '../services/sampleSeed';
import {
  generateOtpCode,
  hashOtp,
  hashPassword,
  isStrongPassword,
  isValidEmailFormat,
  sanitizeStringInput,
  signAuthToken,
  verifyPassword,
} from '../services/security';

export const authRouter = Router();

const authRateLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  maxRequests: 25,
  keyPrefix: 'auth',
  message: 'Too many authentication attempts. Please wait a few minutes and try again.',
});

authRouter.use(authRateLimiter);

authRouter.post('/register', async (req, res) => {
  try {
    const name = sanitizeStringInput(req.body?.name, 100);
    const email = sanitizeStringInput(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (name.length < 2) {
      res.status(400).json({ success: false, error: 'Please enter your full name.' });
      return;
    }
    if (!isValidEmailFormat(email)) {
      res.status(400).json({ success: false, error: 'Please provide a valid email address.' });
      return;
    }
    const pwCheck = isStrongPassword(password);
    if (!pwCheck.valid) {
      res.status(400).json({ success: false, error: pwCheck.message });
      return;
    }

    const existing = await dbStore.findUserByEmail(email);
    if (existing && existing.verified) {
      res.status(409).json({
        success: false,
        error: 'An account with this email already exists. Please sign in instead.',
      });
      return;
    }

    const passwordHash = await hashPassword(password);
    const userId = existing?.id || `usr_${crypto.randomUUID()}`;
    if (existing) {
      await dbStore.updateUser(userId, { name, passwordHash, verified: false });
    } else {
      await dbStore.createUser({
        id: userId,
        name,
        email,
        passwordHash,
        role: 'Data Analyst',
        organization: 'Personal Workspace',
        verified: false,
        joinedAt: new Date().toISOString().slice(0, 10),
      });
    }

    const otp = generateOtpCode();
    const now = new Date();
    await dbStore.upsertOtp({
      id: `${email}:signup`,
      email,
      purpose: 'signup',
      codeHash: hashOtp(email, 'signup', otp),
      expiresAt: new Date(now.getTime() + 10 * 60 * 1000),
      attempts: 0,
      resendCount: 0,
      lastSentAt: now,
      used: false,
    });

    const emailResult = await sendOtpEmail({ to: email, otp, purpose: 'signup' });

    res.status(201).json({
      success: true,
      message: emailResult.delivered
        ? `Verification code sent to ${email}.`
        : `Verification code generated for ${email}.`,
      previewOtp: emailResult.previewOtp,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to register account.',
    });
  }
});

authRouter.post('/verify-otp', async (req, res) => {
  try {
    const email = sanitizeStringInput(req.body?.email, 160).toLowerCase();
    const otp = sanitizeStringInput(req.body?.otp, 12);

    if (!isValidEmailFormat(email) || !/^\d{6}$/.test(otp)) {
      res.status(400).json({ success: false, error: 'Valid email and 6-digit OTP are required.' });
      return;
    }

    const tokenRecord = await dbStore.getOtp(email, 'signup');
    if (!tokenRecord || tokenRecord.used) {
      res.status(400).json({ success: false, error: 'No active verification OTP found. Request a new code.' });
      return;
    }
    if (tokenRecord.expiresAt.getTime() < Date.now()) {
      res.status(400).json({ success: false, error: 'Verification OTP has expired. Please request a new code.' });
      return;
    }
    if (tokenRecord.attempts >= 5) {
      res.status(429).json({ success: false, error: 'Maximum OTP attempts exceeded. Please request a new code.' });
      return;
    }

    const expectedHash = hashOtp(email, 'signup', otp);
    if (expectedHash !== tokenRecord.codeHash) {
      await dbStore.updateOtp(email, 'signup', { attempts: tokenRecord.attempts + 1 });
      res.status(400).json({ success: false, error: 'Incorrect verification code.' });
      return;
    }

    const user = await dbStore.findUserByEmail(email);
    if (!user) {
      res.status(404).json({ success: false, error: 'Account not found.' });
      return;
    }

    await dbStore.updateOtp(email, 'signup', { used: true });
    const updatedUser = (await dbStore.updateUser(user.id, { verified: true })) ?? { ...user, verified: true };
    const authToken = signAuthToken(updatedUser.id, updatedUser.email);

    res.json({
      success: true,
      token: authToken,
      user: toPublicUser(updatedUser),
    });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to verify OTP.' });
  }
});

authRouter.post('/resend-otp', async (req, res) => {
  try {
    const email = sanitizeStringInput(req.body?.email, 160).toLowerCase();
    const purpose = req.body?.purpose === 'reset' ? 'reset' : 'signup';

    if (!isValidEmailFormat(email)) {
      res.status(400).json({ success: false, error: 'Please provide a valid email address.' });
      return;
    }

    const user = await dbStore.findUserByEmail(email);
    if (!user) {
      res.status(404).json({ success: false, error: 'No account found for this email.' });
      return;
    }

    const existingOtp = await dbStore.getOtp(email, purpose);
    const now = new Date();
    if (existingOtp && now.getTime() - existingOtp.lastSentAt.getTime() < 55 * 1000) {
      res.status(429).json({
        success: false,
        error: 'Please wait 60 seconds before requesting another OTP.',
      });
      return;
    }
    if (existingOtp && existingOtp.resendCount >= 5) {
      res.status(429).json({
        success: false,
        error: 'OTP resend limit reached. Try again later.',
      });
      return;
    }

    const otp = generateOtpCode();
    await dbStore.upsertOtp({
      id: `${email}:${purpose}`,
      email,
      purpose,
      codeHash: hashOtp(email, purpose, otp),
      expiresAt: new Date(now.getTime() + 10 * 60 * 1000),
      attempts: 0,
      resendCount: (existingOtp?.resendCount ?? 0) + 1,
      lastSentAt: now,
      used: false,
    });

    const emailResult = await sendOtpEmail({ to: email, otp, purpose });
    res.json({
      success: true,
      message: `A new ${purpose === 'reset' ? 'reset' : 'verification'} OTP has been issued.`,
      previewOtp: emailResult.previewOtp,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to resend OTP.',
    });
  }
});

authRouter.post('/login', async (req, res) => {
  try {
    const email = sanitizeStringInput(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmailFormat(email) || !password) {
      res.status(400).json({ success: false, error: 'Email and password are required.' });
      return;
    }

    const user = await dbStore.findUserByEmail(email);
    if (!user) {
      res.status(401).json({ success: false, error: 'Invalid email or password.' });
      return;
    }

    const passwordMatches = await verifyPassword(password, user.passwordHash);
    if (!passwordMatches) {
      res.status(401).json({ success: false, error: 'Invalid email or password.' });
      return;
    }

    if (!user.verified) {
      res.status(403).json({
        success: false,
        requiresVerification: true,
        error: 'Please verify your email with the OTP code before signing in.',
      });
      return;
    }

    const token = signAuthToken(user.id, user.email);
    res.json({
      success: true,
      token,
      user: toPublicUser(user),
    });
  } catch {
    res.status(500).json({ success: false, error: 'Authentication failed.' });
  }
});

authRouter.post('/forgot-password', async (req, res) => {
  try {
    const email = sanitizeStringInput(req.body?.email, 160).toLowerCase();
    if (!isValidEmailFormat(email)) {
      res.status(400).json({ success: false, error: 'Enter a valid email address.' });
      return;
    }

    const user = await dbStore.findUserByEmail(email);
    if (!user) {
      res.json({
        success: true,
        message: 'If an account matches that email, a password-reset OTP has been sent.',
      });
      return;
    }

    const otp = generateOtpCode();
    const now = new Date();
    await dbStore.upsertOtp({
      id: `${email}:reset`,
      email,
      purpose: 'reset',
      codeHash: hashOtp(email, 'reset', otp),
      expiresAt: new Date(now.getTime() + 10 * 60 * 1000),
      attempts: 0,
      resendCount: 0,
      lastSentAt: now,
      used: false,
    });

    const emailResult = await sendOtpEmail({ to: email, otp, purpose: 'reset' });
    res.json({
      success: true,
      message: 'If an account matches that email, a password-reset OTP has been sent.',
      previewOtp: emailResult.previewOtp,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to send reset OTP.',
    });
  }
});

authRouter.post('/reset-password', async (req, res) => {
  try {
    const email = sanitizeStringInput(req.body?.email, 160).toLowerCase();
    const otp = sanitizeStringInput(req.body?.otp, 12);
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!isValidEmailFormat(email) || !/^\d{6}$/.test(otp)) {
      res.status(400).json({ success: false, error: 'Valid email and 6-digit reset OTP are required.' });
      return;
    }

    const pwCheck = isStrongPassword(newPassword);
    if (!pwCheck.valid) {
      res.status(400).json({ success: false, error: pwCheck.message });
      return;
    }

    const tokenRecord = await dbStore.getOtp(email, 'reset');
    if (!tokenRecord || tokenRecord.used) {
      res.status(400).json({ success: false, error: 'Reset token is invalid or has already been used.' });
      return;
    }
    if (tokenRecord.expiresAt.getTime() < Date.now()) {
      res.status(400).json({ success: false, error: 'Reset OTP has expired. Request a new one.' });
      return;
    }
    if (tokenRecord.attempts >= 5) {
      res.status(429).json({ success: false, error: 'Too many invalid reset attempts. Request a new OTP.' });
      return;
    }

    if (hashOtp(email, 'reset', otp) !== tokenRecord.codeHash) {
      await dbStore.updateOtp(email, 'reset', { attempts: tokenRecord.attempts + 1 });
      res.status(400).json({ success: false, error: 'Incorrect reset OTP.' });
      return;
    }

    const user = await dbStore.findUserByEmail(email);
    if (!user) {
      res.status(404).json({ success: false, error: 'Account not found.' });
      return;
    }

    const nextHash = await hashPassword(newPassword);
    await dbStore.updateUser(user.id, { passwordHash: nextHash, verified: true });
    await dbStore.updateOtp(email, 'reset', { used: true });

    res.json({
      success: true,
      message: 'Password updated cleanly. You can now sign in with your new password.',
    });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to reset password.' });
  }
});

authRouter.post('/demo', async (_req, res) => {
  try {
    const demoEmail = 'elena.lin@northstar-analytics.io';
    let user = await dbStore.findUserByEmail(demoEmail);
    if (!user) {
      const passwordHash = await hashPassword(crypto.randomBytes(24).toString('hex'));
      user = await dbStore.createUser({
        id: 'usr_demo_01',
        name: 'Elena Lin',
        email: demoEmail,
        passwordHash,
        role: 'Lead Data Analyst',
        organization: 'Northstar Retail Intelligence',
        verified: true,
        joinedAt: '2026-03-14',
      });
    }

    await seedSampleWorkspaceForUser(user.id);
    const token = signAuthToken(user.id, user.email);

    res.json({
      success: true,
      token,
      user: toPublicUser(user),
    });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to initialize demo workspace.' });
  }
});
