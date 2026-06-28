require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const { pool } = require('./db/pool');
const { ensureCoreTables, ensureDefaultAdmin, ensureRoomBorrowingTables, ensureAuthOtpTables, ensurePenaltyTables, ensureEquipmentBorrowingTables } = require('./db/bootstrap');
const { requireAuth } = require('./middleware/auth');

const authRoutes = require('./routes/auth');
const itemRoutes = require('./routes/items');
const categoryRoutes = require('./routes/categories');
const transactionRoutes = require('./routes/transactions');
const reportRoutes = require('./routes/reports');
const roomRoutes = require('./routes/rooms');
const penaltyRoutes = require('./routes/penalties');
const equipmentBorrowingRoutes = require('./routes/equipmentBorrowings');

const app = express();
const PORT = Number(process.env.PORT || 5000);

app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '2mb' }));
app.use(morgan('dev'));
app.use('/api/rooms', requireAuth, roomRoutes);

app.get('/api/health', async (_req, res) => {
  const db = await pool.query('SELECT NOW() AS now');
  res.json({ ok: true, service: 'Lab Inventory API', databaseTime: db.rows[0].now });
});

app.use('/api/auth', authRoutes);
app.use('/api/items', requireAuth, itemRoutes);
app.use('/api/categories', requireAuth, categoryRoutes);
app.use('/api/transactions', requireAuth, transactionRoutes);
app.use('/api/reports', requireAuth, reportRoutes);
app.use('/api/penalties', requireAuth, penaltyRoutes);
app.use('/api/equipment-borrowings', requireAuth, equipmentBorrowingRoutes);

app.use((req, res) => {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({
    message: err.message || 'Server error.',
    detail: process.env.NODE_ENV === 'development' ? err.detail : undefined,
  });
});

async function start() {
  try {
    await pool.query('SELECT 1');
    await ensureCoreTables();
    await ensureDefaultAdmin();
    await ensureRoomBorrowingTables();
    await ensureAuthOtpTables();
    await ensurePenaltyTables();
    await ensureEquipmentBorrowingTables();
    app.listen(PORT, () => {
      console.log(`Lab Inventory API running at http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Unable to start backend. Check PostgreSQL and .env settings.');
    console.error(err);
    process.exit(1);
  }
}

start();
