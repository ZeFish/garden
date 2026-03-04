# Standard Garden Database Migrations

## Overview

This directory contains the database migration files for Standard Garden. The migrations are applied sequentially in alphanumeric order by Cloudflare D1 (via Wrangler).

## Migration Structure

### 0000_complete_schema.sql - Baseline Schema (v1.0)

**Purpose**: Complete baseline database schema with all tables, columns, indexes, triggers, and sample data.

**Includes**:

- Core tables: `users`, `sessions`, `notes`, `attachments`, `edges`, `note_views`, `referrers`
- Full-text search: `search_index` (FTS5)
- All user columns:
  - Base: `id`, `email`, `username`, `api_key_hash`, `tier`, `lang`, `settings`, `custom_css`, etc.
  - Email-to-note: `email_address`, `email_token`
  - Stripe: `stripe_customer_id`, `stripe_subscription_id`, `subscription_status`, etc.
  - Custom domains: `custom_domain`, `custom_domain_verified`, `custom_domain_verification_token`, etc.
  - Moderation: `role` (user/moderator/admin)
- All note columns:
  - Base: `nano_id`, `slug`, `owner_id`, `title`, `content`, `visibility`, etc.
  - Content scoring: `content_score` (REAL, 0.0-1.0 range)
  - Theming: `theme` (no CHECK constraint, allows custom themes)
  - Frontmatter: `frontmatter` (serialized JSON)
- Comprehensive indexes (basic + performance optimization)
- Automated triggers (search index sync, anonymous expiration, etc.)
- Default users (anonymous, testuser) and sample notes

**Important**: This is the ONLY migration required for a fresh database. It contains everything needed to run Standard Garden.

### 0001_update_test_user.sql - Test User Update

**Purpose**: Updates the default test user (id=2) credentials.

**Changes**:

- Sets username to 'francis'
- Sets email to 'francisfontaine@gmail.com'
- Creates `migrations_audit` table for tracking
- Idempotent and safe to run multiple times

### 0002_seed_garden.sql - Development Seed Data

**Purpose**: Populates the database with 20 interconnected notes for testing.

**Creates**:

- Rich graph of notes with wiki-style backlinks
- Examples of all six Temperaments (themes)
- Interconnected content for testing Mycelium (discovery network)
- All owned by testuser (id=2)

**Use Cases**:

- Local development and testing
- Demonstrating backlinks and related notes
- Testing theme rendering
- Validating search and discovery features

### 0003_drop_otp_codes_table.sql - OTP Migration

**Purpose**: Removes the legacy `otp_codes` table.

**Reason**: OTP codes are now stored in Cloudflare KV with automatic TTL expiration instead of D1 database.

**Important**: Wait at least 10 minutes after deploying KV-based auth before running this migration to ensure all in-flight OTP codes have expired.

**See**: `docs/MIGRATION_OTP_KV.md` for details.

## Migration History

### Consolidated (2026-01-16)

The following migrations were **consolidated into 0000_complete_schema.sql**:

- ~~`0001_add_email_address.sql`~~ - Email-to-note columns (now in baseline)
- ~~`0001_add_stripe_fields.sql`~~ - Stripe subscription columns (now in baseline)
- ~~`0001_performance_indexes.sql`~~ - Performance indexes (now in baseline)
- ~~`0002_add_custom_domain_fields.sql`~~ - Custom domain columns (now in baseline)
- ~~`0004_update_content_score_to_real.sql`~~ - Content score as REAL (now in baseline)
- ~~`0006_remove_theme_constraint.sql`~~ - Theme without constraint (now in baseline)
- ~~`0007_add_user_role.sql`~~ - User role column (now in baseline)
- ~~`0008_add_frontmatter_column.sql`~~ - Frontmatter column (now in baseline)

**Rationale**: These migrations only added columns or indexes. Consolidating them into the baseline simplifies fresh deployments and eliminates redundant ALTER TABLE operations.

## Applying Migrations

### Local Development

```bash
# Reset local database (drops and recreates)
npm run db:reset:local

# Apply migrations manually
cd apps/web
npx wrangler d1 migrations apply standard-garden --local
```

### Production

```bash
# Apply migrations to remote database
cd apps/web
npx wrangler d1 migrations apply standard-garden --remote
```

### Fresh Database Setup

For a new database, only `0000_complete_schema.sql` is required. The other migrations are optional:

- `0001_update_test_user.sql` - Only needed if you want custom test user credentials
- `0002_seed_garden.sql` - Only needed for development/testing with sample data
- `0003_drop_otp_codes_table.sql` - Only needed if upgrading from old schema with otp_codes table

## Best Practices

### Creating New Migrations

1. **Never modify existing migrations** - They may have already been applied
2. **Use sequential numbering** - Next migration should be `0004_description.sql`
3. **Include metadata** - Add migration number, date, and purpose as comments
4. **Make idempotent** - Use `IF EXISTS`, `IF NOT EXISTS`, `OR IGNORE` where possible
5. **Test locally first** - Always test with `--local` before applying to production
6. **Document changes** - Update this README when adding migrations

### Migration Types

- **Schema Changes**: Add/modify tables, columns, indexes
- **Data Migrations**: Update existing data (use with caution)
- **Seed Data**: Insert test/example data (local development only)
- **Cleanup**: Remove obsolete tables/columns (document why)

### SQLite Limitations

- Cannot `ALTER COLUMN` directly - must recreate table
- Cannot `DROP COLUMN` - must recreate table
- Cannot add `UNIQUE` constraint via `ALTER TABLE` - use unique index instead
- Use `DROP TRIGGER` before recreating table, then `CREATE TRIGGER` after

## Troubleshooting

### Migration Already Applied

If a migration is already applied, Wrangler will skip it. Check with:

```bash
npx wrangler d1 migrations list standard-garden --local
```

### Reset Required

If migrations are out of sync, reset the database:

```bash
npm run db:reset:local  # Local
npm run db:reset        # Remote (⚠️ DESTRUCTIVE)
```

### Manual SQL Execution

For testing or one-off queries:

```bash
npx wrangler d1 execute standard-garden --local --command="SELECT * FROM users;"
```

## Related Documentation

- `/docs/MIGRATION_OTP_KV.md` - Details on OTP code migration to Cloudflare KV
- `wrangler.toml` - Database configuration and bindings
- `scripts/reset-database.js` - Database reset automation

## Version History

- **v1.0** (2026-01-16): Consolidated baseline schema with all features
- **v0.9** (2025-01-20): Initial modular migrations

---

**Last Updated**: 2026-01-16  
**Maintained By**: Standard Garden Team
