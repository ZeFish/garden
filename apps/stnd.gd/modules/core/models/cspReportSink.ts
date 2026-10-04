/**
 * Where the headers module's `/api/csp-report` sends what browsers report:
 * rate-limited per IP, then counted in D1 (`csp_reports`, read by the nightly check).
 */
import { checkRateLimit } from "./RateLimit";
import { recordReports } from "./cspReports";
import type { NormalisedReport } from "@stnd/server/cspReports";

export function makeCspReportSink(db: any) {
  return {
    async record(reports: NormalisedReport[], request: Request) {
      if (!db) return;
      const ip = request.headers.get("cf-connecting-ip") || "anonymous";
      const limit = await checkRateLimit(db, `csp:${ip}`, 30, 60);
      if (limit.allowed) await recordReports(db, reports);
    },
  };
}
