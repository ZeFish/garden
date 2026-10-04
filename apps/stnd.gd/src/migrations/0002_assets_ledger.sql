-- The storage ledger: one row per file in the bucket, written when it is uploaded.
-- `size` is the truth the quota is computed from (attachments.size was never filled).
-- `orphaned_at` is set when no note refers to the file any more; the nightly
-- sweep (workers/compost) deletes it only after a grace period, and only if it
-- is still unreferenced.
CREATE TABLE IF NOT EXISTS assets (
    key TEXT PRIMARY KEY,          -- R2 object key, e.g. <ownerId>/attachments/<sha256>.<ext>
    owner_id TEXT NOT NULL,
    size INTEGER NOT NULL DEFAULT 0,
    content_type TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    orphaned_at TEXT                -- NULL while at least one note refers to it
);
CREATE INDEX IF NOT EXISTS idx_assets_owner ON assets(owner_id);
CREATE INDEX IF NOT EXISTS idx_assets_orphaned ON assets(orphaned_at);

-- Which files each note refers to, recomputed every time a note is written.
-- Many-to-many: uploads are stored once by content hash, so one file can sit in
-- several notes (attachments.id could only name one).
CREATE TABLE IF NOT EXISTS note_assets (
    nano_id TEXT NOT NULL,
    asset_key TEXT NOT NULL,
    PRIMARY KEY (nano_id, asset_key)
);
CREATE INDEX IF NOT EXISTS idx_note_assets_key ON note_assets(asset_key);
