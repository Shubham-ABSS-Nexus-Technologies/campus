DO $$ BEGIN
  CREATE TYPE "CredentialDeliveryMode" AS ENUM ('EMAIL', 'WHATSAPP', 'BOTH');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "DeliveryChannel" AS ENUM ('EMAIL', 'WHATSAPP');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "DeliveryStatus" AS ENUM ('SENT', 'FAILED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "schools"
  ADD COLUMN IF NOT EXISTS "credential_delivery_mode" "CredentialDeliveryMode" NOT NULL DEFAULT 'EMAIL';

CREATE TABLE IF NOT EXISTS "credential_delivery_logs" (
  "id" TEXT NOT NULL,
  "school_id" TEXT NOT NULL,
  "student_id" TEXT,
  "user_id" TEXT,
  "recipient_name" TEXT NOT NULL,
  "email" TEXT,
  "phone" TEXT,
  "channel" "DeliveryChannel" NOT NULL,
  "status" "DeliveryStatus" NOT NULL,
  "error_reason" TEXT,
  "trigger" TEXT NOT NULL DEFAULT 'STUDENT_ENROLL',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "credential_delivery_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "credential_delivery_logs_school_id_channel_status_created_at_idx"
  ON "credential_delivery_logs"("school_id", "channel", "status", "created_at");

DO $$ BEGIN
  ALTER TABLE "credential_delivery_logs"
    ADD CONSTRAINT "credential_delivery_logs_school_id_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
