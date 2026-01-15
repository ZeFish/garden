# Deployment Checklist for OTP KV Migration

This file tracks the manual deployment steps needed after merging the OTP KV migration PR.

## ✅ Code Changes (Complete)
- [x] Add KV binding to wrangler.toml
- [x] Update TypeScript definitions
- [x] Refactor Visitor.requestAuthChallenge() to use KV
- [x] Refactor Visitor.verifyAuthCode() to use KV
- [x] Add rate limiting with KV
- [x] Create migration to drop otp_codes table
- [x] Update documentation

## 🚀 Deployment Steps (Manual)

### 1. Create KV Namespace

```bash
# Development
wrangler kv:namespace create GARDEN_KV

# Production
wrangler kv:namespace create GARDEN_KV --env production

# Preview
wrangler kv:namespace create GARDEN_KV --env preview
```

### 2. Update wrangler.toml

Replace `placeholder-kv-namespace-id` in `wrangler.toml` with the actual KV namespace IDs from step 1.

For each environment:
- Development (top-level): Use dev KV namespace ID
- Production: Use production KV namespace ID  
- Preview: Use preview KV namespace ID

### 3. Deploy to Cloudflare Pages

```bash
# Build
cd apps/web
npm run build

# Deploy
wrangler pages deploy dist
```

### 4. Run Database Migration

After deployment, drop the obsolete `otp_codes` table:

```bash
# Development
wrangler d1 execute DB --file=apps/web/migrations/0010_drop_otp_codes_table.sql

# Production
wrangler d1 execute DB --env production --file=apps/web/migrations/0010_drop_otp_codes_table.sql
```

### 5. Test Authentication Flow

1. Request OTP code: Try logging in with an email
2. Check KV: Verify `otp:email@example.com` key exists with 10-minute TTL
3. Test rate limiting: Try requesting another code immediately (should fail)
4. Verify code: Complete login with the OTP code
5. Check KV: Verify `otp:email@example.com` key is deleted after use

### 6. Monitor

Watch Cloudflare dashboard for:
- KV read/write operations increase
- D1 read/write operations decrease (no more OTP queries)
- Authentication success rate remains stable

## 📊 Expected Impact

**Before:**
- ~3 D1 operations per authentication (INSERT, SELECT, DELETE)
- Manual cleanup required or stale rows accumulate

**After:**
- ~3 KV operations per authentication (PUT x2, GET, DELETE)
- Automatic expiration via TTL
- Built-in rate limiting

## 🔄 Rollback Plan

If issues arise:

```bash
# Revert the PR
git revert <commit-hash>

# Redeploy
npm run build
wrangler pages deploy dist
```

The old `otp_codes` table schema is still in `0000_complete_schema.sql`, so recreating it is straightforward if needed.

## 📝 Notes

- KV free tier: 100K reads, 1K writes, 1K deletes per day
- Expected usage: ~2-3K operations per day for 1000 daily authentications
- Well within free tier limits
- No migration of existing OTP codes needed (they expire in 10 minutes anyway)

---

**Status**: Ready for deployment  
**Date**: 2026-01-15  
**PR**: [Link to PR will be added]
