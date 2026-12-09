// What a note's own front matter says about publishing. The file is the only
// source of truth: nothing else decides.
//
//   publish: true            -> synced, live now
//   publish: AAAA-MM-JJ      -> synced; live from that day on
//   publish: false, absent   -> not synced at all (stays on this computer)
//
// visibility: public | unlisted | private. A synced note with no visibility is
// private. A note whose publish date is still ahead is sent as private until
// that day, whatever its visibility says.

export const VISIBILITIES = ["public", "unlisted", "private"];

export function publishState(fm, today = new Date().toISOString().slice(0, 10)) {
  let synced = false;
  let live = false;
  if (fm.publish === true) {
    synced = true;
    live = true;
  } else if (typeof fm.publish === "string" && /^\d{4}-\d{2}-\d{2}$/.test(fm.publish)) {
    synced = true;
    live = fm.publish <= today;
  }

  const declared = VISIBILITIES.includes(fm.visibility) ? fm.visibility : "private";
  return { synced, live, visibility: live ? declared : "private" };
}
