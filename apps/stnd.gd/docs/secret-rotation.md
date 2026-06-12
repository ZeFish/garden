# Secret Rotation Runbook

> Created 2026-06-11 after the security audit. The following secrets were
> committed in plaintext in `wrangler.toml` and are **in git history forever**:
> `RESEND_API_KEY`, `JWT_SECRET`, `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_SECRET`.
> Treat all four as compromised until rotated.

## How secrets work now

- **Local dev** → `.dev.vars` (gitignored). Read by `wrangler dev` and by
  Astro's cloudflare platformProxy during `pnpm dev`.
- **Deployed workers** → `wrangler secret put <NAME>` (stored encrypted by
  Cloudflare, never in the repo).
- `wrangler.toml` only contains **public** values (PUBLIC_API_URL,
  GOOGLE_CLIENT_ID, account id, site URLs).

## Which worker is production? — RESOLVED (2026-06-11)

Verified via `wrangler deployments list`: the top-level worker **`garden`** is
the only worker that exists on the account — it is production. The old
`[env.production]` ("standard-garden") and `[env.preview]` workers were never
created; those dead config blocks have been removed from `wrangler.toml`.

So: plain commands, no `--env` flag needed anywhere:

```bash
wrangler secret put JWT_SECRET   # targets "garden" = production
```

## Rotation steps (in order)

### 1. Generate new random secrets
```bash
openssl rand -base64 48   # → new JWT_SECRET
openssl rand -base64 32   # → new BETTER_AUTH_SECRET
```
**Effect:** rotating JWT_SECRET / BETTER_AUTH_SECRET invalidates every active
session — all users (you) must log in again. Acceptable; do it.

### 2. Rotate the dashboard keys
- **Resend** → resend.com → API Keys → revoke `re_EXN1d3ue…`, create new.
- **Google OAuth** → console.cloud.google.com → Credentials → the OAuth client
  → reset secret (client *ID* is public and unchanged).

### 3. Set everything on the deployed worker(s)
```bash
cd apps/stnd.gd
wrangler secret put JWT_SECRET
wrangler secret put BETTER_AUTH_SECRET
wrangler secret put RESEND_API_KEY
wrangler secret put GOOGLE_CLIENT_SECRET
wrangler secret put ANTHROPIC_API_KEY   # verify it's set — /api/ai/theme needs it
```

### 4. Update `.dev.vars` with the new values

### 5. Deploy
```bash
pnpm deploy:prod
```
**Order matters:** secrets must be set *before* this deploy — the cleaned
`wrangler.toml` no longer carries them as vars, so a deploy without step 3
leaves the worker without credentials.

### 6. Verify
- Log in (email OTP) → Resend + BETTER_AUTH ok
- Google login → GOOGLE_CLIENT_SECRET ok
- Obsidian plugin: panel → Generate (AI) → ANTHROPIC_API_KEY ok

## Never again
- Pre-commit guard idea: `git diff --cached wrangler.toml | grep -E "(SECRET|API_KEY|sk_|re_|GOCSPX)"` in a hook.
- Rule of thumb: if a value would hurt published on a billboard, it goes in
  `wrangler secret put` / `.dev.vars`, never in a tracked file.
