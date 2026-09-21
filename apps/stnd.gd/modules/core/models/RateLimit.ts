/**
 * Rate Limit helper backed by D1 (table: rate_limits).
 *
 * Fail-open by design: if D1 errors or the table is not found,
 * requests are allowed. Rate limiting protects cost and abuse;
 * it must never cause false-positive fatal server crashes.
 */

export interface RateLimitResult {
  allowed: boolean;
  count: number;
  limit: number;
  retryAfterSeconds: number;
}

export async function checkRateLimit(
  db: any,
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  try {
    if (!db) return { allowed: true, count: 0, limit, retryAfterSeconds: 0 };

    const now = Math.floor(Date.now() / 1000);
    const windowStart = now - (now % windowSeconds);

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

    const parsedCount = row && row.count !== undefined ? Number(row.count) : 1;
    const count = Number.isFinite(parsedCount) ? parsedCount : 1;
    const allowed = count <= limit;
    const retryAfterSeconds = allowed ? 0 : windowStart + windowSeconds - now;

    return {
      allowed,
      count,
      limit,
      retryAfterSeconds,
    };
  } catch (err) {
    console.warn(`RateLimit: fail-open for "${key}":`, err);
    return {
      allowed: true,
      count: 0,
      limit,
      retryAfterSeconds: 0,
    };
  }
}

export async function assertRateLimit(
  db: any,
  key: string,
  limit: number,
  windowSeconds: number,
  errorMessage?: string,
): Promise<void> {
  const result = await checkRateLimit(db, key, limit, windowSeconds);
  if (!result.allowed) {
    throw new Error(
      errorMessage ||
        `Rate limit exceeded (${limit}/${windowSeconds}s). Please try again in ${result.retryAfterSeconds}s.`,
    );
  }
}
