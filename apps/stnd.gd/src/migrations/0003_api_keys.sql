-- Per-app API keys. `user.api_key_hash` (0000_complete_schema.sql) stays as
-- the single legacy "personal" key — this adds independently-revocable,
-- labeled keys for connected apps (Reveal, say), so connecting a new app
-- can never silently invalidate an existing integration that already
-- stored the personal key (the Obsidian plugin, notably).
CREATE TABLE IF NOT EXISTS api_keys (
    id TEXT NOT NULL PRIMARY KEY,
    user_id TEXT NOT NULL,
    label TEXT NOT NULL,           -- the connected app's name, e.g. "reveal"
    key_hash TEXT NOT NULL UNIQUE, -- SHA-256, same scheme as user.api_key_hash
    created_at INTEGER NOT NULL,
    last_used_at INTEGER,
    FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_api_keys_user_id ON api_keys(user_id);
CREATE INDEX IF NOT EXISTS idx_api_keys_key_hash ON api_keys(key_hash);
