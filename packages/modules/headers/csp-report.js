import { normaliseReports } from "@stnd/server/cspReports";
import Log from "@stnd/log";

export const prerender = false;

const log = Log({ scope: "CSP" });
const noContent = () =>
  new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });

/**
 * POST /api/csp-report — where browsers send content-security-policy violations
 * (`report-uri` in the policy). Public by nature, so it only reduces the report
 * to a few short fields and always answers 204.
 *
 * An app that wants the reports counted sets `locals.cspReports` from its own
 * middleware: `{ record(reports, request): Promise<void> }` (it owns rate
 * limiting and storage). Without one, each report is logged.
 */
export async function POST({ request, locals }) {
  try {
    const text = (await request.text()).slice(0, 8000);
    const reports = normaliseReports(JSON.parse(text));
    if (!reports.length) return noContent();
    if (locals?.cspReports?.record) await locals.cspReports.record(reports, request);
    else for (const r of reports) log.warn("CSP violation", r);
  } catch {
    /* a malformed report is not worth an error */
  }
  return noContent();
}
