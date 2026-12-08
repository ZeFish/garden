import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, relative, resolve } from "node:path";

const PLUGIN_DATA_REL = join(
  ".obsidian",
  "plugins",
  "standard-garden",
  "data.json",
);

/**
 * Resolve the Obsidian vault root directory.
 * Checks explicit path, cwd, ./vault, and ~/Documents/Atelier.
 */
export function resolveVaultPath(explicitPath) {
  const candidates = explicitPath
    ? [resolve(explicitPath)]
    : [
        process.cwd(),
        join(process.cwd(), "vault"),
        join(homedir(), "Documents", "Atelier"),
      ];

  for (const dir of candidates) {
    if (existsSync(join(dir, PLUGIN_DATA_REL))) {
      return dir;
    }
  }
  return explicitPath ? resolve(explicitPath) : null;
}

/**
 * Parse simple YAML frontmatter keys from a markdown file.
 */
export function parseFrontmatter(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return {};

  const fm = {};
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!kv) continue;
    const key = kv[1];
    let val = kv[2].trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (val === "true") fm[key] = true;
    else if (val === "false") fm[key] = false;
    else fm[key] = val;
  }
  return fm;
}

function walkMarkdownFiles(rootDir, excludedPrefixes) {
  const results = [];
  const skipDirs = new Set([".obsidian", ".git", "node_modules", ".trash"]);

  function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith(".") && skipDirs.has(entry.name)) continue;
      const full = join(dir, entry.name);
      const rel = relative(rootDir, full).replace(/\\/g, "/");

      if (entry.isDirectory()) {
        if (skipDirs.has(entry.name)) continue;
        if (
          excludedPrefixes.some(
            (prefix) => rel === prefix || rel.startsWith(`${prefix}/`),
          )
        ) {
          continue;
        }
        walk(full);
      } else if (entry.isFile() && entry.name.endsWith(".md")) {
        results.push({ full, rel });
      }
    }
  }

  walk(rootDir);
  return results;
}

/**
 * Inspect local vault notes against Standard Garden's onlineLedger and frontmatter.
 */
export function inspectGardenSync(vaultDir) {
  const dataPath = join(vaultDir, PLUGIN_DATA_REL);
  if (!existsSync(dataPath)) {
    throw new Error(
      `Standard Garden plugin data not found at: ${dataPath}`,
    );
  }

  const pluginData = JSON.parse(readFileSync(dataPath, "utf8"));
  const onlineLedger = pluginData.onlineLedger || {};
  const excludedPrefixes = String(pluginData.excludedFolders || "")
    .split(",")
    .map((s) => s.trim().replace(/^\/+|\/+$/g, ""))
    .filter(Boolean);

  const ledgerByPath = new Map();
  for (const [id, info] of Object.entries(onlineLedger)) {
    if (info && info.path) {
      ledgerByPath.set(info.path, { id, ...info });
    }
  }

  const files = walkMarkdownFiles(vaultDir, excludedPrefixes);
  const seenLedgerPaths = new Set();

  const synced = [];
  const pending = [];
  const unpublishedOnline = [];
  const orphanedOnline = [];

  for (const { full, rel } of files) {
    const content = readFileSync(full, "utf8");
    const fm = parseFrontmatter(content);
    const ledgerEntry = ledgerByPath.get(rel);
    if (ledgerEntry) seenLedgerPaths.add(rel);

    const hasGardenUrl = Boolean(fm["garden-url"] || fm["garden-short"]);
    const publishVal = fm.publish;
    const todayStr = new Date().toISOString().slice(0, 10);
    const isScheduledDate =
      typeof publishVal === "string" && /^\d{4}-\d{2}-\d{2}$/.test(publishVal);
    const isPublish =
      publishVal === true || (isScheduledDate && publishVal <= todayStr);
    const isFutureScheduled = isScheduledDate && publishVal > todayStr;

    if (isPublish || isFutureScheduled) {
      if (ledgerEntry || hasGardenUrl) {
        synced.push({
          path: rel,
          title: fm.title || ledgerEntry?.title || rel,
          gardenUrl: fm["garden-url"] || null,
          gardenShort: fm["garden-short"] || null,
          inLedger: Boolean(ledgerEntry),
          scheduled: isFutureScheduled ? publishVal : null,
        });
      } else {
        pending.push({
          path: rel,
          title: fm.title || rel,
          visibility: fm.visibility || null,
          scheduled: isFutureScheduled ? publishVal : null,
        });
      }
    } else if (ledgerEntry || hasGardenUrl) {
      unpublishedOnline.push({
        path: rel,
        title: fm.title || ledgerEntry?.title || rel,
        publish: fm.publish ?? null,
        gardenUrl: fm["garden-url"] || null,
        inLedger: Boolean(ledgerEntry),
      });
    }
  }

  for (const [path, entry] of ledgerByPath.entries()) {
    if (!seenLedgerPaths.has(path) && !existsSync(join(vaultDir, path))) {
      orphanedOnline.push({
        id: entry.id,
        path,
        title: entry.title || path,
        slug: entry.slug || null,
      });
    }
  }

  return {
    vault: vaultDir,
    username: pluginData.apiUsername || null,
    apiUrl: pluginData.apiUrl || null,
    excludedFolders: excludedPrefixes,
    counts: {
      totalScanned: files.length,
      synced: synced.length,
      pending: pending.length,
      unpublishedOnline: unpublishedOnline.length,
      orphanedOnline: orphanedOnline.length,
    },
    synced,
    pending,
    unpublishedOnline,
    orphanedOnline,
  };
}

export async function runSyncStatus(args = []) {
  const flags = new Set(args.filter((a) => a.startsWith("-")));
  const positional = args.filter((a) => !a.startsWith("-"));
  const asJson = flags.has("--json");
  const showAll = flags.has("--all");
  const onlyPending = flags.has("--pending") || flags.has("--unsynced");

  const vaultDir = resolveVaultPath(positional[0]);
  if (!vaultDir) {
    throw new Error(
      "Could not locate an Obsidian vault with Standard Garden data. Pass a vault path: stnd sync <vault-dir>",
    );
  }

  const report = inspectGardenSync(vaultDir);

  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
    return report;
  }

  const { counts } = report;
  console.log(`Garden Sync Status — ${report.vault}`);
  console.log(
    `Scanned: ${counts.totalScanned} notes | Synced: ${counts.synced} | Pending (publish: true, not synced): ${counts.pending} | Unpublished but online: ${counts.unpublishedOnline} | Missing locally (in ledger): ${counts.orphanedOnline}`,
  );

  if (report.pending.length > 0) {
    console.log(`\nPending publish (${report.pending.length}):`);
    for (const item of report.pending) {
      console.log(`  - ${item.path}`);
    }
  }

  if (!onlyPending && report.unpublishedOnline.length > 0) {
    console.log(`\nUnpublished locally but still tracked online (${report.unpublishedOnline.length}):`);
    for (const item of report.unpublishedOnline) {
      console.log(`  - ${item.path} (publish: ${item.publish})`);
    }
  }

  if (!onlyPending && report.orphanedOnline.length > 0) {
    console.log(`\nMissing locally but in onlineLedger (${report.orphanedOnline.length}):`);
    for (const item of report.orphanedOnline) {
      console.log(`  - ${item.path} [${item.id}]`);
    }
  }

  if (showAll && report.synced.length > 0) {
    console.log(`\nSynced notes (${report.synced.length}):`);
    for (const item of report.synced) {
      const url = item.gardenShort || item.gardenUrl || "in ledger";
      console.log(`  - ${item.path} (${url})`);
    }
  }

  return report;
}
