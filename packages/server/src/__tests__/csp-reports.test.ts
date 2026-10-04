import { describe, it, expect } from "vitest";
import { blockedOrigin, normaliseReports } from "../cspReports";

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
