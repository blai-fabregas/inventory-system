const express = require('express');
const { pool } = require('../db/pool');

const router = express.Router();
const PH_TIME_ZONE = 'Asia/Manila';

function normalizeText(value) {
  return String(value || '').trim();
}

function buildItemLabel(item) {
  const code = item.pup_serial_no || item.item_code || `Item #${item.id}`;
  return `${item.name} (${code})`;
}

function normalizeBorrowedItems(body) {
  const rawItems = Array.isArray(body.borrowed_items) ? body.borrowed_items : [];
  const map = new Map();

  rawItems.forEach((entry) => {
    const itemId = Number(entry.item_id || entry.id || 0);
    const quantity = Math.max(1, Number(entry.quantity || 1));
    if (!itemId) return;
    map.set(itemId, (map.get(itemId) || 0) + quantity);
  });

  return Array.from(map.entries()).map(([itemId, quantity]) => ({ itemId, quantity }));
}

const borrowingSelect = `
  SELECT
    eb.id,
    eb.student_name,
    eb.student_number,
    eb.section,
    eb.borrowed_at,
    eb.returned_at,
    eb.borrowed_by,
    eb.returned_by,
    eb.notes,
    eb.return_notes,
    eb.status,
    COALESCE((
      SELECT json_agg(
        json_build_object(
          'id', ebi.id,
          'item_id', ebi.item_id,
          'item_label', ebi.item_label,
          'quantity', ebi.quantity
        ) ORDER BY ebi.id
      )
      FROM equipment_borrowing_items ebi
      WHERE ebi.equipment_borrowing_id = eb.id
    ), '[]'::json) AS borrowed_items,
    COALESCE(NULLIF((
      SELECT string_agg(
        ebi.item_label || CASE WHEN ebi.quantity > 1 THEN ' x' || ebi.quantity ELSE '' END,
        ', '
        ORDER BY ebi.id
      )
      FROM equipment_borrowing_items ebi
      WHERE ebi.equipment_borrowing_id = eb.id
    ), ''), 'No items') AS borrowed_item
  FROM equipment_borrowings eb
`;

async function takeInventoryItem(client, { itemId, quantity, performedBy, referenceNo }) {
  const itemResult = await client.query(
    `SELECT id, name, item_code, pup_serial_no, quantity
     FROM items
     WHERE id = $1 AND status <> 'archived'
     FOR UPDATE`,
    [itemId],
  );

  const item = itemResult.rows[0];
  if (!item) {
    const error = new Error('Selected inventory item was not found.');
    error.status = 404;
    throw error;
  }

  const before = Number(item.quantity || 0);
  const after = before - quantity;

  if (after < 0) {
    const error = new Error(`Not enough available stock for ${item.name}. Available: ${before}.`);
    error.status = 400;
    throw error;
  }

  await client.query(
    `UPDATE items
     SET quantity = $1, updated_by = $2, updated_at = CURRENT_TIMESTAMP
     WHERE id = $3`,
    [after, performedBy, item.id],
  );

  await client.query(
    `INSERT INTO transactions (
      item_id, transaction_type, quantity_change, quantity_before, quantity_after,
      reason, reference_no, performed_by
    ) VALUES ($1, 'stock_out', $2, $3, $4, $5, $6, $7)`,
    [item.id, quantity, before, after, 'Dashboard item borrowing', referenceNo, performedBy],
  );

  return item;
}

async function returnInventoryItem(client, { itemId, quantity, performedBy, referenceNo }) {
  const itemResult = await client.query(
    `SELECT id, name, quantity
     FROM items
     WHERE id = $1
     FOR UPDATE`,
    [itemId],
  );

  const item = itemResult.rows[0];
  if (!item) return;

  const before = Number(item.quantity || 0);
  const after = before + quantity;

  await client.query(
    `UPDATE items
     SET quantity = $1, updated_by = $2, updated_at = CURRENT_TIMESTAMP
     WHERE id = $3`,
    [after, performedBy, item.id],
  );

  await client.query(
    `INSERT INTO transactions (
      item_id, transaction_type, quantity_change, quantity_before, quantity_after,
      reason, reference_no, performed_by
    ) VALUES ($1, 'returned', $2, $3, $4, $5, $6, $7)`,
    [item.id, quantity, before, after, 'Dashboard item return', referenceNo, performedBy],
  );
}

router.get('/', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(`${borrowingSelect} ORDER BY eb.borrowed_at DESC, eb.id DESC LIMIT 120`);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.get('/active', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `${borrowingSelect} WHERE eb.returned_at IS NULL AND eb.status = 'borrowed' ORDER BY eb.borrowed_at DESC, eb.id DESC`,
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/borrow', async (req, res, next) => {
  const client = await pool.connect();

  try {
    const studentName = normalizeText(req.body.student_name);
    const studentNumber = normalizeText(req.body.student_number);
    const section = normalizeText(req.body.section);
    const notes = normalizeText(req.body.notes);
    const requestedItems = normalizeBorrowedItems(req.body);

    if (!studentName) return res.status(400).json({ message: 'Student name is required.' });
    if (!studentNumber) return res.status(400).json({ message: 'Student number is required.' });
    if (!section) return res.status(400).json({ message: 'Section is required.' });
    if (!requestedItems.length) return res.status(400).json({ message: 'Select at least one inventory item.' });

    await client.query('BEGIN');
    await client.query(`SET LOCAL TIME ZONE '${PH_TIME_ZONE}'`);

    const { rows } = await client.query(
      `INSERT INTO equipment_borrowings (
        student_name, student_number, section, borrowed_by, notes
      ) VALUES ($1, $2, $3, $4, $5)
      RETURNING id`,
      [studentName, studentNumber, section, req.user.fullName, notes],
    );

    const borrowingId = rows[0].id;
    const referenceNo = `ITEM-BORROW-${borrowingId}`;

    for (const entry of requestedItems) {
      const item = await takeInventoryItem(client, {
        itemId: entry.itemId,
        quantity: entry.quantity,
        performedBy: req.user.fullName,
        referenceNo,
      });

      await client.query(
        `INSERT INTO equipment_borrowing_items (
          equipment_borrowing_id, item_id, item_label, quantity
        ) VALUES ($1, $2, $3, $4)`,
        [borrowingId, item.id, buildItemLabel(item), entry.quantity],
      );
    }

    await client.query('COMMIT');
    return res.status(201).json({ ok: true, id: borrowingId });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
});

router.patch('/:id/return', async (req, res, next) => {
  const client = await pool.connect();

  try {
    const borrowingId = Number(req.params.id);
    const returnedAt = req.body.returned_at || null;
    const returnNotes = normalizeText(req.body.return_notes);

    if (!borrowingId) return res.status(400).json({ message: 'Valid borrowing record is required.' });
    if (!returnedAt) return res.status(400).json({ message: 'Return time is required.' });

    await client.query('BEGIN');
    await client.query(`SET LOCAL TIME ZONE '${PH_TIME_ZONE}'`);

    const borrowingResult = await client.query(
      `SELECT id, returned_at
       FROM equipment_borrowings
       WHERE id = $1
       FOR UPDATE`,
      [borrowingId],
    );

    const borrowing = borrowingResult.rows[0];
    if (!borrowing) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Borrowing record not found.' });
    }

    if (borrowing.returned_at) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'This borrowing record has already been returned.' });
    }

    const itemRows = await client.query(
      `SELECT item_id, quantity
       FROM equipment_borrowing_items
       WHERE equipment_borrowing_id = $1
       ORDER BY id`,
      [borrowingId],
    );

    const referenceNo = `ITEM-BORROW-${borrowingId}`;
    for (const row of itemRows.rows) {
      await returnInventoryItem(client, {
        itemId: row.item_id,
        quantity: Math.max(1, Number(row.quantity || 1)),
        performedBy: req.user.fullName,
        referenceNo,
      });
    }

    await client.query(
      `UPDATE equipment_borrowings
       SET returned_at = $1,
           returned_by = $2,
           return_notes = $3,
           status = 'returned'
       WHERE id = $4`,
      [returnedAt, req.user.fullName, returnNotes, borrowingId],
    );

    await client.query('COMMIT');
    return res.json({ ok: true });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
});

module.exports = router;
