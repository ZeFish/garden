# Authentication Backend Setup Guide

## Prerequisites

- Cloudflare account
- Wrangler CLI installed (`npm install -g wrangler`)
- Node.js 18+ installed

## Step 1: Create D1 Database

```bash
# Create the database
npx wrangler d1 create standard-garden-auth

# Copy the database_id from the output and update wrangler.toml
```

Update `wrangler.toml` with the database ID:
```toml
[[d1_databases]]
binding = "DB"
database_name = "standard-garden-auth"
database_id = "YOUR_DATABASE_ID_HERE"  # Replace with actual ID
```

## Step 2: Run Database Migrations

```bash
# Apply the schema
npx wrangler d1 execute standard-garden-auth --file=src/workers/schema.sql

# Verify tables were created
npx wrangler d1 execute standard-garden-auth --command="SELECT name FROM sqlite_master WHERE type='table'"
```

Expected output: `users`, `otp_codes`, `sessions`

## Step 3: Set Environment Variables

### For Local Development

Create `.env` file:
```bash
# Generate a secure secret
openssl rand -base64 32

# Add to .env
JWT_SECRET=your-generated-secret-here
```

### For Production (Cloudflare)

```bash
# Set the JWT secret
npx wrangler secret put JWT_SECRET
# Paste your secret when prompted
```

## Step 4: Test Locally

```bash
# Start the worker locally
npx wrangler dev src/workers/auth.js

# In another terminal, test the challenge endpoint
curl -X POST http://localhost:8787/api/auth/challenge \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com"}'

# Expected response: {"success":true,"message":"Code sent to email"}
```

## Step 5: Configure Frontend

Update `astro.config.mjs` to add the API URL:

```javascript
export default defineConfig({
  integrations: [standard()],
  server: {
    port: 8083,
  },
  vite: {
    define: {
      'import.meta.env.PUBLIC_API_URL': JSON.stringify('http://localhost:8787')
    }
  }
});
```

For production, use your Worker URL:
```javascript
'import.meta.env.PUBLIC_API_URL': JSON.stringify('https://auth.standard.garden')
```

## Step 6: Deploy to Cloudflare

```bash
# Deploy the worker
npx wrangler deploy src/workers/auth.js

# Note the worker URL from the output
```

## Step 7: Configure Domain (Optional)

In Cloudflare Dashboard:
1. Go to Workers & Pages → Your Worker
2. Click "Triggers" tab
3. Add Custom Domain: `auth.standard.garden`

Update frontend to use: `https://auth.standard.garden`

## Testing the Complete Flow

1. Start Astro dev server: `npm run dev`
2. Start Worker locally: `npx wrangler dev src/workers/auth.js` (in another terminal)
3. Open browser to `http://localhost:8083`
4. Press `Cmd+K` → Type `::login`
5. Enter your email
6. Check email for OTP code
7. Enter code → Should see success toast
8. Press `Cmd+K` → Type `::account` → Should see your passport

## Troubleshooting

### Email not sending
- Check Worker logs: `npx wrangler tail`
- Verify MailChannels is working (may need to verify domain)
- For testing, check the OTP code in D1:
  ```bash
  npx wrangler d1 execute standard-garden-auth --command="SELECT * FROM otp_codes ORDER BY created_at DESC LIMIT 5"
  ```

### CORS errors
- Ensure `Access-Control-Allow-Origin` is set correctly in `auth.js`
- For production, restrict to your domain: `'Access-Control-Allow-Origin': 'https://standard.garden'`

### Session not persisting
- Check browser cookies in DevTools
- Verify `credentials: 'include'` is set in fetch calls
- Ensure cookie domain matches your site

## Security Checklist

- [ ] JWT_SECRET is strong and secret (32+ characters)
- [ ] CORS restricted to your domain in production
- [ ] HTTPS enabled (automatic with Cloudflare)
- [ ] Rate limiting implemented (TODO for v2)
- [ ] OTP codes expire after 10 minutes ✓
- [ ] Session cookies are HttpOnly and Secure ✓

## Next Steps

- Add rate limiting to prevent abuse
- Implement Passkey/WebAuthn for biometric login
- Add Stripe integration for billing
- Implement API key generation for Obsidian plugin
