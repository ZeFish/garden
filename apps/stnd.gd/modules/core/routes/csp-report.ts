/**
 * POST /api/csp-report: where browsers send content-security-policy violations
 * (`report-uri` in the policy). Public by nature, so it only counts: short
 * fields, deduplicated, capped, rate-limited. Always answers 204.
 */
import { checkRateLimit } from "../models/RateLimit";
import { normaliseReports, recordReports } from "../models/cspReports";

export const prerender = false;

const noContent = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });

export async function POST({ request, locals }: any) {
  const db = locals?.root?.db;
  if (!db) return noContent();
  try {
    const ip = request.headers.get("cf-connecting-ip") || "anonymous";
    const limit = await checkRateLimit(db, `csp:${ip}`, 30, 60);
    if (!limit.allowed) return noContent();
    const text = (await request.text()).slice(0, 8000);
    await recordReports(db, normaliseReports(JSON.parse(text)));
  } catch {
    /* a malformed report is not worth an error */
  }
  return noContent();
}
