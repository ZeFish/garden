#!/usr/bin/env node

// Reset database to clean state with new architecture
// Run with: node scripts/reset-database.js [--local]

import { execSync } from "child_process";
import { readFileSync, writeFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import Log from "@stnd/log";

const log = Log({ scope: "db-reset" });

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const webDir = join(__dirname, "..", "..");

const isLocal = process.argv.includes("--local");
const target = isLocal ? "local" : "remote";

// The remote path runs `wrangler d1 delete` — it destroys the production
// database. Refuse unless the caller says so explicitly.
if (!isLocal && !process.argv.includes("--yes-delete-production")) {
  log.error(
    "Refusing to reset the REMOTE database: this DELETES production data.",
  );
  log.info("For local development use: pnpm db:reset:local");
  log.info(
    "If you really mean it: node src/scripts/reset-database.js --yes-delete-production",
  );
  process.exit(1);
}

log.info(`Resetting database (${target}) with new architecture...`);

if (isLocal) {
  // Handle local database reset
  log.info("Removing local database file...");
  try {
    execSync(
      `rm -f "${webDir}/.wrangler/state/v3/d1/miniflare-D1DatabaseObject"/*.sqlite*`,
      { stdio: "inherit" },
    );
  } catch (e) {
    log.warn("Could not remove local database file (this is normal)");
  }

  log.info("Creating/ensuring local database exists...");
  try {
    execSync(`cd "${webDir}" && pnpm exec wrangler d1 create standard-garden`, {
      stdio: "inherit",
    });
  } catch (e) {
    log.warn("Database may already exist, continuing...");
  }

  log.info("Applying migrations to local database...");
  try {
    execSync(
      `cd "${webDir}" && pnpm exec wrangler d1 migrations apply standard-garden --local`,
      { stdio: "inherit" },
    );
  } catch (migrationError) {
    log.error(
      "Migration may have failed. Trying to list current migrations...",
    );
    try {
      execSync(
        `cd "${webDir}" && pnpm exec wrangler d1 migrations list standard-garden --local`,
        { stdio: "inherit" },
      );
    } catch (listError) {
      log.error(
        "Could not list migrations either. Database may need manual intervention.",
      );
      throw migrationError;
    }
  }

  // Dev seed data is not a migration (migrations also run against production).
  log.info("Applying dev seed data to local database...");
  try {
    execSync(
      `cd "${webDir}" && pnpm exec wrangler d1 execute standard-garden --local --file=src/seeds/dev-seed.sql`,
      { stdio: "inherit" },
    );
  } catch (seedError) {
    log.warn("Dev seed failed; the local database has the schema only.");
  }
} else {
  // Handle remote database reset
  log.info("Deleting remote database...");
  try {
    execSync(
      `cd "${webDir}" && pnpm exec wrangler d1 delete standard-garden --skip-confirmation`,
      {
        stdio: "inherit",
      },
    );
  } catch (e) {
    console.log(
      "⚠️  Remote database deletion may have failed (this is normal if it doesn't exist)",
    );
  }

  log.info("Creating/ensuring remote database exists...");
  let newDatabaseId = null;
  try {
    const createOutput = execSync(
      `cd "${webDir}" && pnpm exec wrangler d1 create standard-garden`,
      {
        encoding: "utf8",
        stdio: "pipe",
      },
    );

    // Parse the database ID from the creation output
    const idMatch = createOutput.match(/database_id = "([a-f0-9-]+)"/);
    if (idMatch && idMatch[1]) {
      newDatabaseId = idMatch[1];
      log.info(`New database ID: ${newDatabaseId}`);

      // Update wrangler.toml immediately with the new ID
      log.info("Updating wrangler.toml with new database ID...");
      try {
        const wranglerPath = join(webDir, "wrangler.toml");
        let wranglerContent = readFileSync(wranglerPath, "utf8");

        // Replace all instances of the old database ID with the new one
        const oldIdPattern =
          /[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}/g;
        wranglerContent = wranglerContent.replace(oldIdPattern, newDatabaseId);

        // Write back to file
        writeFileSync(wranglerPath, wranglerContent);

        log.success(
          `Updated wrangler.toml with new database ID: ${newDatabaseId}`,
        );
      } catch (updateError) {
        log.warn(
          "Could not update wrangler.toml automatically. Please update it manually with the new database ID.",
        );
        log.info(`New database ID: ${newDatabaseId}`);
      }
    } else {
      log.warn("Could not extract database ID from creation output");
    }
  } catch (e) {
    log.warn("Database creation may have failed, continuing...");
  }

  // Remote database setup is complete - applying migrations automatically
  log.info("Remote database created!");
  log.info("Database ID: " + (newDatabaseId || "unknown"));

  if (newDatabaseId) {
    log.info("Applying migrations to remote database...");

    // Give Cloudflare a moment to propagate
    try {
      execSync("sleep 5");
    } catch (e) { }

    try {
      execSync(
        `cd "${webDir}" && pnpm exec wrangler d1 migrations apply standard-garden --remote`,
        { stdio: "inherit" },
      );
      log.success("Migrations applied successfully!");
    } catch (migrationError) {
      log.error(
        "Remote migration failed. You may need to run it manually:",
      );
      log.info(
        `   cd apps/web && pnpm exec wrangler d1 migrations apply standard-garden --remote`,
      );
    }
  }
}

// Verify the database was properly set up
log.info("Verifying database setup...");
try {
  const verifyCommand = isLocal
    ? `cd "${webDir}" && pnpm exec wrangler d1 execute standard-garden --local --command="SELECT COUNT(*) as user_count FROM \\"user\\"; SELECT COUNT(*) as note_count FROM notes;"`
    : `cd "${webDir}" && pnpm exec wrangler d1 execute standard-garden --remote --command="SELECT COUNT(*) as user_count FROM \\"user\\"; SELECT COUNT(*) as note_count FROM notes;"`;

  execSync(verifyCommand, { stdio: "inherit" });
} catch (verifyError) {
  log.warn(
    "Could not verify database contents, but setup should be complete.",
  );
}

log.success("Database reset complete!");
log.info("New architecture is ready with:");
log.info("   • Complete schema with all tables");
log.info("   • Default users with API keys");
log.info(isLocal ? "   • Dev seed data (src/seeds/dev-seed.sql)" : "   • No seed data (production)");
log.info("   • Optimized indexes");
log.info("   • Full-text search support");

log.info("Tips:");
log.info("   • Use 'npm run db:reset:local' for local development");
log.info("   • Remote reset requires --yes-delete-production (it deletes the database)");
log.info(
  "   • Check scripts/manage-notes.mjs for database management tools",
);
