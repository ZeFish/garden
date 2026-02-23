-- Migration: 0001_update_test_user.sql
-- Date: 2025-12-30 (Renumbered: 2026-01-16)
-- Description: Simplified update of default test user (id = 2)
--              Sets username -> 'francis' and email -> 'francisfontaine@gmail.com'
--              This version avoids CTEs and performs a guarded update that will
--              not overwrite another user's account if the target username/email
--              are already taken by a different user.
--
-- Idempotent and safe to run multiple times.

-- Ensure audit table exists
CREATE TABLE IF NOT EXISTS migrations_audit (
  migration TEXT PRIMARY KEY,
  status TEXT,
  notes TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

-- Guarded update:
-- Only update user with id = 2 if no other user (different id) already has
-- the desired username or email. This prevents clobbering another account.
UPDATE "user"
SET
  username = 'francis',
  email = 'francisfontaine@gmail.com',
  updatedAt = strftime('%s', 'now') * 1000
WHERE id = 'test-system-user'
  AND NOT EXISTS (
    SELECT 1 FROM "user" u
    WHERE (u.username = 'francis' OR u.email = 'francisfontaine@gmail.com')
      AND u.id != 'test-system-user'
  );

-- Record result in migrations_audit.
-- Possible statuses:
--  - 'updated'      -> row was updated
--  - 'conflict'     -> user id=2 exists but update skipped because username/email conflict
--  - 'no_target'    -> no user with id=2 was found
INSERT OR REPLACE INTO migrations_audit (migration, status, notes)
VALUES (
  '0005_update_test_user',
  CASE
    WHEN (SELECT changes()) > 0 THEN 'updated'
    WHEN EXISTS (SELECT 1 FROM "user" WHERE id = 'test-system-user') THEN 'conflict'
    ELSE 'no_target'
  END,
  -- notes: include target id and whether a conflicting account exists
  json_object(
    'target_id', (SELECT id FROM "user" WHERE id = 'test-system-user'),
    'conflict_exists', CASE WHEN EXISTS (
        SELECT 1 FROM "user" u
        WHERE (u.username = 'francis' OR u.email = 'francisfontaine@gmail.com')
          AND u.id != 'test-system-user'
      ) THEN 1 ELSE 0 END
  )
);
