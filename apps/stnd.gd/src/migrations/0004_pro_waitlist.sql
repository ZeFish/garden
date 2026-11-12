-- Pro Early Access / Founder Cohort waitlist
CREATE TABLE IF NOT EXISTS pro_waitlist (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL,
    user_id TEXT,
    username TEXT,
    note TEXT,
    created_at TEXT DEFAULT (datetime('now'))
);
