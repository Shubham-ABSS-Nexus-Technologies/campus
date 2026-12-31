-- Safe additive migration for purpose-scoped OTPs, per-account attempt counters,
-- and single-use password reset link nonces.
ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "reset_otp_attempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "login_otp_hash" TEXT,
  ADD COLUMN IF NOT EXISTS "login_otp_expires_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "login_otp_attempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "password_reset_nonce" TEXT;
