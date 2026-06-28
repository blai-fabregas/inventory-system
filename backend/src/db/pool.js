const { Pool } = require('pg');
require('dotenv').config();

let activePool = null;
let activeLabel = null;

function unique(values) {
  return [...new Set(values.filter((value) => value !== undefined && value !== null && String(value).trim() !== '').map(String))];
}

function buildConnectionString({ host, port, database, user, password }) {
  const encodedUser = encodeURIComponent(user);
  const encodedPassword = encodeURIComponent(password);
  return `postgresql://${encodedUser}:${encodedPassword}@${host}:${port}/${database}`;
}

function candidateConfigs() {
  const host = process.env.PGHOST || '127.0.0.1';
  const database = process.env.PGDATABASE || 'lab_inventory_db';
  const user = process.env.PGUSER || 'postgres';

  const ports = unique([process.env.PGPORT, '5433', '5432']);
  const passwords = unique([
    process.env.PGPASSWORD,
    'CPELAB',
    '050912',
    'postgres',
    'admin123',
  ]);

  const candidates = [];

  if (process.env.DATABASE_URL) {
    candidates.push({
      label: 'DATABASE_URL from .env',
      config: { connectionString: process.env.DATABASE_URL },
    });
  }

  for (const port of ports) {
    for (const password of passwords) {
      candidates.push({
        label: `${user}@${host}:${port}/${database}`,
        config: {
          host,
          port: Number(port),
          database,
          user,
          password,
        },
      });
    }
  }

  return candidates;
}

function postgresMaintenanceConfig(config) {
  if (config.connectionString) {
    const url = new URL(config.connectionString);
    url.pathname = '/postgres';
    return { connectionString: url.toString() };
  }

  return {
    ...config,
    database: 'postgres',
  };
}

async function ensureDatabaseExists(config) {
  const targetDatabase = config.database || process.env.PGDATABASE || 'lab_inventory_db';
  const maintenance = new Pool(postgresMaintenanceConfig(config));

  try {
    const exists = await maintenance.query('SELECT 1 FROM pg_database WHERE datname = $1', [targetDatabase]);

    if (exists.rowCount === 0) {
      await maintenance.query(`CREATE DATABASE "${targetDatabase.replace(/"/g, '""')}"`);
      console.log(`Created PostgreSQL database: ${targetDatabase}`);
    }
  } finally {
    await maintenance.end().catch(() => {});
  }
}

async function createWorkingPool() {
  const attempts = [];

  for (const candidate of candidateConfigs()) {
    const testPool = new Pool(candidate.config);

    try {
      await testPool.query('SELECT 1');
      activeLabel = candidate.label;
      console.log(`Connected to PostgreSQL using: ${candidate.label}`);
      return testPool;
    } catch (err) {
      await testPool.end().catch(() => {});
      attempts.push(`${candidate.label} -> ${err.code || err.message}`);

      if (err.code === '3D000' && !candidate.config.connectionString) {
        try {
          await ensureDatabaseExists(candidate.config);
          const retryPool = new Pool(candidate.config);
          await retryPool.query('SELECT 1');
          activeLabel = candidate.label;
          console.log(`Connected to PostgreSQL using: ${candidate.label}`);
          return retryPool;
        } catch (retryErr) {
          attempts.push(`${candidate.label} after DB create -> ${retryErr.code || retryErr.message}`);
        }
      }
    }
  }

  const error = new Error(
    [
      'Could not connect to PostgreSQL using the available settings.',
      '',
      'Tried:',
      ...attempts.map((attempt) => `- ${attempt}`),
      '',
      'Fix: open backend/.env and set the real PGPORT and PGPASSWORD for your local PostgreSQL postgres user.',
      'Common examples:',
      'PGPORT=5433 with PGPASSWORD=050912',
      'PGPORT=5432 with PGPASSWORD=CPELAB',
    ].join('\n'),
  );
  error.attempts = attempts;
  throw error;
}

async function getPool() {
  if (!activePool) {
    activePool = await createWorkingPool();

    activePool.on('error', (err) => {
      console.error('Unexpected PostgreSQL pool error:', err);
    });
  }

  return activePool;
}

const pool = {
  async query(text, params) {
    const currentPool = await getPool();
    return currentPool.query(text, params);
  },

  async connect() {
    const currentPool = await getPool();
    return currentPool.connect();
  },

  async end() {
    if (activePool) {
      await activePool.end();
      activePool = null;
      activeLabel = null;
    }
  },

  get activeLabel() {
    return activeLabel;
  },
};

module.exports = { pool };
