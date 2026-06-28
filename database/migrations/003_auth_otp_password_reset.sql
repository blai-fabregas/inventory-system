-- ============================================================
-- Migration: 003_auth_otp_password_reset.sql
-- Purpose: Adds OTP email verification for registration and
--          forgot-password reset flow.
-- ============================================================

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
