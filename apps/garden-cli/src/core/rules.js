// What a note's own front matter says about publishing. The file is the only
// source of truth, and it must say two things explicitly:
//
//   publish:    true | AAAA-MM-JJ      (false or absent: never synced)
//   visibility: public | unlisted | private   (absent or unknown: never synced)
//
// A note with both is synced. A publish date still ahead is sent as private
// until that day, whatever its visibility says; the day it arrives, a sync
// sends the declared visibility. Nothing is assumed: no default visibility.

export const VISIBILITIES = ["public", "unlisted", "private"];

export function publishState(fm, today = new Date().toISOString().slice(0, 10)) {
  let intent = false;
  let live = false;
  if (fm.publish === true) {
    intent = true;
    live = true;
  } else if (typeof fm.publish === "string" && /^\d{4}-\d{2}-\d{2}$/.test(fm.publish)) {
    intent = true;
    live = fm.publish <= today;
  }

  const declared = VISIBILITIES.includes(fm.visibility) ? fm.visibility : null;
  const synced = intent && declared !== null;
  return {
    synced,
    live,
    visibility: synced ? (live ? declared : "private") : null,
    missing: intent && declared === null ? "visibility" : null,
  };
}
