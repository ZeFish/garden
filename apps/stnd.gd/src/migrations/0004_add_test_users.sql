-- Migration: 0004_add_test_users.sql
-- Purpose: Add additional test users (Attacker) for integration testing
-- Date: 2026-01-20

-- Insert Attacker User (ID 999)
-- Used in note-ownership.spec.js to test unauthorized access
INSERT OR IGNORE INTO users (id, email, username, tier, created_at)
VALUES (
    999,
    'attacker@example.com',
    'attacker',
    'free',
    datetime('now')
);
