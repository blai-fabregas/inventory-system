const jwt = require('jsonwebtoken');
const { pool } = require('../db/pool');

function signToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET || 'dev_secret_change_me',
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' },
  );
}

function publicUser(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    role: row.role,
    createdAt: row.created_at,
  };
}

async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;

    if (!token) {
      return res.status(401).json({ message: 'Missing authentication token.' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'dev_secret_change_me');
    const { rows } = await pool.query(
      'SELECT id, full_name, email, role, created_at FROM users WHERE id = $1 AND is_active = TRUE',
      [decoded.sub],
    );

    if (!rows[0]) {
      return res.status(401).json({ message: 'User account is inactive or no longer exists.' });
    }

    req.user = publicUser(rows[0]);
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired session. Please login again.' });
  }
}

module.exports = { requireAuth, signToken, publicUser };
