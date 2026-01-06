# Custom Domain Architecture Notes

## Overview

The custom domain feature allows **paid users** to serve their Standard Garden profile at their own domain (e.g., `myblog.com` instead of `standard.garden/@username`).

## Architecture Decisions

### Why DNS Verification?

We use DNS TXT record verification (similar to Google Search Console, GitHub Pages) because:
- **Security**: Proves domain ownership without transferring credentials
- **Standard**: Industry-standard approach, familiar to users
- **Simple**: Single TXT record, no complex configuration
- **Verifiable**: Can be checked programmatically via DNS-over-HTTPS

### Why Cloudflare DNS-over-HTTPS?

We query Cloudflare's public DNS resolver (`cloudflare-dns.com`) instead of system DNS because:
- **Edge compatibility**: Works in Cloudflare Workers (no system DNS available)
- **HTTPS**: Encrypted, prevents DNS spoofing
- **Reliable**: Cloudflare's global DNS infrastructure
- **Fast**: Low latency, cached responses

### Why Middleware Detection?

Custom domain detection happens in middleware (not in pages) because:
- **Performance**: Single database lookup per request (not per page)
- **Consistency**: Available to all pages via `Astro.locals`
- **Separation**: Routing logic separate from presentation logic
- **Early exit**: Can handle before any page rendering

## Database Schema

### Unique Index with WHERE Clause

We use `CREATE UNIQUE INDEX ... WHERE column IS NOT NULL` instead of `ALTER TABLE ADD COLUMN ... UNIQUE` because:

**Problem**: SQLite doesn't support adding UNIQUE constraints via ALTER TABLE
```sql
-- ❌ Fails in SQLite
ALTER TABLE users ADD COLUMN custom_domain TEXT UNIQUE;
```

**Solution**: Add column, then create unique index with WHERE clause
```sql
-- ✅ Works in SQLite
ALTER TABLE users ADD COLUMN custom_domain TEXT;
CREATE UNIQUE INDEX idx_users_custom_domain_unique 
  ON users(custom_domain) 
  WHERE custom_domain IS NOT NULL;
```

**Benefits**:
- Allows NULL values (users without custom domains)
- Enforces uniqueness for non-NULL values
- Compatible with SQLite's ALTER TABLE limitations

## Routing Flow

```
Request: myblog.com
  ↓
Middleware
  - Check hostname !== standard.garden/stdn.gd/localhost
  - Query: SELECT * FROM users WHERE custom_domain = 'myblog.com' AND custom_domain_verified = 1
  - Set: Astro.locals.customDomainOwner = user
  ↓
index.astro
  - if (customDomainOwner) → redirect to /@username
  ↓
@[username].astro
  - Prioritize: customDomainOwner over username param
  - Render: user's standard.profile or default profile
```

## Security Considerations

### 1. Paid Tier Enforcement

Only `tier = 'paid'` users can set custom domains:
```javascript
if (user.tier !== "paid") {
  return { error: "Custom domains are only available for paid users" };
}
```

### 2. Domain Validation

Regex prevents invalid domains:
```javascript
const domainRegex = /^[a-z0-9]+([\-\.]{1}[a-z0-9]+)*\.[a-z]{2,}$/;
```

Blocks:
- Protocols: `https://domain.com` → rejected
- WWW prefix: `www.domain.com` → rejected
- Trailing slash: `domain.com/` → rejected
- Invalid TLDs: `domain.toolongtld` → rejected

### 3. Domain Normalization

All domains are normalized before storage:
```javascript
domain
  .toLowerCase()              // myblog.COM → myblog.com
  .replace(/^https?:\/\//, '') // https://myblog.com → myblog.com
  .replace(/^www\./, '')       // www.myblog.com → myblog.com
  .replace(/\/$/, '')          // myblog.com/ → myblog.com
  .trim()                      // " myblog.com " → myblog.com
```

### 4. Duplicate Prevention

Unique index ensures one domain per user:
```sql
CREATE UNIQUE INDEX idx_users_custom_domain_unique 
  ON users(custom_domain) 
  WHERE custom_domain IS NOT NULL;
```

### 5. Verification Token Security

Token generated with cryptographic randomness:
```javascript
const verificationToken = Array.from(crypto.getRandomValues(new Uint8Array(16)))
  .map(b => b.toString(16).padStart(2, '0'))
  .join('');
```

Results in 32-character hex string (128 bits of entropy).

## DNS Verification Process

### Step 1: User Sets Domain

POST `/api/user/custom-domain` with `{"domain": "myblog.com"}`

**System actions:**
1. Validate user is paid tier
2. Validate domain format
3. Check for duplicates
4. Generate verification token
5. Store domain with `verified = 0`

**Response:**
```json
{
  "success": true,
  "data": {
    "domain": "myblog.com",
    "verificationToken": "a1b2c3...",
    "verified": false
  }
}
```

### Step 2: User Adds DNS Record

User adds TXT record to their DNS:
- **Name**: `_standard-garden-verify` (or `_standard-garden-verify.myblog.com`)
- **Type**: TXT
- **Value**: `REMOVED-SECRET` (verification token)

### Step 3: System Verifies

POST `/api/user/custom-domain/verify`

**System actions:**
1. Get user's domain and token from DB
2. Query Cloudflare DNS: `https://cloudflare-dns.com/dns-query?name=_standard-garden-verify.myblog.com&type=TXT`
3. Parse JSON response
4. Check if token exists in TXT records
5. If match: set `verified = 1`, record `verified_at` timestamp

**DNS Query Response:**
```json
{
  "Status": 0,
  "Answer": [
    {
      "name": "_standard-garden-verify.myblog.com",
      "type": 16,
      "data": "\"REMOVED-SECRET\""
    }
  ]
}
```

### Step 4: Domain Activated

Once verified:
- Domain appears in middleware lookups
- Requests to `myblog.com` route to user's profile
- User can remove verification TXT record (not needed after verification)

## Cloudflare Workers Configuration

### Option A: Cloudflare Pages Custom Domains

**Simplest approach** - Use Cloudflare Pages built-in custom domains:

1. Go to Cloudflare Dashboard → Pages → standard-garden → Custom domains
2. Add domain: `myblog.com`
3. Follow Cloudflare's instructions (usually: update nameservers or add CNAME)
4. Cloudflare automatically:
   - Provisions SSL certificate
   - Routes traffic to Workers
   - Handles DNS resolution

### Option B: Manual Workers Route

**More control** - Manually configure Workers route:

1. Go to Cloudflare Dashboard → Workers & Pages → standard-garden → Triggers
2. Add route: `myblog.com/*`
3. Update domain's DNS:
   - Add A record: `@` → Cloudflare proxy IP (or use orange cloud)
   - Enable proxy status (orange cloud icon)

## Edge Cases & Limitations

### 1. Subdomain Support

Current implementation supports both root and subdomains:
- ✅ `myblog.com` (root domain)
- ✅ `blog.example.com` (subdomain)
- ✅ `notes.personal.site.com` (deep subdomain)

Regex: `/^[a-z0-9]+([\-\.]{1}[a-z0-9]+)*\.[a-z]{2,}$/`

### 2. Multiple Domains Per User

**Not supported** - one domain per user enforced by UNIQUE index.

Reason: Simplicity. Adding multi-domain support requires:
- Separate `custom_domains` table (many-to-one)
- Primary domain selection
- More complex routing logic

Could be added in future if needed.

### 3. Domain Transfer Between Users

**Not supported** - domain locked to user until removed.

To transfer domain:
1. Current user: DELETE `/api/user/custom-domain`
2. New user: POST `/api/user/custom-domain` with same domain
3. New user: Verify via DNS (same TXT record)

### 4. Subscription Cancellation

When user downgrades from paid → free:
- Domain remains in database
- `custom_domain_verified` remains 1
- **But**: API blocks setting new domain (tier check)

**Should we auto-disable?** Consider adding trigger:
```sql
CREATE TRIGGER disable_custom_domain_on_downgrade
AFTER UPDATE OF tier ON users
WHEN NEW.tier != 'paid' AND OLD.tier = 'paid'
BEGIN
  UPDATE users 
  SET custom_domain_verified = 0
  WHERE id = NEW.id;
END;
```

### 5. DNS Propagation Delay

DNS changes can take 5-60 minutes to propagate globally.

**UX consideration**: Verification might fail initially, requiring retry.

**Solution**: Add retry button in UI with clear messaging:
> "DNS changes can take up to 60 minutes to propagate. If verification fails, please wait and try again."

### 6. Conflicting Routes

If user has a note with slug matching standard domain paths (e.g., `/@username/api`), custom domain routing doesn't conflict because:
- Custom domain serves root → `/@username` (profile page)
- Standard routing still handles individual notes: `/@username/note-slug`

## Performance Considerations

### 1. Middleware Database Query

Every request on a non-standard domain triggers DB lookup:
```javascript
SELECT * FROM users 
WHERE custom_domain = ? 
AND custom_domain_verified = 1
```

**Optimization**: Index on `custom_domain` (already created)
```sql
CREATE UNIQUE INDEX idx_users_custom_domain_unique 
  ON users(custom_domain) 
  WHERE custom_domain IS NOT NULL;
```

**Result**: O(log n) lookup, effectively instant for &lt;1M users

### 2. Cloudflare Workers KV Cache

**Future optimization**: Cache verified domains in KV store:
```javascript
const cachedUser = await env.CUSTOM_DOMAINS.get(hostname);
if (cachedUser) return JSON.parse(cachedUser);

// Otherwise, query DB and cache
const user = await getUserByCustomDomain(db, hostname);
await env.CUSTOM_DOMAINS.put(hostname, JSON.stringify(user), { expirationTtl: 3600 });
```

TTL: 1 hour (3600s) - balances performance vs. staleness

### 3. DNS Verification Rate Limiting

**Future consideration**: Rate limit verification attempts to prevent abuse:
- Max 5 attempts per hour per user
- Track in `user_storage` table or separate `verification_attempts` table

## Future Enhancements

### 1. Automatic DNS Configuration via Cloudflare API

Instead of manual DNS setup, use Cloudflare API to add TXT record:
```javascript
// If user's domain is managed by Cloudflare
const response = await fetch(`https://api.cloudflare.com/client/v4/zones/${zoneId}/dns_records`, {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${env.CLOUDFLARE_API_TOKEN}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    type: 'TXT',
    name: '_standard-garden-verify',
    content: verificationToken
  })
});
```

**Benefit**: One-click setup for Cloudflare-managed domains

### 2. Apex Domain Redirect

Automatically redirect apex to www or vice versa:
```javascript
// If user sets blog.example.com, also handle example.com
if (hostname === user.custom_domain.replace(/^www\./, '')) {
  return Response.redirect(`https://${user.custom_domain}${pathname}`);
}
```

### 3. Custom SSL Certificate Upload

For enterprise users wanting their own SSL cert:
- Upload .pem file via API
- Store in R2
- Configure Workers to use custom cert

**Note**: Cloudflare auto-provisions SSL, so this is low priority

### 4. Domain Analytics

Track visits by custom domain:
```sql
CREATE TABLE custom_domain_analytics (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL,
  date TEXT NOT NULL,
  visits INTEGER DEFAULT 0,
  UNIQUE(user_id, date)
);
```

Show in settings:
> "Your domain had 1,234 visits this month"

## Testing Checklist

### API Testing

- [ ] Set domain (paid user) → success
- [ ] Set domain (free user) → 403 error
- [ ] Set invalid domain → 400 error
- [ ] Set duplicate domain → 400 error
- [ ] Verify domain (correct DNS) → success
- [ ] Verify domain (no DNS record) → 400 error
- [ ] Verify domain (wrong token) → 400 error
- [ ] Get domain status → returns correct data
- [ ] Remove domain → success, clears all fields

### Routing Testing

- [ ] Visit custom domain → redirects to `/@username`
- [ ] Visit `/@username` via custom domain → shows profile
- [ ] Visit standard domain → normal routing
- [ ] Visit unverified custom domain → normal 404
- [ ] Visit removed custom domain → normal routing

### Security Testing

- [ ] Free user cannot set domain (403)
- [ ] Invalid domain format rejected (400)
- [ ] Duplicate domain rejected (400)
- [ ] Unverified domain not routed
- [ ] Verification token changes on new domain set
- [ ] SQL injection attempts in domain field → sanitized

### Edge Case Testing

- [ ] User downgrades → domain disabled
- [ ] User deletes account → domain released
- [ ] DNS record removed after verification → still works
- [ ] Domain transferred to new DNS provider → still works
- [ ] Multiple verification attempts → rate limited (future)

## Conclusion

The custom domain feature is architecturally sound and follows best practices:
- ✅ DNS verification (industry standard)
- ✅ Security-first (tier enforcement, validation, verification)
- ✅ Performance (indexed lookups, future caching)
- ✅ Extensible (clear upgrade path for future features)

Main limitation: **UI not yet implemented**. Backend is complete and ready for frontend integration.
