const express = require('express');
const { pool } = require('../db/pool');

const router = express.Router();

const PH_TIME_ZONE = 'Asia/Manila';

const roomSelect = `
  SELECT
    r.room_no,
    r.room_name,
    r.capacity,
    r.floor_label,
    b.id AS borrowing_id,
    b.student_name,
    b.student_number,
    b.section,
    COALESCE(b.borrowed_item_summary, b.borrowed_item, '') AS borrowed_item,
    b.borrowed_item_id,
    COALESCE(b.borrowed_quantity, 1) AS borrowed_quantity,
    COALESCE(b.borrowed_items, '[]'::json) AS borrowed_items,
    b.borrowed_at,
    b.expected_return_at,
    b.borrowed_by,
    b.notes,
    CASE WHEN b.id IS NULL THEN FALSE ELSE TRUE END AS is_occupied
  FROM lab_rooms r
  LEFT JOIN LATERAL (
    SELECT
      rb.*,
      COALESCE(
        (
          SELECT json_agg(
            json_build_object(
              'id', rbi.id,
              'item_id', rbi.item_id,
              'item_label', rbi.item_label,
              'quantity', rbi.quantity
            )
            ORDER BY rbi.id
          )
          FROM room_borrowing_items rbi
          WHERE rbi.room_borrowing_id = rb.id
        ),
        CASE
          WHEN rb.borrowed_item_id IS NOT NULL THEN json_build_array(
            json_build_object(
              'id', NULL,
              'item_id', rb.borrowed_item_id,
              'item_label', rb.borrowed_item,
              'quantity', COALESCE(rb.borrowed_quantity, 1)
            )
          )
          ELSE '[]'::json
        END
      ) AS borrowed_items,
      COALESCE(
        NULLIF((
          SELECT string_agg(
            rbi.item_label || CASE WHEN rbi.quantity > 1 THEN ' x' || rbi.quantity ELSE '' END,
            ', '
            ORDER BY rbi.id
          )
          FROM room_borrowing_items rbi
          WHERE rbi.room_borrowing_id = rb.id
        ), ''),
        rb.borrowed_item
      ) AS borrowed_item_summary
    FROM room_borrowings rb
    WHERE rb.room_no = r.room_no
      AND rb.returned_at IS NULL
    ORDER BY rb.borrowed_at DESC
    LIMIT 1
  ) b ON TRUE
`;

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
    const itemId = Number(entry.item_id || entry.borrowed_item_id || entry.id || 0);
    const quantity = Math.max(1, Number(entry.quantity || entry.borrowed_quantity || 1));
    if (!itemId) return;
    map.set(itemId, (map.get(itemId) || 0) + quantity);
  });

  const legacyItemId = Number(body.borrowed_item_id || body.item_id || 0) || null;
  if (!map.size && legacyItemId) {
    map.set(legacyItemId, Math.max(1, Number(body.borrowed_quantity || 1)));
  }

  return Array.from(map.entries()).map(([itemId, quantity]) => ({ itemId, quantity }));
}

async function takeInventoryItem(client, { itemId, quantity, roomNo, performedBy }) {
  if (!itemId) return null;

  const itemResult = await client.query(
    `SELECT id, name, item_code, pup_serial_no, quantity, unit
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
    [
      item.id,
      quantity,
      before,
      after,
      `Room ${roomNo} borrowing`,
      `ROOM-${roomNo}`,
      performedBy,
    ],
  );

  return item;
}

async function returnInventoryItem(client, { itemId, quantity, roomNo, performedBy }) {
  if (!itemId) return;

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
    [
      item.id,
      quantity,
      before,
      after,
      `Returned from room ${roomNo}`,
      `ROOM-${roomNo}`,
      performedBy,
    ],
  );
}

async function takeInventoryItems(client, { entries, roomNo, performedBy }) {
  const borrowedRows = [];

  for (const entry of entries) {
    const item = await takeInventoryItem(client, {
      itemId: entry.itemId,
      quantity: entry.quantity,
      roomNo,
      performedBy,
    });

    if (item) {
      borrowedRows.push({
        itemId: item.id,
        quantity: entry.quantity,
        itemLabel: buildItemLabel(item),
      });
    }
  }

  return borrowedRows;
}

async function insertBorrowedItemRows(client, borrowingId, items) {
  for (const item of items) {
    await client.query(
      `INSERT INTO room_borrowing_items (room_borrowing_id, item_id, item_label, quantity)
       VALUES ($1, $2, $3, $4)`,
      [borrowingId, item.itemId, item.itemLabel, item.quantity],
    );
  }
}

async function getBorrowedItemsForBorrowing(client, borrowingId) {
  const { rows } = await client.query(
    `SELECT item_id, item_label, quantity
     FROM room_borrowing_items
     WHERE room_borrowing_id = $1
     ORDER BY id`,
    [borrowingId],
  );

  return rows.map((row) => ({
    itemId: Number(row.item_id || 0),
    quantity: Math.max(1, Number(row.quantity || 1)),
    itemLabel: row.item_label,
  }));
}

async function returnBorrowedItemRows(client, { borrowing, roomNo, performedBy }) {
  const rows = await getBorrowedItemsForBorrowing(client, borrowing.id);

  if (rows.length) {
    for (const row of rows) {
      await returnInventoryItem(client, {
        itemId: row.itemId,
        quantity: row.quantity,
        roomNo,
        performedBy,
      });
    }
    return;
  }

  if (borrowing.borrowed_item_id) {
    await returnInventoryItem(client, {
      itemId: borrowing.borrowed_item_id,
      quantity: Math.max(1, Number(borrowing.borrowed_quantity || 1)),
      roomNo,
      performedBy,
    });
  }
}

router.get('/', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(`${roomSelect} ORDER BY r.room_no`);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.get('/history', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(`
      SELECT
        rb.id,
        rb.room_no,
        rb.student_name,
        rb.student_number,
        rb.section,
        COALESCE(
          NULLIF((
            SELECT string_agg(
              rbi.item_label || CASE WHEN rbi.quantity > 1 THEN ' x' || rbi.quantity ELSE '' END,
              ', '
              ORDER BY rbi.id
            )
            FROM room_borrowing_items rbi
            WHERE rbi.room_borrowing_id = rb.id
          ), ''),
          rb.borrowed_item
        ) AS borrowed_item,
        rb.borrowed_item_id,
        COALESCE(rb.borrowed_quantity, 1) AS borrowed_quantity,
        COALESCE((
          SELECT json_agg(
            json_build_object(
              'id', rbi.id,
              'item_id', rbi.item_id,
              'item_label', rbi.item_label,
              'quantity', rbi.quantity
            )
            ORDER BY rbi.id
          )
          FROM room_borrowing_items rbi
          WHERE rbi.room_borrowing_id = rb.id
        ), '[]'::json) AS borrowed_items,
        rb.borrowed_at,
        rb.expected_return_at,
        rb.returned_at,
        rb.borrowed_by,
        rb.returned_by,
        rb.notes
      FROM room_borrowings rb
      ORDER BY rb.borrowed_at DESC
      LIMIT 80
    `);

    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/:roomNo/borrow', async (req, res, next) => {
  const client = await pool.connect();

  try {
    const roomNo = normalizeText(req.params.roomNo);
    const studentName = normalizeText(req.body.student_name);
    const studentNumber = normalizeText(req.body.student_number);
    const section = normalizeText(req.body.section);
    const notes = normalizeText(req.body.notes);
    const expectedReturnAt = req.body.expected_return_at || null;
    const requestedItems = normalizeBorrowedItems(req.body);
    let borrowedItem = normalizeText(req.body.borrowed_item);

    if (!studentName) return res.status(400).json({ message: 'Student name is required.' });
    if (!studentNumber) return res.status(400).json({ message: 'Student number is required.' });
    if (!section) return res.status(400).json({ message: 'Section is required.' });
    if (!requestedItems.length && !borrowedItem) {
      return res.status(400).json({ message: 'Select at least one inventory item.' });
    }

    await client.query('BEGIN');
    await client.query(`SET LOCAL TIME ZONE '${PH_TIME_ZONE}'`);

    const room = await client.query('SELECT room_no FROM lab_rooms WHERE room_no = $1', [roomNo]);
    if (!room.rows[0]) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Room not found.' });
    }

    const active = await client.query(
      'SELECT id FROM room_borrowings WHERE room_no = $1 AND returned_at IS NULL LIMIT 1',
      [roomNo],
    );

    if (active.rows[0]) {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: `Room ${roomNo} is currently borrowed. Return it first.` });
    }

    const borrowedRows = await takeInventoryItems(client, {
      entries: requestedItems,
      roomNo,
      performedBy: req.user.fullName,
    });

    if (borrowedRows.length) {
      borrowedItem = borrowedRows
        .map((item) => `${item.itemLabel}${item.quantity > 1 ? ` x${item.quantity}` : ''}`)
        .join(', ');
    }

    const firstItem = borrowedRows[0] || null;
    const totalQuantity = borrowedRows.reduce((sum, item) => sum + item.quantity, 0) || 1;

    const insertResult = await client.query(
      `INSERT INTO room_borrowings (
        room_no,
        student_name,
        student_number,
        section,
        borrowed_item,
        borrowed_item_id,
        borrowed_quantity,
        expected_return_at,
        borrowed_by,
        notes
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::timestamptz, $9, $10)
      RETURNING id`,
      [
        roomNo,
        studentName,
        studentNumber,
        section,
        borrowedItem,
        firstItem ? firstItem.itemId : null,
        totalQuantity,
        expectedReturnAt,
        req.user.fullName,
        notes,
      ],
    );

    await insertBorrowedItemRows(client, insertResult.rows[0].id, borrowedRows);

    await client.query('COMMIT');
    res.status(201).json({ ok: true });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if (err.status) return res.status(err.status).json({ message: err.message });
    next(err);
  } finally {
    client.release();
  }
});

router.post('/:roomNo/return', async (req, res, next) => {
  const client = await pool.connect();

  try {
    const roomNo = normalizeText(req.params.roomNo);

    await client.query('BEGIN');
    await client.query(`SET LOCAL TIME ZONE '${PH_TIME_ZONE}'`);

    const borrowingResult = await client.query(
      `SELECT id, borrowed_item_id, COALESCE(borrowed_quantity, 1) AS borrowed_quantity
       FROM room_borrowings
       WHERE room_no = $1 AND returned_at IS NULL
       ORDER BY borrowed_at DESC
       LIMIT 1
       FOR UPDATE`,
      [roomNo],
    );

    const borrowing = borrowingResult.rows[0];
    if (!borrowing) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: `No active borrowing found for room ${roomNo}.` });
    }

    await returnBorrowedItemRows(client, {
      borrowing,
      roomNo,
      performedBy: req.user.fullName,
    });

    await client.query(
      `UPDATE room_borrowings
       SET returned_at = NOW(), returned_by = $1
       WHERE id = $2`,
      [req.user.fullName, borrowing.id],
    );

    await client.query('COMMIT');
    res.json({ ok: true });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
});

router.patch('/:roomNo/borrow', async (req, res, next) => {
  const client = await pool.connect();

  try {
    const roomNo = normalizeText(req.params.roomNo);
    const studentName = normalizeText(req.body.student_name);
    const studentNumber = normalizeText(req.body.student_number);
    const section = normalizeText(req.body.section);
    const notes = normalizeText(req.body.notes);
    const expectedReturnAt = req.body.expected_return_at || null;
    const requestedItems = normalizeBorrowedItems(req.body);
    let borrowedItem = normalizeText(req.body.borrowed_item);

    if (!studentName) return res.status(400).json({ message: 'Student name is required.' });
    if (!studentNumber) return res.status(400).json({ message: 'Student number is required.' });
    if (!section) return res.status(400).json({ message: 'Section is required.' });
    if (!requestedItems.length && !borrowedItem) {
      return res.status(400).json({ message: 'Select at least one inventory item.' });
    }

    await client.query('BEGIN');
    await client.query(`SET LOCAL TIME ZONE '${PH_TIME_ZONE}'`);

    const activeResult = await client.query(
      `SELECT id, borrowed_item_id, COALESCE(borrowed_quantity, 1) AS borrowed_quantity
       FROM room_borrowings
       WHERE room_no = $1 AND returned_at IS NULL
       ORDER BY borrowed_at DESC
       LIMIT 1
       FOR UPDATE`,
      [roomNo],
    );

    const active = activeResult.rows[0];
    if (!active) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: `No active borrowing found for room ${roomNo}.` });
    }

    await returnBorrowedItemRows(client, {
      borrowing: active,
      roomNo,
      performedBy: req.user.fullName,
    });

    await client.query('DELETE FROM room_borrowing_items WHERE room_borrowing_id = $1', [active.id]);

    const borrowedRows = await takeInventoryItems(client, {
      entries: requestedItems,
      roomNo,
      performedBy: req.user.fullName,
    });

    if (borrowedRows.length) {
      borrowedItem = borrowedRows
        .map((item) => `${item.itemLabel}${item.quantity > 1 ? ` x${item.quantity}` : ''}`)
        .join(', ');
    }

    const firstItem = borrowedRows[0] || null;
    const totalQuantity = borrowedRows.reduce((sum, item) => sum + item.quantity, 0) || 1;

    await insertBorrowedItemRows(client, active.id, borrowedRows);

    await client.query(
      `UPDATE room_borrowings
       SET student_name = $1,
           student_number = $2,
           section = $3,
           borrowed_item = $4,
           borrowed_item_id = $5,
           borrowed_quantity = $6,
           expected_return_at = $7::timestamptz,
           notes = $8
       WHERE id = $9`,
      [
        studentName,
        studentNumber,
        section,
        borrowedItem,
        firstItem ? firstItem.itemId : null,
        totalQuantity,
        expectedReturnAt,
        notes,
        active.id,
      ],
    );

    await client.query('COMMIT');
    res.json({ ok: true });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if (err.status) return res.status(err.status).json({ message: err.message });
    next(err);
  } finally {
    client.release();
  }
});

module.exports = router;
