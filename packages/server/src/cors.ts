/**
 * Centralized CORS configuration for Standard Framework
 * All API endpoints should use these headers for consistent CORS handling
 */

/**
 * Get CORS headers for a request
 * @param {Request} request - The incoming request
 * @param {string[]} allowedOrigins - List of allowed origins
 * @param {boolean} credentials - Whether to allow credentials
 * @returns {object} CORS headers object
 */
export function getCorsHeaders(
  request,
  allowedOrigins = [],
  credentials = true,
) {
  const origin = request.headers.get("origin");
  const isAllowed = allowedOrigins.includes(origin);

  // Use the origin if allowed, otherwise use the first allowed origin (if any)
  const allowedOrigin = isAllowed ? origin : allowedOrigins[0] || "*";

  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, Cookie",
    ...(credentials && { "Access-Control-Allow-Credentials": "true" }),
  };
}

/**
 * Handle CORS preflight request
 * @param {Request} request - The incoming request
 * @param {string[]} allowedOrigins - List of allowed origins
 * @returns {Response} Preflight response
 */
export function handleCorsPreFlight(request, allowedOrigins = []) {
  const headers = getCorsHeaders(request, allowedOrigins);
  return new Response(null, {
    status: 204,
    headers,
  });
}

/**
 * Check if request origin is allowed
 * @param {Request} request - The incoming request
 * @param {string[]} allowedOrigins - List of allowed origins
 * @returns {boolean} Whether origin is allowed
 */
export function isOriginAllowed(request, allowedOrigins = []) {
  const origin = request.headers.get("origin");
  return allowedOrigins.includes(origin);
}

export default {
  getCorsHeaders,
  handleCorsPreFlight,
  isOriginAllowed,
};
