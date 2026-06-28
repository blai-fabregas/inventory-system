const express = require('express');
const { pool } = require('../db/pool');

const router = express.Router();

const itemSelect = `
  SELECT
    i.id,
    i.item_code,
    COALESCE(i.pup_serial_no, '') AS pup_serial_no,
    i.inventory_no,
    i.name,
    COALESCE(i.category_id, 0) AS category_id,
    COALESCE(c.name, 'Uncategorized') AS category_name,
    COALESCE(i.description, '') AS description,
    i.quantity,
    COALESCE(i.unit, 'pcs') AS unit,
    COALESCE(i.low_stock_threshold, 0) AS low_stock_threshold,
    COALESCE(i.location, '') AS location,
    COALESCE(i.lab_room, '') AS lab_room,
    COALESCE(i.equipment_condition, '') AS equipment_condition,
    COALESCE(i.remarks, '') AS remarks,
    COALESCE(i.source_sheet, '') AS source_sheet,
    i.status,
    i.created_at,
    i.updated_at,
    COALESCE(i.created_by, '') AS created_by,
    COALESCE(i.updated_by, '') AS updated_by
  FROM items i
  LEFT JOIN categories c ON c.id = i.category_id
`;

function cleanItemPayload(body, userName) {
  const categoryId = Number(body.category_id || 0) > 0 ? Number(body.category_id) : null;
  const itemCode = String(body.item_code || body.pup_serial_no || `ITEM-${Date.now()}`).trim();

  return {
    item_code: itemCode,
    pup_serial_no: String(body.pup_serial_no || itemCode).trim(),
    inventory_no: body.inventory_no === undefined || body.inventory_no === null ? null : String(body.inventory_no),
    name: String(body.name || '').trim(),
    category_id: categoryId,
    description: String(body.description || body.remarks || ''),
    quantity: Math.max(0, Number(body.quantity || 0)),
    unit: String(body.unit || 'pcs'),
    low_stock_threshold: Math.max(0, Number(body.low_stock_threshold || 0)),
    location: String(body.location || ''),
    lab_room: String(body.lab_room || ''),
    equipment_condition: String(body.equipment_condition || 'WORKING'),
    remarks: String(body.remarks || ''),
    source_sheet: String(body.source_sheet || 'Manual Entry'),
    status: ['active', 'archived', 'damaged'].includes(body.status) ? body.status : 'active',
    userName,
  };
}

router.get('/low-stock', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(`
      ${itemSelect}
      WHERE i.status <> 'archived'
        AND (
          i.status = 'damaged'
          OR LOWER(COALESCE(i.equipment_condition, '')) LIKE '%defective%'
          OR LOWER(COALESCE(i.equipment_condition, '')) LIKE '%not working%'
          OR LOWER(COALESCE(i.equipment_condition, '')) LIKE '%untested%'
          OR (i.low_stock_threshold > 0 AND i.quantity <= i.low_stock_threshold)
        )
      ORDER BY i.location, i.name, i.id
    `);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const values = [];
    const where = [];

    if (req.query.status) {
      values.push(req.query.status);
      where.push(`i.status = $${values.length}`);
    }

    if (req.query.category) {
      values.push(Number(req.query.category));
      where.push(`i.category_id = $${values.length}`);
    }

    if (req.query.search) {
      values.push(`%${String(req.query.search).toLowerCase()}%`);
      where.push(`(
        LOWER(COALESCE(i.item_code, '')) LIKE $${values.length}
        OR LOWER(COALESCE(i.pup_serial_no, '')) LIKE $${values.length}
        OR LOWER(COALESCE(i.name, '')) LIKE $${values.length}
        OR LOWER(COALESCE(c.name, '')) LIKE $${values.length}
        OR LOWER(COALESCE(i.location, '')) LIKE $${values.length}
        OR LOWER(COALESCE(i.lab_room, '')) LIKE $${values.length}
        OR LOWER(COALESCE(i.equipment_condition, '')) LIKE $${values.length}
        OR LOWER(COALESCE(i.remarks, '')) LIKE $${values.length}
        OR LOWER(COALESCE(i.source_sheet, '')) LIKE $${values.length}
      )`);
    }

    const sql = `
      ${itemSelect}
      ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY i.name, i.id
    `;

    const { rows } = await pool.query(sql, values);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const { rows } = await pool.query(`${itemSelect} WHERE i.id = $1`, [req.params.id]);
    if (!rows[0]) return res.status(404).json({ message: 'Item not found.' });
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const item = cleanItemPayload(req.body, req.user.fullName);
    if (!item.name) return res.status(400).json({ message: 'Item name is required.' });

    const { rows } = await pool.query(
      `INSERT INTO items (
        item_code, pup_serial_no, inventory_no, name, category_id, description,
        quantity, unit, low_stock_threshold, location, lab_room, equipment_condition,
        remarks, source_sheet, status, created_by
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10, $11, $12,
        $13, $14, $15, $16
      ) RETURNING id`,
      [
        item.item_code,
        item.pup_serial_no,
        item.inventory_no,
        item.name,
        item.category_id,
        item.description,
        item.quantity,
        item.unit,
        item.low_stock_threshold,
        item.location,
        item.lab_room,
        item.equipment_condition,
        item.remarks,
        item.source_sheet,
        item.status,
        item.userName,
      ],
    );

    res.status(201).json({ id: rows[0].id });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const item = cleanItemPayload(req.body, req.user.fullName);
    if (!item.name) return res.status(400).json({ message: 'Item name is required.' });

    const { rowCount } = await pool.query(
      `UPDATE items SET
        item_code = $1,
        pup_serial_no = $2,
        inventory_no = $3,
        name = $4,
        category_id = $5,
        description = $6,
        quantity = $7,
        unit = $8,
        low_stock_threshold = $9,
        location = $10,
        lab_room = $11,
        equipment_condition = $12,
        remarks = $13,
        source_sheet = $14,
        status = $15,
        updated_by = $16
       WHERE id = $17`,
      [
        item.item_code,
        item.pup_serial_no,
        item.inventory_no,
        item.name,
        item.category_id,
        item.description,
        item.quantity,
        item.unit,
        item.low_stock_threshold,
        item.location,
        item.lab_room,
        item.equipment_condition,
        item.remarks,
        item.source_sheet,
        item.status,
        item.userName,
        req.params.id,
      ],
    );

    if (!rowCount) return res.status(404).json({ message: 'Item not found.' });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/archive', async (req, res, next) => {
  try {
    const { rowCount } = await pool.query(
      `UPDATE items SET status = 'archived', updated_by = $1 WHERE id = $2`,
      [req.user.fullName, req.params.id],
    );
    if (!rowCount) return res.status(404).json({ message: 'Item not found.' });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
