const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

const router = express.Router();

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESET_TTL_MS = 15 * 60 * 1000; // 15 minutes

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: '7d',
  });

const formatUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  companyName: user.companyName || '',
});

const hasSmtpConfig = () => Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);

const createTransporter = () => {
  const port = Number(process.env.SMTP_PORT) || 587;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port,
    secure: port === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
};

const getClientBaseUrl = () => {
  const raw = process.env.CLIENT_URL || 'http://localhost:5173';
  return raw.split(',')[0].trim().replace(/\/+$/, '');
};

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role, companyName } = req.body;

    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanPassword = typeof password === 'string' ? password : '';
    const cleanRole = role === 'recruiter' ? 'recruiter' : 'candidate';
    const cleanCompany = typeof companyName === 'string' ? companyName.trim() : '';

    if (!cleanName || !cleanEmail || !cleanPassword) {
      return res.status(400).json({ message: 'Name, email, and password are required.' });
    }
    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }
    if (cleanPassword.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }
    if (cleanRole === 'recruiter' && !cleanCompany) {
      return res.status(400).json({ message: 'Company name is required for recruiter accounts.' });
    }

    const existing = await User.findOne({ email: cleanEmail });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const hashedPassword = await bcrypt.hash(cleanPassword, 10);

    const user = await User.create({
      name: cleanName,
      email: cleanEmail,
      password: hashedPassword,
      role: cleanRole,
      companyName: cleanRole === 'recruiter' ? cleanCompany : '',
    });

    const token = signToken(user);
    res.status(201).json({ token, user: formatUser(user) });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }
    res.status(500).json({ message: err.message || 'Registration failed.' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanPassword = typeof password === 'string' ? password : '';

    if (!cleanEmail || !cleanPassword) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: cleanEmail }).select('+password');
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(cleanPassword, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = signToken(user);
    res.json({ token, user: formatUser(user) });
  } catch (err) {
    res.status(500).json({ message: err.message || 'Login failed.' });
  }
});

// POST /api/auth/forgot-password
router.post('/forgot-password', async (req, res) => {
  try {
    const cleanEmail = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';

    if (!cleanEmail || !emailRegex.test(cleanEmail)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    const isProd = process.env.NODE_ENV === 'production';
    if (isProd && !hasSmtpConfig()) {
      return res.status(503).json({
        message: 'Password reset email service is not configured yet.',
      });
    }

    const genericMessage =
      'If an account exists with this email, a password reset link has been sent.';

    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return res.json({ message: genericMessage });
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = new Date(Date.now() + RESET_TTL_MS);
    await user.save({ validateBeforeSave: false });

    const resetUrl = `${getClientBaseUrl()}/reset-password/${rawToken}`;

    if (hasSmtpConfig()) {
      try {
        const transporter = createTransporter();
        await transporter.sendMail({
          from: process.env.SMTP_FROM || process.env.SMTP_USER,
          to: user.email,
          subject: 'Reset your JobPortal password',
          text: `We received a request to reset your JobPortal password.\n\nOpen this link within 15 minutes to set a new password:\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`,
          html: `
            <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #1e293b;">
              <h2 style="color: #2563eb;">Reset your JobPortal password</h2>
              <p>We received a request to reset your password. Click the button below within 15 minutes:</p>
              <p style="margin: 20px 0;">
                <a href="${resetUrl}" style="background:#2563eb;color:#ffffff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:bold;">
                  Reset Password
                </a>
              </p>
              <p style="font-size: 13px; color: #64748b;">Or copy this link: ${resetUrl}</p>
              <p style="font-size: 13px; color: #64748b;">If you did not request this, you can ignore this email.</p>
            </div>
          `,
        });
      } catch (mailErr) {
        user.resetPasswordToken = undefined;
        user.resetPasswordExpires = undefined;
        await user.save({ validateBeforeSave: false });
        console.error('Reset email error:', mailErr.message);
        return res.status(500).json({
          message: 'Could not send reset email. Please try again later.',
        });
      }
    } else {
      console.log(`\n[DEV] Password reset link for ${user.email}:\n${resetUrl}\n`);
    }

    res.json({ message: genericMessage });
  } catch (err) {
    res.status(500).json({ message: err.message || 'Could not process request.' });
  }
});

// POST /api/auth/reset-password/:token
router.post('/reset-password/:token', async (req, res) => {
  try {
    const rawToken = typeof req.params.token === 'string' ? req.params.token.trim() : '';
    const newPassword = typeof req.body.password === 'string' ? req.body.password : '';

    if (!rawToken) {
      return res.status(400).json({ message: 'Reset token is missing.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() },
    }).select('+resetPasswordToken +resetPasswordExpires');

    if (!user) {
      return res.status(400).json({ message: 'Reset link is invalid or has expired.' });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    res.json({ message: 'Password updated successfully. You can now sign in.' });
  } catch (err) {
    res.status(500).json({ message: err.message || 'Password reset failed.' });
  }
});

// GET /api/auth/me
router.get('/me', protect, (req, res) => {
  res.json({ user: formatUser(req.user) });
});

module.exports = router;