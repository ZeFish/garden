-- When the AUTHOR deleted a note. A deleted note is kept (composted = 1) for a
-- grace period so a deletion can be undone; the nightly compost worker destroys
-- it for good only once this date is old enough. A removal by a moderator, and
-- the anonymous notes that expire, leave this NULL: they are destroyed at the
-- next pass, as before.
ALTER TABLE notes ADD COLUMN composted_at TEXT;
