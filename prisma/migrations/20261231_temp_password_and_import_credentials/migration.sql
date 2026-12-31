-- Safe additive migration for forced first-login password change and
-- short-lived encrypted credential reveal batches for bulk imports.
ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "must_change_password" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS "import_credential_batches" (
  "id" TEXT NOT NULL,
  "school_id" TEXT NOT NULL,
  "created_by_user_id" TEXT NOT NULL,
  "import_type" TEXT NOT NULL,
  "encrypted_payload" TEXT NOT NULL,
  "expires_at" TIMESTAMP(3) NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "import_credential_batches_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "import_credential_batches_school_id_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "import_credential_batches_school_id_created_at_idx"
  ON "import_credential_batches"("school_id", "created_at");

CREATE INDEX IF NOT EXISTS "import_credential_batches_expires_at_idx"
  ON "import_credential_batches"("expires_at");
