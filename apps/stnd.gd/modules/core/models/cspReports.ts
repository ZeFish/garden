/**
 * Normalising and counting content-security-policy violation reports.
 * A report is untrusted input from any browser: it is reduced to a few short
 * fields, deduplicated, and capped.
 */

export const MAX_DISTINCT_REPORTS = 300;

export interface NormalisedReport {
  key: string;
  directive: string;
  blocked: string;
  disposition: string;
  page: string;
}

const clip = (s: unknown, n: number) => String(s ?? "").slice(0, n);

/** `https://cdn.example.com/a/b.js?x=1` → `https://cdn.example.com`; `inline`, `eval`, `data`… stay as words. */
export function blockedOrigin(raw: unknown): string {
  const value = clip(raw, 300).trim();
  if (!value) return "unknown";
  if (/^(inline|eval|data|blob|self|wasm-eval|trusted-types-policy)$/i.test(value)) return value.toLowerCase();
  if (/^(data|blob):/i.test(value)) return value.split(":")[0].toLowerCase();
  try {
    const u = new URL(value);
    return u.origin === "null" ? clip(value.split("?")[0], 80) : u.origin;
  } catch {
    return clip(value.split(/[?#]/)[0], 80);
  }
}

function pagePath(raw: unknown): string {
  try {
    return clip(new URL(String(raw)).pathname, 120);
  } catch {
    return clip(String(raw ?? "").split(/[?#]/)[0], 120);
  }
}

/** Accepts the legacy `{ "csp-report": {…} }` body and the Reporting API array `[ { type, body } ]`. */
export function normaliseReports(body: unknown): NormalisedReport[] {
  const out: NormalisedReport[] = [];
  const entries: any[] = Array.isArray(body) ? body : [body];
  for (const entry of entries.slice(0, 20)) {
    const r = entry?.["csp-report"] ?? (entry?.type === "csp-violation" ? entry.body : null);
    if (!r || typeof r !== "object") continue;
    const directive = clip(r["effective-directive"] ?? r.effectiveDirective ?? r["violated-directive"] ?? r.violatedDirective, 60)
      .split(" ")[0]
      .toLowerCase();
    if (!directive) continue;
    const blocked = blockedOrigin(r["blocked-uri"] ?? r.blockedURL ?? r.blockedURI);
    const disposition = /enforce/i.test(clip(r.disposition, 20)) ? "enforce" : "report";
    out.push({
      key: `${directive}|${blocked}|${disposition}`,
      directive,
      blocked,
      disposition,
      page: pagePath(r["document-uri"] ?? r.documentURL ?? r.documentURI),
    });
  }
  return out;
}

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
