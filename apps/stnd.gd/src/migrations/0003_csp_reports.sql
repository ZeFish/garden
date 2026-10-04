-- What the content security policy blocked (or, in report-only mode, would block),
-- counted per directive and blocked origin. Small on purpose: the route caps the
-- number of distinct rows, and the nightly health check reads it.
CREATE TABLE IF NOT EXISTS csp_reports (
    key TEXT PRIMARY KEY,            -- "<directive>|<blocked origin>|<disposition>"
    directive TEXT NOT NULL,
    blocked TEXT NOT NULL,           -- an origin, or inline / eval / data / blob
    disposition TEXT NOT NULL DEFAULT 'report',
    sample_page TEXT,                -- a path where it was seen (no query string)
    count INTEGER NOT NULL DEFAULT 1,
    first_seen TEXT DEFAULT (datetime('now')),
    last_seen TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_csp_reports_last_seen ON csp_reports(last_seen);
