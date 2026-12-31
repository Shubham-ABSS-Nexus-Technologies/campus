-- Safe additive migration: allow platform-level Super Admin audit logs (e.g., SANDBOX_UNLOCK)
-- where school_id is not applicable.
ALTER TABLE "audit_logs"
  ALTER COLUMN "school_id" DROP NOT NULL;
