const express = require('express');
const { pool } = require('../db/pool');

const router = express.Router();

router.get('/', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, name, COALESCE(description, '') AS description, created_at
       FROM categories
       ORDER BY name`,
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const description = String(req.body.description || '').trim();
    if (!name) return res.status(400).json({ message: 'Category name is required.' });

    await pool.query(
      `INSERT INTO categories (name, description)
       VALUES ($1, $2)`,
      [name, description],
    );
    res.status(201).json({ ok: true });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ message: 'Category already exists.' });
    next(err);
  }
});

module.exports = router;
