-- Safe, additive migration for session tokenVersion invalidation on User.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "token_version" INTEGER NOT NULL DEFAULT 1;

-- Note for existing databases:
-- To remove 'roles.configure' from existing CENTRAL_ADMIN role_definitions rows and ensure
-- OWNER_CHAIRMAN has 'roles.configure', run your seed or execute the following non-destructive update
-- after reviewing affected rows:
-- UPDATE "role_definitions"
--   SET "permissions" = array_remove("permissions", 'roles.configure')
--   WHERE "code" = 'CENTRAL_ADMIN' AND 'roles.configure' = ANY("permissions");
-- UPDATE "role_definitions"
--   SET "permissions" = array_append("permissions", 'roles.configure')
--   WHERE "code" = 'OWNER_CHAIRMAN' AND NOT ('roles.configure' = ANY("permissions"));
