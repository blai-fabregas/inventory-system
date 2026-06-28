const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { pool } = require('../db/pool');
const { requireAuth, signToken, publicUser } = require('../middleware/auth');
const { sendOtpEmail } = require('../utils/mailer');

const router = express.Router();

const allowedRoles = ['Administrator', 'Laboratory Staff', 'Student Assistant'];

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function generateOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function otpExpiryDate() {
  const minutes = Number(process.env.OTP_EXPIRES_MINUTES || 10);
  return new Date(Date.now() + minutes * 60_000);
}

async function createOtpRecord({
  email,
  purpose,
  fullName = null,
  passwordHash = null,
  role = null,
}) {
  const otp = generateOtp();
  const otpHash = await bcrypt.hash(otp, 10);

  await pool.query(
    `UPDATE auth_otps
     SET consumed_at = NOW()
     WHERE email = $1
       AND purpose = $2
       AND consumed_at IS NULL`,
    [email, purpose],
  );

  await pool.query(
    `INSERT INTO auth_otps (
      email,
      purpose,
      otp_hash,
      full_name,
      password_hash,
      role,
      expires_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [email, purpose, otpHash, fullName, passwordHash, role, otpExpiryDate()],
  );

  return otp;
}

async function getValidOtp(email, purpose) {
  const { rows } = await pool.query(
    `SELECT *
     FROM auth_otps
     WHERE email = $1
       AND purpose = $2
       AND consumed_at IS NULL
     ORDER BY created_at DESC
     LIMIT 1`,
    [email, purpose],
  );

  const record = rows[0];

  if (!record) {
    const err = new Error('No active verification code found. Please request a new code.');
    err.status = 400;
    throw err;
  }

  if (new Date(record.expires_at).getTime() < Date.now()) {
    const err = new Error('Verification code expired. Please request a new code.');
    err.status = 400;
    throw err;
  }

  if (Number(record.attempt_count || 0) >= 5) {
    const err = new Error('Too many incorrect attempts. Please request a new code.');
    err.status = 429;
    throw err;
  }

  return record;
}

async function verifyOtpCode(record, otp) {
  const ok = await bcrypt.compare(String(otp || '').trim(), record.otp_hash);

  if (!ok) {
    await pool.query(
      'UPDATE auth_otps SET attempt_count = attempt_count + 1 WHERE id = $1',
      [record.id],
    );

    const err = new Error('Invalid verification code.');
    err.status = 400;
    throw err;
  }
}

async function consumeOtp(id) {
  await pool.query('UPDATE auth_otps SET consumed_at = NOW() WHERE id = $1', [id]);
}

router.post('/login', async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const { rows } = await pool.query(
      `SELECT id, full_name, email, password_hash, role, created_at
       FROM users
       WHERE email = $1 AND is_active = TRUE`,
      [email],
    );

    const user = rows[0];
    if (!user) {
      return res.status(401).json({ message: 'Incorrect email or password.' });
    }

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      return res.status(401).json({ message: 'Incorrect email or password.' });
    }

    const safeUser = publicUser(user);
    return res.json({ token: signToken(safeUser), user: safeUser });
  } catch (err) {
    next(err);
  }
});

router.post('/register/request-otp', async (req, res, next) => {
  try {
    const fullName = String(req.body.fullName || '').trim();
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || '');
    const role = allowedRoles.includes(req.body.role) ? req.body.role : 'Laboratory Staff';

    if (fullName.length < 2) {
      return res.status(400).json({ message: 'Please enter your complete name.' });
    }

    if (!email.includes('@')) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must have at least 6 characters.' });
    }

    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows[0]) {
      return res.status(409).json({ message: 'This email is already registered.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const otp = await createOtpRecord({
      email,
      purpose: 'register',
      fullName,
      passwordHash,
      role,
    });

    await sendOtpEmail({
      to: email,
      subject: 'Your Lab Inventory registration code',
      title: 'Verify your email',
      reason: 'Use this code to finish creating your Lab Inventory account.',
      otp,
    });

    return res.json({
      ok: true,
      message: 'Verification code sent to your email.',
      email,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/register/verify', async (req, res, next) => {
  const client = await pool.connect();

  try {
    const email = normalizeEmail(req.body.email);
    const otp = String(req.body.otp || '').trim();

    if (!email || !otp) {
      return res.status(400).json({ message: 'Email and verification code are required.' });
    }

    const record = await getValidOtp(email, 'register');
    await verifyOtpCode(record, otp);

    await client.query('BEGIN');

    const existing = await client.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows[0]) {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: 'This email is already registered.' });
    }

    const { rows } = await client.query(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, full_name, email, role, created_at`,
      [record.full_name, email, record.password_hash, record.role],
    );

    await client.query('UPDATE auth_otps SET consumed_at = NOW() WHERE id = $1', [record.id]);
    await client.query('COMMIT');

    const safeUser = publicUser(rows[0]);
    return res.status(201).json({ token: signToken(safeUser), user: safeUser });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
});

// Backward compatible endpoint for older frontend builds.
router.post('/register', async (req, res, next) => {
  try {
    const fullName = String(req.body.fullName || '').trim();
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || '');
    const role = allowedRoles.includes(req.body.role) ? req.body.role : 'Laboratory Staff';

    if (fullName.length < 2) {
      return res.status(400).json({ message: 'Please enter your complete name.' });
    }

    if (!email.includes('@')) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must have at least 6 characters.' });
    }

    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows[0]) {
      return res.status(409).json({ message: 'This email is already registered.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const otp = await createOtpRecord({
      email,
      purpose: 'register',
      fullName,
      passwordHash,
      role,
    });

    await sendOtpEmail({
      to: email,
      subject: 'Your Lab Inventory registration code',
      title: 'Verify your email',
      reason: 'Use this code to finish creating your Lab Inventory account.',
      otp,
    });

    return res.json({
      ok: true,
      message: 'Verification code sent to your email.',
      email,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/forgot-password/request-otp', async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body.email);

    if (!email.includes('@')) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    const { rows } = await pool.query(
      `SELECT id, full_name
       FROM users
       WHERE email = $1 AND is_active = TRUE`,
      [email],
    );

    // Security: do not reveal whether the email exists.
    if (!rows[0]) {
      return res.json({
        ok: true,
        message: 'If this email is registered, a reset code was sent.',
      });
    }

    const otp = await createOtpRecord({
      email,
      purpose: 'password_reset',
    });

    await sendOtpEmail({
      to: email,
      subject: 'Your Lab Inventory password reset code',
      title: 'Reset your password',
      reason: 'Use this code to reset your Lab Inventory password.',
      otp,
    });

    return res.json({
      ok: true,
      message: 'If this email is registered, a reset code was sent.',
    });
  } catch (err) {
    next(err);
  }
});

router.post('/forgot-password/reset', async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body.email);
    const otp = String(req.body.otp || '').trim();
    const newPassword = String(req.body.newPassword || '');

    if (!email || !otp || !newPassword) {
      return res.status(400).json({ message: 'Email, code, and new password are required.' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must have at least 6 characters.' });
    }

    const record = await getValidOtp(email, 'password_reset');
    await verifyOtpCode(record, otp);

    const passwordHash = await bcrypt.hash(newPassword, 12);
    const { rowCount } = await pool.query(
      `UPDATE users
       SET password_hash = $1,
           updated_at = NOW()
       WHERE email = $2
         AND is_active = TRUE`,
      [passwordHash, email],
    );

    await consumeOtp(record.id);

    if (!rowCount) {
      return res.status(404).json({ message: 'User account not found.' });
    }

    return res.json({ ok: true, message: 'Password has been reset. You can now login.' });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.json(req.user);
});

router.get('/users', requireAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, full_name, email, role, created_at
       FROM users
       WHERE is_active = TRUE
       ORDER BY full_name`,
    );
    res.json(rows.map(publicUser));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
