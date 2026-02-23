-- Migration: 0004_add_test_users.sql
-- Purpose: Add additional test users (Attacker) for integration testing
-- Date: 2026-01-20

-- Insert Attacker User (ID 'attacker-user')
-- Used in note-ownership.spec.js to test unauthorized access
INSERT OR IGNORE INTO "user" (id, email, name, emailVerified, createdAt, updatedAt, username, tier, role)
VALUES (
    'attacker-user',
    'attacker@example.com',
    'Attacker',
    1,
    strftime('%s', 'now') * 1000,
    strftime('%s', 'now') * 1000,
    'attacker',
    'free',
    'user'
);
