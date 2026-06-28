const express = require('express');
const { pool } = require('../db/pool');

const router = express.Router();

router.get('/summary', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT
        COALESCE(c.name, 'Uncategorized') AS category,
        COUNT(i.id)::int AS total_items,
        COALESCE(SUM(i.quantity), 0)::int AS total_quantity,
        COUNT(CASE WHEN (
          i.status = 'damaged'
          OR LOWER(COALESCE(i.equipment_condition, '')) LIKE '%defective%'
          OR LOWER(COALESCE(i.equipment_condition, '')) LIKE '%not working%'
          OR LOWER(COALESCE(i.equipment_condition, '')) LIKE '%untested%'
          OR (i.low_stock_threshold > 0 AND i.quantity <= i.low_stock_threshold)
        ) THEN 1 END)::int AS low_stock_count
       FROM items i
       LEFT JOIN categories c ON c.id = i.category_id
       WHERE i.status <> 'archived'
       GROUP BY COALESCE(c.name, 'Uncategorized')
       ORDER BY category`,
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
