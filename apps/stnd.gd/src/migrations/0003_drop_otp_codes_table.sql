-- Migration: 0003_drop_otp_codes_table.sql (Renumbered: 2026-01-16)
-- Date: 2026-01-15
-- Reason: OTP codes now stored in Cloudflare KV with automatic TTL expiration
-- See: docs/MIGRATION_OTP_KV.md for details

-- IMPORTANT: Wait at least 10 minutes after deploying the KV-based auth code
-- before running this migration to ensure all in-flight OTP codes have expired.
-- This prevents issues with users who requested codes just before deployment.

-- Drop indexes first
DROP INDEX IF EXISTS idx_otp_email;
DROP INDEX IF EXISTS idx_otp_expires;

-- Drop the table
DROP TABLE IF EXISTS otp_codes;
