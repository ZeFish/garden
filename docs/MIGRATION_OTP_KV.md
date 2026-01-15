# OTP Migration: D1 → Cloudflare KV

**Date**: 2026-01-15  
**Status**: ✅ Complete  
**Impact**: Authentication flow (OTP code storage)

---

## Summary

Migrated OTP (One-Time Password) code storage from D1 (SQLite) to Cloudflare KV for improved performance, automatic cleanup, and built-in rate limiting.

## The Problem

The original D1 implementation had several inefficiencies:

1. **Manual Cleanup Required**: Had to check `expires_at` during queries and run periodic cleanup jobs
2. **Database Overhead**: Used precious D1 read/write quota for temporary data
3. **No Built-in Rate Limiting**: Required separate logic to prevent OTP spam
4. **Slower Queries**: Required complex SQL with date comparisons

## The Solution

Cloudflare KV is the **textbook use case** for temporary, short-lived data:

| Feature | Old Way (D1) | New Way (KV) |
|---------|--------------|--------------|
| **Storage** | `INSERT INTO otp_codes (email, code, expires_at)` | `await KV.put(key, code, { expirationTtl: 600 })` |
| **Retrieval** | `SELECT * WHERE ... AND expires_at > now()` | `await KV.get(key)` (null if expired) |
| **Cleanup** | Manual job or stale rows pile up | **Automatic** (TTL handles it) |
| **Rate Limiting** | Separate logic needed | Built-in via separate KV key with TTL |
| **Speed** | Database connection + query | Edge KV lookup |
| **Cost** | Uses D1 quota | Uses KV quota (cheaper for this use case) |

---

## Implementation Details

### Before (D1)

```typescript
// Store OTP
const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
await db.prepare("INSERT INTO otp_codes (email, code, expires_at) VALUES (?, ?, ?)")
  .bind(email, code, expiresAt)
  .run();

// Verify OTP
const result = await db.prepare(
  "SELECT * FROM otp_codes WHERE email = ? AND code = ? AND expires_at > datetime('now')"
).bind(email, code).first();

// Delete after use
await db.prepare("DELETE FROM otp_codes WHERE id = ?").bind(result.id).run();
```

### After (KV)

```typescript
// Store OTP (10-minute auto-expiration)
await env.GARDEN_KV.put(`otp:${email}`, code, { expirationTtl: 600 });

// Verify OTP (automatically returns null if expired)
const storedCode = await env.GARDEN_KV.get(`otp:${email}`);
if (storedCode && storedCode === code) {
  // Valid!
}

// Delete after use (prevent replay attacks)
await env.GARDEN_KV.delete(`otp:${email}`);
```

### Rate Limiting (Bonus)

```typescript
// Check if user requested code recently
const lastRequest = await env.GARDEN_KV.get(`rate_limit:${email}`);
if (lastRequest) {
  throw new Error("Please wait a minute before requesting another code.");
}

// Set 60-second cooldown
await env.GARDEN_KV.put(`rate_limit:${email}`, "1", { expirationTtl: 60 });
```

---

## Changes Made

### Files Modified

1. **`apps/web/wrangler.toml`**
   - Added `GARDEN_KV` binding for all environments (dev, preview, production)

2. **`apps/web/src/env.d.ts`**
   - Added `GARDEN_KV: KVNamespace` to TypeScript definitions

3. **`apps/web/src/garden/Visitor.ts`**
   - `requestAuthChallenge()`: Now uses KV with TTL, added rate limiting
   - `verifyAuthCode()`: Now uses KV get/delete instead of D1 query

4. **`apps/web/docs/SETUP.md`**
   - Added KV namespace creation instructions
   - Documented the architectural change

---

## Migration Steps

### For Existing Deployments

1. **Create KV Namespace**:
   ```bash
   wrangler kv:namespace create GARDEN_KV
   ```

2. **Update `wrangler.toml`**:
   - Replace `placeholder-kv-namespace-id` with the actual KV namespace ID from step 1

3. **Deploy**:
   ```bash
   npm run build
   wrangler pages deploy dist
   ```

4. **Cleanup (Optional)**:
   - The `otp_codes` table in D1 is no longer used
   - Old OTP codes will naturally expire (10-minute TTL)
   - You can drop the table in a future migration if desired:
     ```sql
     DROP TABLE IF EXISTS otp_codes;
     ```

---

## Testing

### Verify KV is Working

The authentication flow uses Astro Actions, not direct API endpoints. To test:

1. **Request OTP Code** (via UI or programmatically):
   - Open the application and navigate to the login flow
   - Enter an email address to trigger `requestAuthChallenge` action
   - Alternatively, call the action programmatically:
   ```javascript
   import { actions } from 'astro:actions';
   const result = await actions.requestAuthChallenge({ email: "test@example.com" });
   ```

2. **Check KV (in Wrangler Dashboard or CLI)**:
   ```bash
   wrangler kv:key list --namespace-id=REMOVED-SECRET
   ```
   
   You should see:
   - `otp:test@example.com` (with 10-minute TTL)
   - `rate_limit:test@example.com` (with 60-second TTL)

3. **Verify Rate Limiting**:
   - Try requesting another OTP immediately via the UI or action
   - Should get error: "Please wait 60 seconds before requesting another code."

4. **Verify Login** (via UI or programmatically):
   - Enter the OTP code received via email
   - This triggers the `verifyAuthCode` action
   - Alternatively, call the action programmatically:
   ```javascript
   import { actions } from 'astro:actions';
   const result = await actions.verifyAuthCode({ 
     email: "test@example.com",
     code: "123456" 
   });
   ```
   
   After successful login:
   - The `otp:test@example.com` key should be deleted from KV
   - A session cookie (`std_session`) should be set

---

## Performance Impact

### Expected Improvements

- **Faster OTP Verification**: KV lookup (~10ms) vs D1 query (~50ms)
- **No Cleanup Jobs**: Saves background worker invocations
- **Lower D1 Usage**: Frees up D1 quota for actual note storage
- **Better Rate Limiting**: Native KV expiration vs manual timestamp checks

### Resource Usage

**Before (D1 per 1000 authentications):**
- ~3000 D1 writes (INSERT OTP, DELETE OTP, cleanup job)
- ~2000 D1 reads (SELECT verification, SELECT cleanup check)

**After (KV per 1000 authentications):**
- ~2000 KV writes (PUT OTP, PUT rate limit)
- ~1000 KV reads (GET OTP)
- ~1000 KV deletes (DELETE after verification)
- 0 cleanup operations (automatic)

---

## Rollback Plan

If issues arise, revert these commits and redeploy. The D1 table still exists, so the old code will work immediately.

```bash
git revert <commit-hash>
npm run build
wrangler pages deploy dist
```

---

## Future Considerations

1. **Session Storage**: Could also move sessions to KV (currently in D1)
2. **API Key Cache**: Frequently accessed API keys could be cached in KV
3. **User Preferences Cache**: For faster page loads

---

## References

- [Cloudflare KV Documentation](https://developers.cloudflare.com/kv/)
- [GitHub Issue: "OTP code in KV"](https://github.com/ZeFish/Standard-Garden/issues/XXX)
- [Standard Garden AGENTS.md](../../AGENTS.md) - Architectural guidelines

---

**Author**: GitHub Copilot  
**Reviewer**: @ZeFish  
**Last Updated**: 2026-01-15
