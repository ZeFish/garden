import { describe, it, expect } from "vitest";
import { normaliseReports } from "@stnd/server/cspReports";
import { recordReports, MAX_DISTINCT_REPORTS } from "../cspReports";
import { makeDb } from "../../../../workers/compost/__tests__/helpers/fakes";

describe("counting reports", () => {
  const r = (blocked: string) => normaliseReports({ "csp-report": { "effective-directive": "img-src", "blocked-uri": blocked, "document-uri": "https://x.test/p" } });

  it("counts the same violation once, with a growing count", async () => {
    const { db, sqlite } = makeDb();
    await recordReports(db, r("https://a.test/1.png"));
    await recordReports(db, r("https://a.test/2.png")); // same origin: same row
    await recordReports(db, r("https://b.test/1.png"));
    const rows = sqlite.prepare("SELECT blocked, count FROM csp_reports ORDER BY blocked").all();
    expect(rows.map((x: any) => [x.blocked, x.count])).toEqual([["https://a.test", 2], ["https://b.test", 1]]);
  });

  it("stops keeping new kinds when the table is full, but keeps counting known ones", async () => {
    const { db, sqlite } = makeDb();
    for (let i = 0; i < MAX_DISTINCT_REPORTS; i++) {
      sqlite.prepare("INSERT INTO csp_reports (key, directive, blocked) VALUES (?, 'img-src', ?)").run(`k${i}`, `b${i}`);
    }
    expect(await recordReports(db, r("https://new.test/x"))).toBe(0);
    expect(sqlite.prepare("SELECT COUNT(*) n FROM csp_reports").get().n).toBe(MAX_DISTINCT_REPORTS);
    sqlite.prepare("INSERT OR REPLACE INTO csp_reports (key, directive, blocked, disposition) VALUES ('img-src|https://old.test|report', 'img-src', 'https://old.test', 'report')").run();
    // the table now exceeds the cap by one, yet a known key is still counted
    await recordReports(db, r("https://old.test/x"));
    expect(sqlite.prepare("SELECT count FROM csp_reports WHERE key = 'img-src|https://old.test|report'").get().count).toBe(2);
  });
});
