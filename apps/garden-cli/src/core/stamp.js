// The dates the garden sorts and filters on. A note that is published always
// carries `created` and `modified`; when the file lacks one, it is added from
// the file's own dates. Nothing that is already written is changed.
// Pure: the caller passes the file's dates.

/** The notes' date format, in local time: "YYYY-MM-DD HH:mm". */
export function noteDate(ms) {
  const p = (n) => String(n).padStart(2, "0");
  const t = new Date(ms);
  return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())} ${p(t.getHours())}:${p(t.getMinutes())}`;
}

const blank = (v) => v === undefined || v === null || v === "";

/** The front matter keys to add, as { key: value }; empty when nothing is missing. */
export function missingDates(fm, { createdMs, modifiedMs }) {
  const updates = {};
  if (blank(fm.created)) updates.created = noteDate(createdMs ?? modifiedMs);
  if (blank(fm.modified)) updates.modified = noteDate(modifiedMs);
  return updates;
}
