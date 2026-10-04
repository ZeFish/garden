/**
 * Security Headers core module
 *
 *  - Middleware: security headers (HSTS, nosniff, frame options, referrer and
 *    permissions policies, a content-security-policy) on every response.
 *    Policy lives in `@stnd/server/security`; an app extends it with
 *    `standard({ security: { csp: { extend: { "script-src": [...] } } } })`.
 *  - `/api/csp-report`: where the policy's violations are sent.
 *  - `/_headers`: the same basics as a Cloudflare headers file.
 */
export default {
  id: "stnd-headers",
  name: "Stnd :: Headers",
  description: "Security headers on every response, and the CSP violation report endpoint.",
  middleware: [{ entrypoint: "./middleware.js", order: -1000 }],
  routes: [
    {
      path: "/_headers",
      entrypoint: "./route.js",
    },
    {
      path: "/api/csp-report",
      entrypoint: "./csp-report.js",
    },
  ],
};
