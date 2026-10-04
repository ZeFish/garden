import { describe, it, expect } from "vitest";
import { buildContentSecurityPolicy, securityHeaders, withSecurityHeaders } from "../security";

const https = new URL("https://example.com/guide");
const REPORT_ONLY = "Content-Security-Policy-Report-Only";

describe("security headers", () => {
  it("gives a page the basics, HSTS and a report-only content policy by default", () => {
    const h = securityHeaders(https, "text/html; charset=utf-8");
    expect(h["X-Content-Type-Options"]).toBe("nosniff");
    expect(h["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["X-Frame-Options"]).toBe("SAMEORIGIN");
    expect(h["Strict-Transport-Security"]).toBe("max-age=31536000"); // no preload, no includeSubDomains
    expect(h[REPORT_ONLY]).toBe(buildContentSecurityPolicy());
    expect(h["Content-Security-Policy"]).toBeUndefined();
  });

  it("enforces only when asked, and sends no policy when off", () => {
    expect(securityHeaders(https, "text/html", { csp: { mode: "enforce" } })["Content-Security-Policy"]).toBeTruthy();
    expect(securityHeaders(https, "text/html", { csp: { mode: "enforce" } })[REPORT_ONLY]).toBeUndefined();
    const off = securityHeaders(https, "text/html", { csp: { mode: "off" } });
    expect(Object.keys(off).some((k) => /content-security/i.test(k))).toBe(false);
    expect(off["X-Content-Type-Options"]).toBe("nosniff");
  });

  it("sends nothing when disabled", () => {
    expect(securityHeaders(https, "text/html", { enabled: false })).toEqual({});
  });

  it("does not send a content policy with an image or JSON, nor HSTS over http", () => {
    expect(Object.keys(securityHeaders(https, "image/png")).some((k) => /content-security/i.test(k))).toBe(false);
    expect(Object.keys(securityHeaders(https, "application/json")).some((k) => /content-security/i.test(k))).toBe(false);
    expect(securityHeaders(new URL("http://localhost:4321/"), "text/html")["Strict-Transport-Security"]).toBeUndefined();
  });

  it("lets an app change HSTS and frame options, or drop them", () => {
    const h = securityHeaders(https, "text/html", { hsts: "max-age=63072000; includeSubDomains", frameOptions: false });
    expect(h["Strict-Transport-Security"]).toBe("max-age=63072000; includeSubDomains");
    expect(h["X-Frame-Options"]).toBeUndefined();
  });

  it("never adds the headers that would break other domains' use of the site", () => {
    const h = securityHeaders(https, "text/html");
    expect(h["Cross-Origin-Resource-Policy"]).toBeUndefined();
    expect(h["Cross-Origin-Opener-Policy"]).toBeUndefined();
  });

  it("keeps a header the route already set (a CDN route sandboxes SVG with its own policy)", () => {
    const res = new Response("<svg/>", { headers: { "Content-Type": "image/svg+xml", "Content-Security-Policy": "sandbox", "X-Content-Type-Options": "nosniff" } });
    const out = withSecurityHeaders(res, https);
    expect(out.headers.get("Content-Security-Policy")).toBe("sandbox");
    expect(out.headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
  });

  it("rebuilds a response whose headers are frozen, keeping its body and status", async () => {
    const frozen = new Response("hello", { status: 202, headers: { "Content-Type": "text/html" } });
    Object.defineProperty(frozen.headers, "set", { value: () => { throw new TypeError("immutable"); } });
    const out = withSecurityHeaders(frozen, https);
    expect(out.status).toBe(202);
    expect(await out.text()).toBe("hello");
    expect(out.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });
});

describe("content security policy", () => {
  const directive = (csp: string, name: string) => csp.split("; ").find((d) => d.startsWith(name + " "));

  it("covers the framework's own modules and the video embeds", () => {
    const csp = buildContentSecurityPolicy();
    expect(directive(csp, "script-src")).toContain("https://cdn.jsdelivr.net");
    expect(directive(csp, "font-src")).toContain("https://fonts.gstatic.com");
    expect(directive(csp, "frame-src")).toBe("frame-src https://www.youtube-nocookie.com https://player.vimeo.com");
    expect(csp).toMatch(/frame-ancestors 'self'/);
    expect(csp).toMatch(/base-uri 'self'/);
    expect(csp).toMatch(/report-uri \/api\/csp-report$/);
  });

  it("adds an app's sources to a directive, without duplicates, and can open a new one", () => {
    const csp = buildContentSecurityPolicy({
      extend: { "script-src": ["https://stats.example.com", "https://cdn.jsdelivr.net"], "manifest-src": ["'self'"] },
    });
    const scripts = directive(csp, "script-src")!;
    expect(scripts).toContain("https://stats.example.com");
    expect(scripts.match(/cdn\.jsdelivr\.net/g)).toHaveLength(1);
    expect(directive(csp, "manifest-src")).toBe("manifest-src 'self'");
  });

  it("replaces or removes a whole directive, and the report endpoint can move or go", () => {
    const csp = buildContentSecurityPolicy({
      directives: { "frame-src": ["'none'"], "worker-src": null },
      reportUri: false,
    });
    expect(directive(csp, "frame-src")).toBe("frame-src 'none'");
    expect(csp).not.toMatch(/worker-src/);
    expect(csp).not.toMatch(/report-uri/);
    expect(buildContentSecurityPolicy({ reportUri: "https://r.example.com/x" })).toMatch(/report-uri https:\/\/r\.example\.com\/x$/);
  });
});
