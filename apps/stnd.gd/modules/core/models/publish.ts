/**
 * Publish-liveness — the ONE place that decides whether a `publish:`
 * value (vault frontmatter or D1-stored) means "public right now".
 *
 * `publish` accepts three shapes:
 *   - `false` / missing / empty / unparseable → never live
 *   - `true` → live immediately, no scheduling
 *   - a date → live once that calendar date has arrived (comparison is by
 *     calendar date only, not time-of-day — a note goes live at the start
 *     of its publish date, wherever "now" is evaluated)
 *
 * This governs *content* liveness, not reachability by itself. A note
 * still needs `visibility: public`/`unlisted` to be reachable at all
 * (see `User.canView`, which checks that separately and lets an
 * authenticated owner preview/manage their own not-yet-live note via its
 * direct URL regardless — `isPublishLive` only gates what OTHER people,
 * and public listings/feeds, can see).
 *
 * Replaces the previously duplicated/inconsistent publish checks: the
 * ad hoc truthiness read in the RSS feed module and the SQL CASE
 * expression that used to be copy-pasted between Note.ts and Author.ts
 * (the latter's own comment called out the duplication — it couldn't
 * import Note.ts's copy without a circular import, which is exactly why
 * this logic now lives in its own dependency-free file).
 */

import Log from "@stnd/log";

const log = Log({ scope: "publish" });

export function isPublishLive(publish: unknown, now: Date = new Date()): boolean {
  if (publish === true) return true;
  if (
    publish === false ||
    publish === undefined ||
    publish === null ||
    publish === ""
  ) {
    return false;
  }

  if (typeof publish !== "string" && !(publish instanceof Date)) {
    log.warn("Unrecognized `publish` value type — treating as not live.", {
      publish,
    });
    return false;
  }

  const publishDate = new Date(publish as string | Date);
  if (isNaN(publishDate.getTime())) {
    log.warn("Unparseable `publish` date — treating as not live.", {
      publish,
    });
    return false;
  }

  return dateOnlyUTC(publishDate) <= dateOnlyUTC(now);
}

// A bare `YYYY-MM-DD` string parses as UTC midnight (per the ECMAScript
// Date spec), so the calendar-date comparison must stay in UTC throughout
// — mixing in local-timezone getters here would shift the compared date
// by one day whenever the host runs behind UTC (most of the Americas).
function dateOnlyUTC(d: Date): number {
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

// ─── SQL equivalents (D1 bulk queries) ──────────────────────────────
// Same semantics as isPublishLive() above, expressed as SQL for the
// feed/browse/search queries where pulling every row into JS just to
// filter would be wasteful. Keep these in lockstep with isPublishLive().

/**
 * The Garden's chronological sort key: a `publish:` DATE (SQLite
 * typeof = 'text') orders by that date; anything else (boolean, absent)
 * falls back to `created`, then row insertion time. Purely for ordering —
 * see `gardenIsLiveExpr` for the separate liveness gate.
 */
export function gardenOrderExpr(alias = "n."): string {
  return `COALESCE(
  CASE WHEN typeof(json_extract(${alias}frontmatter, '$.publish')) = 'text'
       THEN json_extract(${alias}frontmatter, '$.publish') END,
  json_extract(${alias}frontmatter, '$.created'),
  ${alias}created_at
)`;
}
export const GARDEN_ORDER_EXPR = gardenOrderExpr();

/**
 * SQL mirror of isPublishLive(): `publish: true` (JSON boolean, stored as
 * SQLite integer 1) → live; a `publish:` date → live once today is on or
 * after that date; `false` (integer 0), missing, or an unparseable value
 * → not live. Append to any WHERE clause that already scopes to
 * public/unlisted LISTINGS — never to a query the owner uses to manage
 * their own queue, which must show everything (live or scheduled) to be
 * useful.
 */
export function gardenIsLiveExpr(alias = "n."): string {
  const publishExpr = `json_extract(${alias}frontmatter, '$.publish')`;
  return `(
    (typeof(${publishExpr}) = 'integer' AND ${publishExpr} = 1)
    OR (
      typeof(${publishExpr}) = 'text'
      AND date(${publishExpr}) IS NOT NULL
      AND date(${publishExpr}) <= date('now')
    )
  )`;
}
export const GARDEN_IS_LIVE_EXPR = gardenIsLiveExpr();
