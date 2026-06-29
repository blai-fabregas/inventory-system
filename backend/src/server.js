require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const { pool } = require('./db/pool');
const {
  ensureCoreTables,
  ensureDefaultAdmin,
  ensureRoomBorrowingTables,
  ensureAuthOtpTables,
  ensurePenaltyTables,
  ensureEquipmentBorrowingTables,
} = require('./db/bootstrap');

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

/*
  CORS FIX:
  This allows your deployed Vercel frontend to access your Render backend.
  It also allows localhost for local development.
*/
const allowedOrigins = [
  process.env.FRONTEND_ORIGIN,
  ...(process.env.FRONTEND_ORIGINS
    ? process.env.FRONTEND_ORIGINS.split(',').map((origin) => origin.trim())
    : []),
  'http://localhost:5173',
  'http://localhost:3000',
].filter(Boolean);

const corsOptions = {
  origin(origin, callback) {
    // Allow tools like Postman, PowerShell, and Render health checks
    if (!origin) {
      return callback(null, true);
    }

    // Allow exact origins from environment variables
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    // Allow Vercel preview/production links
    if (origin.endsWith('.vercel.app')) {
      return callback(null, true);
    }

    console.error(`CORS blocked origin: ${origin}`);
    return callback(new Error(`CORS blocked origin: ${origin}`));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
  optionsSuccessStatus: 204,
};

app.use(helmet());
app.use(cors(corsOptions));
app.options(/.*/, cors(corsOptions));

app.use(express.json({ limit: '2mb' }));
app.use(morgan('dev'));

// Root route so Render will not show 404 on "/"
app.get('/', (_req, res) => {
  res.json({
    ok: true,
    service: 'Lab Inventory API',
    health: '/api/health',
  });
});

app.get('/api/health', async (_req, res, next) => {
  try {
    const db = await pool.query('SELECT NOW() AS now');
    res.json({
      ok: true,
      service: 'Lab Inventory API',
      databaseTime: db.rows[0].now,
    });
  } catch (err) {
    next(err);
  }
});

// Public routes
app.use('/api/auth', authRoutes);

// Protected routes
app.use('/api/rooms', requireAuth, roomRoutes);
app.use('/api/items', requireAuth, itemRoutes);
app.use('/api/categories', requireAuth, categoryRoutes);
app.use('/api/transactions', requireAuth, transactionRoutes);
app.use('/api/reports', requireAuth, reportRoutes);
app.use('/api/penalties', requireAuth, penaltyRoutes);
app.use('/api/equipment-borrowings', requireAuth, equipmentBorrowingRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// Error handler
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
      console.log('Allowed CORS origins:', allowedOrigins);
    });
  } catch (err) {
    console.error('Unable to start backend. Check PostgreSQL and .env settings.');
    console.error(err);
    process.exit(1);
  }
}

start();