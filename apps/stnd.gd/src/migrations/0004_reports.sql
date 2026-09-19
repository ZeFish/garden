-- Migration: 0004_reports.sql
-- Create reports table for note content moderation and abuse reporting
-- Date: 2026-09-19

CREATE TABLE IF NOT EXISTS reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nano_id TEXT NOT NULL,
    reason TEXT,
    reporter_ip TEXT,
    reporter_user_id TEXT,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'dismissed')),
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (nano_id) REFERENCES notes(nano_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_reports_nano_id ON reports(nano_id);
CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status);
CREATE INDEX IF NOT EXISTS idx_reports_created_at ON reports(created_at DESC);
