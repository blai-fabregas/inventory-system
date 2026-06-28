const express = require('express');
const { pool } = require('../db/pool');

const router = express.Router();

const transactionSelect = `
  SELECT
    t.id,
    t.item_id,
    i.name AS item_name,
    t.transaction_type,
    t.quantity_change,
    t.quantity_before,
    t.quantity_after,
    COALESCE(t.reason, '') AS reason,
    COALESCE(t.reference_no, '') AS reference_no,
    COALESCE(t.performed_by, '') AS performed_by,
    CASE WHEN t.transaction_type = 'stock_out' THEN COALESCE(t.performed_by, '') ELSE '' END AS released_by,
    CASE WHEN t.transaction_type = 'returned' THEN COALESCE(t.performed_by, '') ELSE '' END AS received_by,
    t.transaction_date
  FROM transactions t
  JOIN items i ON i.id = t.item_id
`;

router.get('/', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(`${transactionSelect} ORDER BY t.transaction_date DESC`);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.get('/item/:itemId', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `${transactionSelect} WHERE t.item_id = $1 ORDER BY t.transaction_date DESC`,
      [req.params.itemId],
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  const client = await pool.connect();
  try {
    const itemId = Number(req.body.item_id);
    const type = req.body.transaction_type;
    const qty = Math.max(1, Number(req.body.quantity_change || 0));
    const allowed = ['stock_in', 'stock_out', 'adjustment', 'damaged', 'returned'];

    if (!itemId || !allowed.includes(type)) {
      return res.status(400).json({ message: 'Valid item and transaction type are required.' });
    }

    await client.query('BEGIN');

    const itemResult = await client.query('SELECT id, quantity FROM items WHERE id = $1 FOR UPDATE', [itemId]);
    const item = itemResult.rows[0];
    if (!item) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Item not found.' });
    }

    const before = Number(item.quantity);
    let after = before;
    if (type === 'stock_in' || type === 'returned') after += qty;
    else if (type === 'adjustment') after = qty;
    else after -= qty;

    if (after < 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Quantity cannot go below 0.' });
    }

    await client.query(
      `INSERT INTO transactions (
        item_id, transaction_type, quantity_change, quantity_before, quantity_after,
        reason, reference_no, performed_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        itemId,
        type,
        qty,
        before,
        after,
        String(req.body.reason || ''),
        String(req.body.reference_no || ''),
        req.user.fullName,
      ],
    );

    await client.query('UPDATE items SET quantity = $1, updated_by = $2 WHERE id = $3', [after, req.user.fullName, itemId]);
    await client.query('COMMIT');
    res.status(201).json({ ok: true });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
});

module.exports = router;
