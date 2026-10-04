import { describe, it, expect } from "vitest";
import { CONTENT_SECURITY_POLICY, CSP_MODE, securityHeaders, withSecurityHeaders } from "../securityHeaders";

const https = new URL("https://standard.garden/guide");

describe("security headers", () => {
  it("gives a page the basics, HSTS and a content policy", () => {
    const h = securityHeaders(https, "text/html; charset=utf-8");
    expect(h["X-Content-Type-Options"]).toBe("nosniff");
    expect(h["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["X-Frame-Options"]).toBe("SAMEORIGIN");
    expect(h["Strict-Transport-Security"]).toBe("max-age=31536000"); // no preload, no includeSubDomains
    const csp = h[CSP_MODE === "enforce" ? "Content-Security-Policy" : "Content-Security-Policy-Report-Only"];
    expect(csp).toBe(CONTENT_SECURITY_POLICY);
  });

  it("does not send a content policy with an image or JSON, nor HSTS over http", () => {
    expect(Object.keys(securityHeaders(https, "image/png")).some((k) => /content-security/i.test(k))).toBe(false);
    expect(Object.keys(securityHeaders(https, "application/json")).some((k) => /content-security/i.test(k))).toBe(false);
    expect(securityHeaders(new URL("http://localhost:4321/"), "text/html")["Strict-Transport-Security"]).toBeUndefined();
  });

  it("lets the video embeds of a note through, and nothing else in frames", () => {
    expect(CONTENT_SECURITY_POLICY).toMatch(/frame-src https:\/\/www\.youtube-nocookie\.com https:\/\/player\.vimeo\.com/);
    expect(CONTENT_SECURITY_POLICY).toMatch(/frame-ancestors 'self'/);
    expect(CONTENT_SECURITY_POLICY).toMatch(/base-uri 'self'/);
  });

  it("never adds the headers that would break personal domains", () => {
    const h = securityHeaders(https, "text/html");
    expect(h["Cross-Origin-Resource-Policy"]).toBeUndefined();
    expect(h["Cross-Origin-Opener-Policy"]).toBeUndefined();
    expect(h["Strict-Transport-Security"]).not.toMatch(/preload|includeSubDomains/);
  });

  it("keeps a header the route already set (the CDN sandboxes SVG with its own policy)", () => {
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
