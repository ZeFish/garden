import { describe, it, expect } from "vitest";
import { blockedOrigin, normaliseReports, recordReports, MAX_DISTINCT_REPORTS } from "../cspReports";
import { makeDb } from "../../../../workers/compost/__tests__/helpers/fakes";

describe("normalising a report", () => {
  it("keeps an origin, never a path or a query", () => {
    expect(blockedOrigin("https://cdn.example.com/a/b.js?token=secret#x")).toBe("https://cdn.example.com");
    expect(blockedOrigin("inline")).toBe("inline");
    expect(blockedOrigin("data:image/png;base64,AAAA")).toBe("data");
    expect(blockedOrigin("")).toBe("unknown");
  });

  it("reads the legacy body and the Reporting API body alike", () => {
    const legacy = { "csp-report": { "document-uri": "https://standard.garden/guide?x=1", "effective-directive": "script-src-elem", "blocked-uri": "https://cdn.jsdelivr.net/npm/x.js", disposition: "report" } };
    const modern = [{ type: "csp-violation", body: { documentURL: "https://standard.garden/pro", effectiveDirective: "font-src", blockedURL: "https://fonts.gstatic.com/a.woff2", disposition: "enforce" } }];
    expect(normaliseReports(legacy)).toEqual([{ key: "script-src-elem|https://cdn.jsdelivr.net|report", directive: "script-src-elem", blocked: "https://cdn.jsdelivr.net", disposition: "report", page: "/guide" }]);
    expect(normaliseReports(modern)[0]).toMatchObject({ directive: "font-src", blocked: "https://fonts.gstatic.com", disposition: "enforce", page: "/pro" });
  });

  it("ignores anything that is not a report, and caps a batch", () => {
    expect(normaliseReports({ nonsense: true })).toEqual([]);
    expect(normaliseReports(null)).toEqual([]);
    const many = Array.from({ length: 100 }, (_, i) => ({ "csp-report": { "effective-directive": "img-src", "blocked-uri": `https://h${i}.test/x` } }));
    expect(normaliseReports(many).length).toBe(20);
  });
});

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
