-- ============================================================
-- Migration: 002_upgrade_auth_users.sql
-- Purpose: Makes sure the users table matches the Express backend
--          authentication system. Safe for the school prototype.
-- ============================================================

DROP TABLE IF EXISTS users CASCADE;

CREATE TABLE users (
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

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION update_updated_at();
