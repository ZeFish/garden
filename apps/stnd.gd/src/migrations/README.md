---
publish: false
---
# Standard Garden Database Migrations

## Overview

This directory contains the database migration files for Standard Garden. The migrations are applied sequentially in alphanumeric order by Cloudflare D1 (via Wrangler).

For Beta 1, the migration history has been consolidated into a clean baseline.

## Migration Structure

### 0000_complete_schema.sql - Baseline Schema (v1.0)

**Purpose**: Complete baseline database schema with all tables, columns, indexes, triggers, and basic system users.

**Includes**:

- Core tables: `user`, `session`, `account`, `verification`, `passkey`, `notes`, `attachments`, `edges`, `note_views`, `referrers`, `rate_limits`
- Full-text search: `search_index` (FTS5)
- Automated triggers (search index sync, anonymous expiration, etc.)
- Default users (`anonymous-system-user` and `test-system-user`)

**Important**: This contains everything needed to define a clean structure for Standard Garden.

### 0001_seed_data.sql - Development Seed Data

**Purpose**: Populates the database with test users, administrative roles, and sample data for development and testing.

**Consolidates**:

- Attacker test user (for integration tests)
- Admin user (Francis Fontaine)
- Rich interconnected test garden (28 notes with wiki-style backlinks)
- Showcase notes

---

## Applying Migrations

### Local Development

```bash
# Reset local database (drops and recreates)
npm run db:reset:local

# Apply migrations manually
cd apps/stnd.gd
npx wrangler d1 migrations apply standard-garden --local
```

### Production

```bash
# Apply migrations to remote database
cd apps/stnd.gd
npx wrangler d1 migrations apply standard-garden --remote
```

### Fresh Database Setup

For a new clean database, only `0000_complete_schema.sql` is required. `0001_seed_data.sql` is optional and only recommended for dev/staging environments.
