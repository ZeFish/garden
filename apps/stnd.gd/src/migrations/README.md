---
publish: false
---
# Standard Garden Database Migrations

Cloudflare D1 (via Wrangler) applies the files in this directory in
alphanumeric order and records each one by **name** in the `d1_migrations`
table. A file already recorded is never re-run.

## Layout (v1)

| Path | Purpose |
| --- | --- |
| `0000_complete_schema.sql` | The complete v1 baseline: every table, index, trigger and the two system users. |
| `../seeds/dev-seed.sql` | Dev/test data (a `test-system-user` test account, sample notes, a demo garden). **Not a migration — never applied to production.** |

The baseline folds in what used to be `0002_mycelial_grafts`, `0003_api_keys`,
`0004_reports` and `0005_maintenance_logs`. Production had already recorded
`0000`–`0005` in `d1_migrations`, so Wrangler treats the consolidated `0000` as
applied and runs nothing there. The consolidated schema was checked column by
column against the old chain and against the live production database.

## Adding a change after v1

Add the next numbered file (`0001_<what>.sql`), idempotent where possible
(`CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`). Do not edit
`0000` once it has been applied somewhere you care about, and never put seed or
test data in this directory — it runs against production.

## Applying

```bash
cd apps/stnd.gd

# Local: reset, apply migrations, then load the dev seed
pnpm db:reset:local

# Production: apply pending migrations only (safe, additive)
npx wrangler d1 migrations apply standard-garden --remote
```

`pnpm db:reset` (remote) **deletes the production database** and now refuses to
run without `--yes-delete-production`.

## Fresh database

Only `0000_complete_schema.sql` is required. Load `../seeds/dev-seed.sql`
yourself (`wrangler d1 execute standard-garden --local --file=src/seeds/dev-seed.sql`)
if you want sample data on a dev/staging database.
