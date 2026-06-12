-- Rate limiting — fixed-window counters per (caller, route).
-- Used by modules/api/rate-limit.ts. Apply with:
--   wrangler d1 migrations apply standard-garden          (local)
--   wrangler d1 migrations apply standard-garden --remote (production)

CREATE TABLE IF NOT EXISTS rate_limits (
    key TEXT PRIMARY KEY,           -- e.g. "ai:USERID" or "publish:USERID"
    window_start INTEGER NOT NULL,  -- unix epoch seconds, floored to window
    count INTEGER NOT NULL DEFAULT 0
);
