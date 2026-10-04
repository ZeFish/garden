/**
 * Counting content-security-policy violation reports in D1.
 * Normalising them is the framework's job (`@stnd/server/cspReports`); a report
 * is untrusted input from any browser, so only a capped number of distinct kinds is kept.
 */
import type { NormalisedReport } from "@stnd/server/cspReports";

export const MAX_DISTINCT_REPORTS = 300;

/** Count the reports; a new kind is only kept while there is room. */
export async function recordReports(db: any, reports: NormalisedReport[]): Promise<number> {
  if (!db || !reports.length) return 0;
  const row = await db.prepare("SELECT COUNT(*) AS n FROM csp_reports").first();
  let room = MAX_DISTINCT_REPORTS - Number(row?.n || 0);
  let kept = 0;
  for (const r of reports) {
    const known = await db.prepare("SELECT 1 AS x FROM csp_reports WHERE key = ?").bind(r.key).first();
    if (!known) {
      if (room <= 0) continue;
      room -= 1;
    }
    await db
      .prepare(
        `INSERT INTO csp_reports (key, directive, blocked, disposition, sample_page)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET count = count + 1, last_seen = datetime('now')`,
      )
      .bind(r.key, r.directive, r.blocked, r.disposition, r.page)
      .run();
    kept += 1;
  }
  return kept;
}
