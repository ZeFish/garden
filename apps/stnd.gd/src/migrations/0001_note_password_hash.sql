-- Password-protected notes: the salted hash of the note's password.
-- The word itself is never stored (see modules/password-gate/server/password.ts).
-- Additive and nullable: notes without a password never touch this column.
ALTER TABLE notes ADD COLUMN password_hash TEXT;
