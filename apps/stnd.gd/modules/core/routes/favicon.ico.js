/**
 * Minimal handler for /favicon.ico
 *
 * - GET: returns inline SVG bytes as image/svg+xml (200)
 * - HEAD: returns headers only (200)
 * - OPTIONS: responds with allowed methods (204)
 * - POST/PUT/PATCH/DELETE: 405 Method Not Allowed (Allow: GET, HEAD)
 *
 * Rationale:
 * Some browsers always request /favicon.ico. If the file is missing the dev
 * server or middleware fallthroughs can produce confusing responses like
 * "[object Object]" or 503. Serving the SVG bytes directly keeps behavior
 * deterministic and lightweight (no Root/context initialization).
 */

const CACHE_HEADER = "public, max-age=86400, stale-while-revalidate=604800";
const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="#000">
  <style>@media (prefers-color-scheme: dark) { svg { fill: #fff; } }</style>
  <rect x="16" y="16" width="40" height="40"/><rect x="16" y="72" width="40" height="40"/><rect x="72" y="16" width="40" height="40"/><rect x="72" y="72" width="40" height="40"/>
</svg>`;

/**
 * GET handler - returns SVG favicon bytes directly.
 */
export async function GET() {
  return new Response(SVG, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": CACHE_HEADER,
    },
  });
}

/**
 * HEAD handler - returns the same headers as GET but no body.
 */
export function HEAD() {
  return new Response(null, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": CACHE_HEADER,
    },
  });
}

/**
 * OPTIONS - helpful for health checks / preflight; advertise allowed methods.
 */
export function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      Allow: "GET, HEAD",
    },
  });
}

/**
 * Other methods -> 405 Method Not Allowed
 */
function methodNotAllowed() {
  return new Response("Method Not Allowed", {
    status: 405,
    headers: { Allow: "GET, HEAD" },
  });
}

export function POST() {
  return methodNotAllowed();
}
export function PUT() {
  return methodNotAllowed();
}
export function PATCH() {
  return methodNotAllowed();
}
export function DELETE() {
  return methodNotAllowed();
}
