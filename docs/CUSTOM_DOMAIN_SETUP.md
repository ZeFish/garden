# Custom Domain Setup Guide

Standard Garden allows **paid users** to use their own custom domain for their profile page. Instead of sharing `standard.garden/@username`, you can share `yourdomain.com`.

## Prerequisites

- **Paid subscription** to Standard Garden ($4/month)
- **Domain name** registered with any domain registrar
- **DNS access** to add TXT records

## Overview

When you set up a custom domain:

1. Your `standard.profile` page will be served at `yourdomain.com`
2. Your profile will be accessible at the root of your domain
3. Your notes will still be accessible via their standard URLs (`/@username/slug`)

## Step 1: Set Your Custom Domain

1. Log in to your Standard Garden account
2. Navigate to **Settings** (coming soon in UI)
3. Enter your domain name (e.g., `myblog.com`)
4. Click **"Set Custom Domain"**

**Via API:**

```bash
curl -X POST https://standard.garden/api/user/custom-domain \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer REMOVED-SECRET" \
  -d '{"domain": "yourdomain.com"}'
```

**Response:**

```json
{
  "success": true,
  "message": "Custom domain set successfully. Please verify ownership.",
  "data": {
    "domain": "yourdomain.com",
    "verificationToken": "REMOVED-SECRET",
    "verified": false
  }
}
```

## Step 2: Verify Domain Ownership

To prevent unauthorized use of domains, you must prove you own the domain by adding a DNS TXT record.

### Add DNS TXT Record

Go to your domain registrar's DNS management panel (e.g., Namecheap, GoDaddy, Cloudflare DNS) and add:

**Type:** TXT  
**Name:** `_standard-garden-verify` (or `_standard-garden-verify.yourdomain.com`)  
**Value:** `[your-verification-token]` (from Step 1 response)  
**TTL:** 3600 (or default)

### Example DNS Configuration

| Type | Name | Value | TTL |
|------|------|-------|-----|
| TXT | `_standard-garden-verify` | `a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6` | 3600 |

**Note:** DNS changes can take 5-60 minutes to propagate. You can check propagation at [whatsmydns.net](https://www.whatsmydns.net/).

### Verify Via API

Once your DNS record is live, verify your domain:

```bash
curl -X POST https://standard.garden/api/user/custom-domain/verify \
  -H "Authorization: Bearer REMOVED-SECRET"
```

**Success Response:**

```json
{
  "success": true,
  "message": "Domain verified successfully! You can now use your custom domain.",
  "data": {
    "domain": "yourdomain.com",
    "verified": true
  }
}
```

**Failure Response:**

```json
{
  "success": false,
  "error": "Domain verification failed",
  "details": "Please add a TXT record at _standard-garden-verify.yourdomain.com with value: a1b2c3d4...",
  "instructions": {
    "record": "_standard-garden-verify",
    "type": "TXT",
    "value": "REMOVED-SECRET"
  }
}
```

## Step 3: Configure Cloudflare Workers

For your custom domain to actually work, you need to configure Cloudflare Workers to route requests to Standard Garden.

### Option A: Using Cloudflare Pages (Recommended)

If you're using Cloudflare Pages for hosting:

1. Go to **Cloudflare Dashboard** → **Pages**
2. Select your Standard Garden project
3. Go to **Settings** → **Custom Domains**
4. Click **"Set up a custom domain"**
5. Enter your domain: `yourdomain.com`
6. Follow Cloudflare's instructions to update your domain's nameservers

**Cloudflare will automatically:**
- Provision SSL certificate
- Handle DNS resolution
- Route requests to Standard Garden Workers

### Option B: Using Cloudflare Workers (Advanced)

If you want more control, you can manually configure Workers routes:

1. Go to **Cloudflare Dashboard** → **Workers & Pages**
2. Select your Standard Garden Worker
3. Go to **Settings** → **Triggers** → **Routes**
4. Add route: `yourdomain.com/*`
5. Save

**Update your domain's DNS:**
- Add an **A record** pointing to Cloudflare's proxy IP (or use Cloudflare DNS proxy)
- Ensure **Proxy status** is enabled (orange cloud)

## Step 4: Test Your Custom Domain

Visit your custom domain in a browser:

```
https://yourdomain.com
```

You should see your `standard.profile` page displayed at the root!

## Managing Your Custom Domain

### Check Status

```bash
curl https://standard.garden/api/user/custom-domain \
  -H "Authorization: Bearer REMOVED-SECRET"
```

**Response:**

```json
{
  "success": true,
  "data": {
    "domain": "yourdomain.com",
    "verified": true,
    "verificationToken": null,
    "verifiedAt": "2025-12-28T01:15:00.000Z"
  }
}
```

### Remove Custom Domain

```bash
curl -X DELETE https://standard.garden/api/user/custom-domain \
  -H "Authorization: Bearer REMOVED-SECRET"
```

**Response:**

```json
{
  "success": true,
  "message": "Custom domain removed successfully"
}
```

## Troubleshooting

### DNS Verification Failing

**Problem:** `Domain verification failed` error

**Solutions:**
1. **Wait for DNS propagation** (5-60 minutes)
2. **Check your DNS record** using `dig` or [MXToolbox](https://mxtoolbox.com/SuperTool.aspx):
   ```bash
   dig TXT _standard-garden-verify.yourdomain.com
   ```
3. **Ensure the TXT value matches exactly** (no extra quotes or spaces)
4. **Try with full domain name** instead of subdomain: `_standard-garden-verify.yourdomain.com`

### Custom Domain Not Loading

**Problem:** Visiting `yourdomain.com` doesn't show your Standard Garden profile

**Solutions:**
1. **Check DNS A record**: Ensure it points to Cloudflare's proxy
2. **Verify Cloudflare Worker route**: Ensure route is configured for your domain
3. **Check domain verification**: Ensure `verified = true` via API
4. **Clear browser cache**: Try incognito/private mode
5. **Check SSL certificate**: Ensure HTTPS is working (Cloudflare auto-provisions)

### Only Paid Users Allowed

**Problem:** `Custom domains are only available for paid users`

**Solution:**
- Upgrade to a paid subscription ($4/month)
- Visit your settings or billing page to upgrade
- Once upgraded, try setting your custom domain again

## Security Notes

- **Only verified domains** are served. Unverified domains will not route traffic.
- **One domain per user**. You cannot set multiple custom domains.
- **HTTPS enforced**. Cloudflare automatically provisions SSL certificates.
- **Downgrade protection**. If you downgrade from paid to free, your custom domain will be disabled.

## API Reference

### GET /api/user/custom-domain

Get current custom domain status.

**Authentication:** Required (JWT token)

**Response:**
```json
{
  "success": true,
  "data": {
    "domain": "yourdomain.com",
    "verified": true,
    "verificationToken": null,
    "verifiedAt": "2025-12-28T01:15:00.000Z"
  }
}
```

### POST /api/user/custom-domain

Set a new custom domain.

**Authentication:** Required (JWT token, paid tier)

**Request Body:**
```json
{
  "domain": "yourdomain.com"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Custom domain set successfully. Please verify ownership.",
  "data": {
    "domain": "yourdomain.com",
    "verificationToken": "REMOVED-SECRET",
    "verified": false
  }
}
```

### POST /api/user/custom-domain/verify

Verify domain ownership via DNS TXT record.

**Authentication:** Required (JWT token)

**Response:**
```json
{
  "success": true,
  "message": "Domain verified successfully! You can now use your custom domain.",
  "data": {
    "domain": "yourdomain.com",
    "verified": true
  }
}
```

### DELETE /api/user/custom-domain

Remove custom domain.

**Authentication:** Required (JWT token)

**Response:**
```json
{
  "success": true,
  "message": "Custom domain removed successfully"
}
```

## Best Practices

1. **Use a subdomain if you have an existing site**: `blog.yourdomain.com` instead of `yourdomain.com`
2. **Keep your DNS records simple**: Only add required records
3. **Use Cloudflare DNS**: For best integration with Cloudflare Workers
4. **Monitor your subscription**: Custom domain will be disabled if subscription lapses

## Support

If you encounter issues:
- Check this documentation first
- Review the troubleshooting section
- Contact support at support@standard.garden
- Visit our GitHub issues: https://github.com/ZeFish/Standard-Garden/issues

---

*Last updated: 2025-12-28*
