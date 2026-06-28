const bcrypt = require('bcryptjs');
const { pool } = require('./pool');


async function ensureCoreTables() {
  await pool.query(`
    CREATE EXTENSION IF NOT EXISTS "pgcrypto";

    CREATE TABLE IF NOT EXISTS categories (
      id SERIAL PRIMARY KEY,
      name VARCHAR(100) NOT NULL UNIQUE,
      description TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      full_name VARCHAR(200) NOT NULL,
      email VARCHAR(180) NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role VARCHAR(50) DEFAULT 'Laboratory Staff',
      is_active BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    ALTER TABLE users ADD COLUMN IF NOT EXISTS full_name VARCHAR(200);
    ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR(180);
    ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(50) DEFAULT 'Laboratory Staff';
    ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
    ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_unique ON users(email);
    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

    CREATE TABLE IF NOT EXISTS items (
      id SERIAL PRIMARY KEY,
      item_code VARCHAR(120) NOT NULL,
      pup_serial_no VARCHAR(120),
      inventory_no VARCHAR(50),
      name VARCHAR(250) NOT NULL,
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      description TEXT,
      quantity INTEGER NOT NULL DEFAULT 0,
      unit VARCHAR(50) DEFAULT 'pcs',
      low_stock_threshold INTEGER DEFAULT 0,
      location VARCHAR(150),
      lab_room VARCHAR(50),
      equipment_condition VARCHAR(80) DEFAULT 'WORKING',
      remarks TEXT,
      source_sheet VARCHAR(120) DEFAULT 'Manual Entry',
      status VARCHAR(20) DEFAULT 'active',
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW(),
      created_by VARCHAR(100),
      updated_by VARCHAR(100)
    );

    ALTER TABLE items ADD COLUMN IF NOT EXISTS item_code VARCHAR(120);
    ALTER TABLE items ADD COLUMN IF NOT EXISTS pup_serial_no VARCHAR(120);
    ALTER TABLE items ADD COLUMN IF NOT EXISTS inventory_no VARCHAR(50);
    ALTER TABLE items ADD COLUMN IF NOT EXISTS name VARCHAR(250);
    ALTER TABLE items ADD COLUMN IF NOT EXISTS category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL;
    ALTER TABLE items ADD COLUMN IF NOT EXISTS description TEXT;
    ALTER TABLE items ADD COLUMN IF NOT EXISTS quantity INTEGER DEFAULT 0;
    ALTER TABLE items ADD COLUMN IF NOT EXISTS unit VARCHAR(50) DEFAULT 'pcs';
    ALTER TABLE items ADD COLUMN IF NOT EXISTS low_stock_threshold INTEGER DEFAULT 0;
    ALTER TABLE items ADD COLUMN IF NOT EXISTS location VARCHAR(150);
    ALTER TABLE items ADD COLUMN IF NOT EXISTS lab_room VARCHAR(50);
    ALTER TABLE items ADD COLUMN IF NOT EXISTS equipment_condition VARCHAR(80) DEFAULT 'WORKING';
    ALTER TABLE items ADD COLUMN IF NOT EXISTS remarks TEXT;
    ALTER TABLE items ADD COLUMN IF NOT EXISTS source_sheet VARCHAR(120) DEFAULT 'Manual Entry';
    ALTER TABLE items ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'active';
    ALTER TABLE items ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
    ALTER TABLE items ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();
    ALTER TABLE items ADD COLUMN IF NOT EXISTS created_by VARCHAR(100);
    ALTER TABLE items ADD COLUMN IF NOT EXISTS updated_by VARCHAR(100);

    UPDATE items SET item_code = COALESCE(NULLIF(item_code, ''), pup_serial_no, 'ITEM-' || id::text) WHERE item_code IS NULL OR item_code = '';
    UPDATE items SET name = COALESCE(NULLIF(name, ''), 'Unnamed Item') WHERE name IS NULL OR name = '';
    UPDATE items SET quantity = COALESCE(quantity, 0) WHERE quantity IS NULL;
    UPDATE items SET status = COALESCE(NULLIF(status, ''), 'active') WHERE status IS NULL OR status = '';

    CREATE INDEX IF NOT EXISTS idx_items_category ON items(category_id);
    CREATE INDEX IF NOT EXISTS idx_items_status ON items(status);
    CREATE INDEX IF NOT EXISTS idx_items_item_code ON items(item_code);
    CREATE INDEX IF NOT EXISTS idx_items_serial_no ON items(pup_serial_no);
    CREATE INDEX IF NOT EXISTS idx_items_lab_room ON items(lab_room);
    CREATE INDEX IF NOT EXISTS idx_items_condition ON items(equipment_condition);

    CREATE TABLE IF NOT EXISTS transactions (
      id SERIAL PRIMARY KEY,
      item_id INTEGER REFERENCES items(id) ON DELETE CASCADE,
      transaction_type VARCHAR(20) NOT NULL,
      quantity_change INTEGER NOT NULL DEFAULT 0,
      quantity_before INTEGER NOT NULL DEFAULT 0,
      quantity_after INTEGER NOT NULL DEFAULT 0,
      reason TEXT,
      reference_no VARCHAR(100),
      performed_by VARCHAR(100),
      transaction_date TIMESTAMPTZ DEFAULT NOW()
    );

    ALTER TABLE transactions ADD COLUMN IF NOT EXISTS item_id INTEGER REFERENCES items(id) ON DELETE CASCADE;
    ALTER TABLE transactions ADD COLUMN IF NOT EXISTS transaction_type VARCHAR(20);
    ALTER TABLE transactions ADD COLUMN IF NOT EXISTS quantity_change INTEGER DEFAULT 0;
    ALTER TABLE transactions ADD COLUMN IF NOT EXISTS quantity_before INTEGER DEFAULT 0;
    ALTER TABLE transactions ADD COLUMN IF NOT EXISTS quantity_after INTEGER DEFAULT 0;
    ALTER TABLE transactions ADD COLUMN IF NOT EXISTS reason TEXT;
    ALTER TABLE transactions ADD COLUMN IF NOT EXISTS reference_no VARCHAR(100);
    ALTER TABLE transactions ADD COLUMN IF NOT EXISTS performed_by VARCHAR(100);
    ALTER TABLE transactions ADD COLUMN IF NOT EXISTS transaction_date TIMESTAMPTZ DEFAULT NOW();

    UPDATE transactions SET quantity_change = COALESCE(quantity_change, 0) WHERE quantity_change IS NULL;
    UPDATE transactions SET quantity_before = COALESCE(quantity_before, 0) WHERE quantity_before IS NULL;
    UPDATE transactions SET quantity_after = COALESCE(quantity_after, 0) WHERE quantity_after IS NULL;
    UPDATE transactions SET transaction_date = COALESCE(transaction_date, NOW()) WHERE transaction_date IS NULL;

    CREATE INDEX IF NOT EXISTS idx_transactions_item ON transactions(item_id);
    CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(transaction_date);
  `);
}

async function ensureDefaultAdmin() {
  await ensureCoreTables();
  const email = (process.env.DEFAULT_ADMIN_EMAIL || 'admin@lab.local').trim().toLowerCase();
  const fullName = process.env.DEFAULT_ADMIN_NAME || 'Lab Administrator';
  const password = process.env.DEFAULT_ADMIN_PASSWORD || 'admin123';
  const role = process.env.DEFAULT_ADMIN_ROLE || 'Administrator';

  const { rows } = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
  if (rows[0]) return;

  const passwordHash = await bcrypt.hash(password, 12);

  await pool.query(
    `INSERT INTO users (full_name, email, password_hash, role)
     VALUES ($1, $2, $3, $4)`,
    [fullName, email, passwordHash, role]
  );

  console.log(`Default admin created: ${email} / ${password}`);
}

async function ensureRoomBorrowingTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS lab_rooms (
      room_no VARCHAR(10) PRIMARY KEY,
      room_name VARCHAR(120) NOT NULL,
      capacity INTEGER DEFAULT 0,
      floor_label VARCHAR(80) DEFAULT 'Computer Laboratory Area',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS room_borrowings (
      id SERIAL PRIMARY KEY,
      room_no VARCHAR(10) NOT NULL REFERENCES lab_rooms(room_no) ON DELETE CASCADE,
      student_name VARCHAR(160) NOT NULL,
      student_number VARCHAR(80),
      section VARCHAR(80),
      borrowed_item TEXT NOT NULL,
      borrowed_item_id INTEGER NULL,
      borrowed_quantity INTEGER DEFAULT 1,
      borrowed_at TIMESTAMPTZ DEFAULT NOW(),
      expected_return_at TIMESTAMPTZ NULL,
      returned_at TIMESTAMPTZ NULL,
      borrowed_by VARCHAR(160),
      returned_by VARCHAR(160),
      notes TEXT
    );

    ALTER TABLE room_borrowings
      ADD COLUMN IF NOT EXISTS student_number VARCHAR(80);

    ALTER TABLE room_borrowings
      ADD COLUMN IF NOT EXISTS section VARCHAR(80);

    ALTER TABLE room_borrowings
      ADD COLUMN IF NOT EXISTS borrowed_item_id INTEGER NULL;

    ALTER TABLE room_borrowings
      ADD COLUMN IF NOT EXISTS borrowed_quantity INTEGER DEFAULT 1;

    ALTER TABLE room_borrowings
      ALTER COLUMN borrowed_item TYPE TEXT;

    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'room_borrowings'
          AND column_name = 'borrowed_at'
          AND data_type = 'timestamp without time zone'
      ) THEN
        ALTER TABLE room_borrowings
          ALTER COLUMN borrowed_at TYPE TIMESTAMPTZ USING borrowed_at AT TIME ZONE 'Asia/Manila';
      END IF;

      IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'room_borrowings'
          AND column_name = 'expected_return_at'
          AND data_type = 'timestamp without time zone'
      ) THEN
        ALTER TABLE room_borrowings
          ALTER COLUMN expected_return_at TYPE TIMESTAMPTZ USING expected_return_at AT TIME ZONE 'Asia/Manila';
      END IF;

      IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'room_borrowings'
          AND column_name = 'returned_at'
          AND data_type = 'timestamp without time zone'
      ) THEN
        ALTER TABLE room_borrowings
          ALTER COLUMN returned_at TYPE TIMESTAMPTZ USING returned_at AT TIME ZONE 'Asia/Manila';
      END IF;
    END $$;

    CREATE TABLE IF NOT EXISTS room_borrowing_items (
      id SERIAL PRIMARY KEY,
      room_borrowing_id INTEGER NOT NULL REFERENCES room_borrowings(id) ON DELETE CASCADE,
      item_id INTEGER NULL REFERENCES items(id) ON DELETE SET NULL,
      item_label TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_room_borrowing_items_borrowing
      ON room_borrowing_items(room_borrowing_id);

    CREATE INDEX IF NOT EXISTS idx_room_borrowings_room_active
      ON room_borrowings(room_no, returned_at);
  `);

  await pool.query(`
    INSERT INTO lab_rooms (room_no, room_name, capacity, floor_label)
    VALUES
      ('300', 'Computer Laboratory 300', 35, 'Computer Engineering Laboratory Area'),
      ('310', 'Computer Laboratory 310', 35, 'Computer Engineering Laboratory Area'),
      ('311', 'Computer Laboratory 311', 35, 'Computer Engineering Laboratory Area'),
      ('312', 'Computer Laboratory 312', 35, 'Computer Engineering Laboratory Area'),
      ('313', 'Computer Laboratory 313', 35, 'Computer Engineering Laboratory Area'),
      ('314', 'Computer Laboratory 314', 35, 'Computer Engineering Laboratory Area'),
      ('315', 'Computer Laboratory 315', 35, 'Computer Engineering Laboratory Area'),
      ('316', 'Computer Laboratory 316', 35, 'Computer Engineering Laboratory Area'),
      ('OUTSIDE', 'Outside CPE Equipment Borrowing', 0, 'Outside CPE')
    ON CONFLICT (room_no) DO NOTHING;
  `);
}

async function ensurePenaltyTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS penalties (
      id SERIAL PRIMARY KEY,
      section VARCHAR(120) NOT NULL,
      warning_count INTEGER NOT NULL DEFAULT 1,
      penalty TEXT NOT NULL,
      status VARCHAR(30) NOT NULL DEFAULT 'active',
      created_by_user_id INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      created_by_name VARCHAR(200),
      updated_by_name VARCHAR(200),
      settled_by_name VARCHAR(200),
      archived_by_name VARCHAR(200),
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW(),
      settled_at TIMESTAMPTZ NULL,
      archived_at TIMESTAMPTZ NULL
    );

    ALTER TABLE penalties ADD COLUMN IF NOT EXISTS status VARCHAR(30) NOT NULL DEFAULT 'active';
    ALTER TABLE penalties ADD COLUMN IF NOT EXISTS updated_by_name VARCHAR(200);
    ALTER TABLE penalties ADD COLUMN IF NOT EXISTS settled_by_name VARCHAR(200);
    ALTER TABLE penalties ADD COLUMN IF NOT EXISTS archived_by_name VARCHAR(200);
    ALTER TABLE penalties ADD COLUMN IF NOT EXISTS settled_at TIMESTAMPTZ NULL;
    ALTER TABLE penalties ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ NULL;

    UPDATE penalties SET status = COALESCE(NULLIF(status, ''), 'active') WHERE status IS NULL OR status = '';

    CREATE INDEX IF NOT EXISTS idx_penalties_created_at
      ON penalties(created_at DESC);

    CREATE INDEX IF NOT EXISTS idx_penalties_section
      ON penalties(section);

    CREATE INDEX IF NOT EXISTS idx_penalties_status
      ON penalties(status);
  `);
}

async function ensureEquipmentBorrowingTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS equipment_borrowings (
      id SERIAL PRIMARY KEY,
      student_name VARCHAR(160) NOT NULL,
      student_number VARCHAR(80) NOT NULL,
      section VARCHAR(80) NOT NULL,
      borrowed_at TIMESTAMPTZ DEFAULT NOW(),
      returned_at TIMESTAMPTZ NULL,
      borrowed_by VARCHAR(160),
      returned_by VARCHAR(160),
      notes TEXT,
      return_notes TEXT,
      status VARCHAR(30) NOT NULL DEFAULT 'borrowed'
    );

    ALTER TABLE equipment_borrowings ADD COLUMN IF NOT EXISTS student_name VARCHAR(160);
    ALTER TABLE equipment_borrowings ADD COLUMN IF NOT EXISTS student_number VARCHAR(80);
    ALTER TABLE equipment_borrowings ADD COLUMN IF NOT EXISTS section VARCHAR(80);
    ALTER TABLE equipment_borrowings ADD COLUMN IF NOT EXISTS borrowed_at TIMESTAMPTZ DEFAULT NOW();
    ALTER TABLE equipment_borrowings ADD COLUMN IF NOT EXISTS returned_at TIMESTAMPTZ NULL;
    ALTER TABLE equipment_borrowings ADD COLUMN IF NOT EXISTS borrowed_by VARCHAR(160);
    ALTER TABLE equipment_borrowings ADD COLUMN IF NOT EXISTS returned_by VARCHAR(160);
    ALTER TABLE equipment_borrowings ADD COLUMN IF NOT EXISTS notes TEXT;
    ALTER TABLE equipment_borrowings ADD COLUMN IF NOT EXISTS return_notes TEXT;
    ALTER TABLE equipment_borrowings ADD COLUMN IF NOT EXISTS status VARCHAR(30) NOT NULL DEFAULT 'borrowed';

    CREATE TABLE IF NOT EXISTS equipment_borrowing_items (
      id SERIAL PRIMARY KEY,
      equipment_borrowing_id INTEGER NOT NULL REFERENCES equipment_borrowings(id) ON DELETE CASCADE,
      item_id INTEGER NULL REFERENCES items(id) ON DELETE SET NULL,
      item_label TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_equipment_borrowings_status
      ON equipment_borrowings(status, borrowed_at DESC);

    CREATE INDEX IF NOT EXISTS idx_equipment_borrowing_items_borrowing
      ON equipment_borrowing_items(equipment_borrowing_id);
  `);
}

async function ensureAuthOtpTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS auth_otps (
      id SERIAL PRIMARY KEY,
      email VARCHAR(180) NOT NULL,
      purpose VARCHAR(40) NOT NULL CHECK (purpose IN ('register', 'password_reset')),
      otp_hash TEXT NOT NULL,

      full_name VARCHAR(200),
      password_hash TEXT,
      role VARCHAR(50),

      expires_at TIMESTAMPTZ NOT NULL,
      consumed_at TIMESTAMPTZ NULL,
      attempt_count INTEGER DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_auth_otps_email_purpose
      ON auth_otps(email, purpose, expires_at DESC);

    CREATE INDEX IF NOT EXISTS idx_auth_otps_active
      ON auth_otps(email, purpose)
      WHERE consumed_at IS NULL;
  `);
}

module.exports = {
  ensureCoreTables,
  ensureDefaultAdmin,
  ensureRoomBorrowingTables,
  ensureAuthOtpTables,
  ensurePenaltyTables,
  ensureEquipmentBorrowingTables,
};