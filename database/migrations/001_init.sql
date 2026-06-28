-- ============================================================
-- Migration: 001_init.sql
-- Description: Initial PostgreSQL schema for the PUP laboratory
--              inventory system with real backend authentication.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- CATEGORIES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS categories (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- USERS TABLE
-- Used by the Express API login and registration system.
-- Passwords are saved as bcrypt hashes, never as plain text.
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
    id            SERIAL PRIMARY KEY,
    full_name     VARCHAR(200) NOT NULL,
    email         VARCHAR(180) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role          VARCHAR(50) DEFAULT 'Laboratory Staff'
                  CHECK (role IN ('Administrator', 'Laboratory Staff', 'Student Assistant')),
    is_active     BOOLEAN DEFAULT TRUE,
    created_at    TIMESTAMPTZ DEFAULT NOW(),
    updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- INVENTORY ITEMS TABLE
-- Mirrors the laboratory Excel inventory:
-- No., PUP No./Serial No., Description of Equipment, Quantity,
-- Condition, Remarks, Room, and source section.
--
-- item_code is intentionally NOT unique because the original Excel
-- inventory has repeated serial/code values in some rows.
-- ============================================================
CREATE TABLE IF NOT EXISTS items (
    id                    SERIAL PRIMARY KEY,
    item_code             VARCHAR(120) NOT NULL,
    pup_serial_no         VARCHAR(120),
    inventory_no          VARCHAR(50),
    name                  VARCHAR(250) NOT NULL,
    category_id           INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    description           TEXT,

    quantity              INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    unit                  VARCHAR(50) DEFAULT 'pcs',
    low_stock_threshold   INTEGER DEFAULT 0 CHECK (low_stock_threshold >= 0),

    location              VARCHAR(150),
    lab_room              VARCHAR(50),
    equipment_condition   VARCHAR(80) DEFAULT 'WORKING',
    remarks               TEXT,
    source_sheet          VARCHAR(120) DEFAULT 'Manual Entry',

    status                VARCHAR(20) DEFAULT 'active'
                          CHECK (status IN ('active', 'archived', 'damaged')),

    created_at            TIMESTAMPTZ DEFAULT NOW(),
    updated_at            TIMESTAMPTZ DEFAULT NOW(),
    created_by            VARCHAR(100),
    updated_by            VARCHAR(100)
);

-- ============================================================
-- TRANSACTIONS TABLE
-- Tracks every stock movement for audit history.
-- ============================================================

-- Remove the old prototype unique constraint if this migration is applied
-- over a previous copy of the project. The Excel sheet has duplicate codes.
ALTER TABLE items DROP CONSTRAINT IF EXISTS items_item_code_key;

CREATE TABLE IF NOT EXISTS transactions (
    id                SERIAL PRIMARY KEY,
    item_id           INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
    transaction_type  VARCHAR(20) NOT NULL
                      CHECK (transaction_type IN ('stock_in', 'stock_out', 'adjustment', 'damaged', 'returned')),
    quantity_change   INTEGER NOT NULL CHECK (quantity_change >= 0),
    quantity_before   INTEGER NOT NULL CHECK (quantity_before >= 0),
    quantity_after    INTEGER NOT NULL CHECK (quantity_after >= 0),
    reason            TEXT,
    reference_no      VARCHAR(100),
    performed_by      VARCHAR(100),
    transaction_date  TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- INDEXES
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_users_email        ON users(email);
CREATE INDEX IF NOT EXISTS idx_items_category     ON items(category_id);
CREATE INDEX IF NOT EXISTS idx_items_status       ON items(status);
CREATE INDEX IF NOT EXISTS idx_items_item_code    ON items(item_code);
CREATE INDEX IF NOT EXISTS idx_items_serial_no    ON items(pup_serial_no);
CREATE INDEX IF NOT EXISTS idx_items_lab_room     ON items(lab_room);
CREATE INDEX IF NOT EXISTS idx_items_condition    ON items(equipment_condition);
CREATE INDEX IF NOT EXISTS idx_transactions_item  ON transactions(item_id);
CREATE INDEX IF NOT EXISTS idx_transactions_date  ON transactions(transaction_date);

-- ============================================================
-- TRIGGER: auto-update updated_at fields
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_items_updated_at ON items;
CREATE TRIGGER trg_items_updated_at
BEFORE UPDATE ON items
FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- VIEWS
-- ============================================================
DROP VIEW IF EXISTS v_low_stock;
CREATE VIEW v_low_stock AS
SELECT
    i.id,
    i.item_code,
    i.pup_serial_no,
    i.name,
    c.name AS category,
    i.quantity,
    i.low_stock_threshold,
    i.unit,
    i.location,
    i.lab_room,
    i.equipment_condition,
    i.remarks,
    i.source_sheet,
    i.status
FROM items i
LEFT JOIN categories c ON i.category_id = c.id
WHERE i.status <> 'archived'
  AND (
      i.status = 'damaged'
      OR LOWER(COALESCE(i.equipment_condition, '')) LIKE '%defective%'
      OR LOWER(COALESCE(i.equipment_condition, '')) LIKE '%not working%'
      OR LOWER(COALESCE(i.equipment_condition, '')) LIKE '%untested%'
      OR (i.low_stock_threshold > 0 AND i.quantity <= i.low_stock_threshold)
  )
ORDER BY i.location, i.name;

DROP VIEW IF EXISTS v_inventory_summary;
CREATE VIEW v_inventory_summary AS
SELECT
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
LEFT JOIN categories c ON i.category_id = c.id
WHERE i.status <> 'archived'
GROUP BY COALESCE(c.name, 'Uncategorized')
ORDER BY category;
