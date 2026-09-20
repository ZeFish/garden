-- Migration: 0005_maintenance_logs.sql
-- Table pour consigner les exécutions de maintenance nocturne (compost & purge des orphelins R2)
-- et conserver l'historique de santé de la plateforme.

CREATE TABLE IF NOT EXISTS maintenance_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    executed_at TEXT NOT NULL DEFAULT (datetime('now')),
    job_type TEXT NOT NULL DEFAULT 'nightly_maintenance',
    notes_composted INTEGER NOT NULL DEFAULT 0,
    r2_objects_purged INTEGER NOT NULL DEFAULT 0,
    bytes_reclaimed INTEGER NOT NULL DEFAULT 0,
    db_notes_count INTEGER NOT NULL DEFAULT 0,
    db_users_count INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'success', -- 'success', 'warning', 'error'
    summary TEXT,
    details_json TEXT
);

CREATE INDEX IF NOT EXISTS idx_maintenance_logs_executed_at ON maintenance_logs(executed_at DESC);
