/**
 * Fixed-window rate limiter backed by D1 (table: rate_limits, migration 0008).
 *
 * Usage in an API route:
 *   const limited = await rateLimit(root.db, `ai:${user.id}`, 10, 60);
 *   if (limited) return limited; // 429 Response
 *
 * Fail-open by design: if the table is missing (migration not yet applied) or
 * D1 errors, the request is allowed and a warning is logged. Rate limiting
 * protects cost — it must never take the API down.
 */

import { getCorsHeaders } from "@stnd/server/cors";

export async function rateLimit(
  db: any,
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<Response | null> {
  try {
    const now = Math.floor(Date.now() / 1000);
    const windowStart = now - (now % windowSeconds);

    // One atomic upsert: reset the counter when the window rolled over,
    // increment it otherwise, and read back the resulting count.
    const row = await db
      .prepare(
        `INSERT INTO rate_limits (key, window_start, count)
         VALUES (?1, ?2, 1)
         ON CONFLICT(key) DO UPDATE SET
           count = CASE WHEN window_start = ?2 THEN count + 1 ELSE 1 END,
           window_start = ?2
         RETURNING count`,
      )
      .bind(key, windowStart)
      .first();

    if (row && row.count > limit) {
      const retryAfter = windowStart + windowSeconds - now;
      return new Response(
        JSON.stringify({
          error: `Rate limit exceeded (${limit}/${windowSeconds}s). Try again in ${retryAfter}s.`,
        }),
        {
          status: 429,
          headers: {
            "Content-Type": "application/json",
            "Retry-After": String(retryAfter),
            ...getCorsHeaders(),
          },
        },
      );
    }

    return null;
  } catch (err) {
    console.warn(`rate-limit: fail-open for "${key}":`, err);
    return null;
  }
}
