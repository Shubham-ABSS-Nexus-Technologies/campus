-- Safe additive migration for hashed biometric integration API keys.
-- Existing biometric_api_key column is intentionally kept for one release
-- while application auth switches strictly to biometric_api_key_hash.
ALTER TABLE "schools"
  ADD COLUMN IF NOT EXISTS "biometric_api_key_hash" TEXT,
  ADD COLUMN IF NOT EXISTS "biometric_api_key_prefix" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "schools_biometric_api_key_hash_key"
  ON "schools"("biometric_api_key_hash");
