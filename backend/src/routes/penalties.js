const express = require('express');
const { pool } = require('../db/pool');

const router = express.Router();

function isAdministrator(user) {
  return user?.role === 'Administrator';
}

function sanitizePenaltyInput(body) {
  const section = String(body.section || '').trim();
  const warningCount = Number(body.warning_count || 1);
  const penalty = String(body.penalty || '').trim();

  if (!section) {
    const error = new Error('Section is required.');
    error.status = 400;
    throw error;
  }

  if (!Number.isInteger(warningCount) || warningCount < 1) {
    const error = new Error('Warning number must be 1 or higher.');
    error.status = 400;
    throw error;
  }

  if (!penalty) {
    const error = new Error('Penalty details are required.');
    error.status = 400;
    throw error;
  }

  return { section, warningCount, penalty };
}

router.get('/', async (req, res, next) => {
  try {
    const includeArchived = String(req.query.includeArchived || '').toLowerCase() === 'true';
    const whereClause = includeArchived ? '' : "WHERE status <> 'archived'";

    const { rows } = await pool.query(
      `SELECT
         id,
         section,
         warning_count,
         penalty,
         status,
         created_by_name,
         updated_by_name,
         settled_by_name,
         archived_by_name,
         created_at,
         updated_at,
         settled_at,
         archived_at
       FROM penalties
       ${whereClause}
       ORDER BY created_at DESC, id DESC`,
    );

    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    if (!isAdministrator(req.user)) {
      return res.status(403).json({ message: 'Only the Lab Administrator can add penalty records.' });
    }

    const { section, warningCount, penalty } = sanitizePenaltyInput(req.body);

    const { rows } = await pool.query(
      `INSERT INTO penalties (
         section,
         warning_count,
         penalty,
         status,
         created_by_user_id,
         created_by_name
       ) VALUES ($1, $2, $3, 'active', $4, $5)
       RETURNING
         id,
         section,
         warning_count,
         penalty,
         status,
         created_by_name,
         updated_by_name,
         settled_by_name,
         archived_by_name,
         created_at,
         updated_at,
         settled_at,
         archived_at`,
      [section, warningCount, penalty, req.user.id, req.user.fullName],
    );

    return res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    if (!isAdministrator(req.user)) {
      return res.status(403).json({ message: 'Only the Lab Administrator can edit penalty records.' });
    }

    const id = Number(req.params.id);
    const { section, warningCount, penalty } = sanitizePenaltyInput(req.body);

    const { rows } = await pool.query(
      `UPDATE penalties
       SET section = $1,
           warning_count = $2,
           penalty = $3,
           updated_by_name = $4,
           updated_at = NOW()
       WHERE id = $5
         AND status <> 'archived'
       RETURNING
         id,
         section,
         warning_count,
         penalty,
         status,
         created_by_name,
         updated_by_name,
         settled_by_name,
         archived_by_name,
         created_at,
         updated_at,
         settled_at,
         archived_at`,
      [section, warningCount, penalty, req.user.fullName, id],
    );

    if (!rows[0]) return res.status(404).json({ message: 'Penalty record not found.' });
    return res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/settle', async (req, res, next) => {
  try {
    if (!isAdministrator(req.user)) {
      return res.status(403).json({ message: 'Only the Lab Administrator can settle penalty records.' });
    }

    const id = Number(req.params.id);
    const { rows } = await pool.query(
      `UPDATE penalties
       SET status = 'settled',
           settled_by_name = $1,
           settled_at = NOW(),
           updated_by_name = $1,
           updated_at = NOW()
       WHERE id = $2
         AND status <> 'archived'
       RETURNING
         id,
         section,
         warning_count,
         penalty,
         status,
         created_by_name,
         updated_by_name,
         settled_by_name,
         archived_by_name,
         created_at,
         updated_at,
         settled_at,
         archived_at`,
      [req.user.fullName, id],
    );

    if (!rows[0]) return res.status(404).json({ message: 'Penalty record not found.' });
    return res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/archive', async (req, res, next) => {
  try {
    if (!isAdministrator(req.user)) {
      return res.status(403).json({ message: 'Only the Lab Administrator can archive penalty records.' });
    }

    const id = Number(req.params.id);
    const { rows } = await pool.query(
      `UPDATE penalties
       SET status = 'archived',
           archived_by_name = $1,
           archived_at = NOW(),
           updated_by_name = $1,
           updated_at = NOW()
       WHERE id = $2
       RETURNING
         id,
         section,
         warning_count,
         penalty,
         status,
         created_by_name,
         updated_by_name,
         settled_by_name,
         archived_by_name,
         created_at,
         updated_at,
         settled_at,
         archived_at`,
      [req.user.fullName, id],
    );

    if (!rows[0]) return res.status(404).json({ message: 'Penalty record not found.' });
    return res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
