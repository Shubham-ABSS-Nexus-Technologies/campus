-- Safe additive migration for admin-controlled parent GPS driver visibility
-- and configurable visitor log retention policy (default 90 days, min 30 days).
ALTER TABLE "schools"
  ADD COLUMN IF NOT EXISTS "show_driver_details_to_parents" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "visitor_log_retention_days" INTEGER NOT NULL DEFAULT 90;
