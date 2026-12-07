import { describe, it, expect } from "vitest";
import { buildContentSecurityPolicy, buildPermissionsPolicy, securityHeaders, withSecurityHeaders } from "../security";

const https = new URL("https://example.com/guide");
const REPORT_ONLY = "Content-Security-Policy-Report-Only";

describe("security headers", () => {
  it("gives a page the basics, HSTS and an enforced content policy by default", () => {
    const h = securityHeaders(https, "text/html; charset=utf-8");
    expect(h["X-Content-Type-Options"]).toBe("nosniff");
    expect(h["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["X-Frame-Options"]).toBe("SAMEORIGIN");
    expect(h["Strict-Transport-Security"]).toBe("max-age=31536000"); // no preload, no includeSubDomains
    expect(h["Content-Security-Policy"]).toBe(buildContentSecurityPolicy());
    expect(h[REPORT_ONLY]).toBeUndefined();
  });

  it("only watches when asked to, and sends no policy when off", () => {
    const watch = securityHeaders(https, "text/html", { csp: { mode: "report-only" } });
    expect(watch[REPORT_ONLY]).toBeTruthy();
    expect(watch["Content-Security-Policy"]).toBeUndefined();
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
    expect(directive(csp, "script-src")).not.toContain("https://cdn.jsdelivr.net");
    expect(directive(csp, "script-src")).not.toContain("https://cdnjs.cloudflare.com");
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

describe("permissions policy", () => {
  it("denies every feature unless an app asks for it", () => {
    expect(buildPermissionsPolicy()).toBe("camera=(), microphone=(), geolocation=(), payment=(), usb=()");
    expect(securityHeaders(new URL("https://x.test/"), "text/html")["Permissions-Policy"]).toBe(
      "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    );
  });

  it("lets an app allow its own origin for one feature and leaves the others denied", () => {
    const value = buildPermissionsPolicy({ camera: ["self"] });
    expect(value).toContain("camera=(self)");
    expect(value).toContain("microphone=()");
    expect(value).toContain("geolocation=()");
  });

  it("quotes other origins, and can drop a feature from the header", () => {
    expect(buildPermissionsPolicy({ camera: ["self", "https://scan.example.com"] })).toContain(
      'camera=(self "https://scan.example.com")',
    );
    expect(buildPermissionsPolicy({ usb: null })).not.toContain("usb");
  });

  it("reaches the response headers", () => {
    const headers = securityHeaders(new URL("https://x.test/"), "text/html", { permissionsPolicy: { camera: ["self"] } });
    expect(headers["Permissions-Policy"]).toContain("camera=(self)");
  });
});
