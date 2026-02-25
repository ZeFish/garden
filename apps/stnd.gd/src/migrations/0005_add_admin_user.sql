-- Migration: 0005_add_admin_user.sql
-- Purpose: Add Francis Fontaine as an admin user
-- Date: 2026-02-24

INSERT OR IGNORE INTO "user" (id, name, email, emailVerified, createdAt, updatedAt, username, tier, role)
VALUES (
    'francis-admin-user',
    'Francis Fontaine',
    'francisfontaine@gmail.com',
    1,
    strftime('%s', 'now') * 1000,
    strftime('%s', 'now') * 1000,
    'francis',
    'paid',
    'admin'
);
