-- Create mycelial_grafts table for semantic background connections
CREATE TABLE IF NOT EXISTS mycelial_grafts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source_id TEXT NOT NULL,
    target_slug TEXT NOT NULL,
    target_owner_id TEXT,
    target_title TEXT NOT NULL,
    target_username TEXT,
    phrase TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (source_id) REFERENCES notes(nano_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_grafts_source_id ON mycelial_grafts(source_id);
