#!/usr/bin/env node
/**
 * scripts/lint-colors.mjs
 *
 * Scans components and styles for hard-coded color literals (#hex, rgb(), hsl()).
 * Enforces README roles §8 & AUDIT-COLORS.md §9:
 *   "No literal colour outside a token file"
 *
 * Usage:
 *     node scripts/lint-colors.mjs           # Scan with default allow-list
 *     node scripts/lint-colors.mjs --strict  # Strict mode (fail on any unlisted literal)
 *     node scripts/lint-colors.mjs --summary # Print summary counts per file
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(__filename), "..");

const ARGS = process.argv.slice(2);
const STRICT_MODE = ARGS.includes("--strict");
const SUMMARY_MODE = ARGS.includes("--summary");
// A ratchet: the unlisted literals that exist today are recorded in lint-colors.baseline.json,
// and a file may never gain one. Fails on any increase; shrinking is welcome (run
// --update-baseline to lock the gain in). This is what `pnpm check` runs.
const RATCHET_MODE = ARGS.includes("--ratchet");
const UPDATE_BASELINE = ARGS.includes("--update-baseline");
const BASELINE_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), "lint-colors.baseline.json");

// File extensions to inspect
const EXTENSIONS = [".svelte", ".astro", ".vue", ".css", ".scss"];

// Folders to skip unconditionally
const SKIP_FOLDERS = [
  "node_modules",
  "dist",
  ".astro",
  ".git",
  ".turbo",
  ".svelte-kit",
  "build",
  "generated",
  "target",
  "coverage",
  "tests",
  "test",
  "__tests__",
];

// Documented exceptions (README roles §8 / AUDIT-COLORS.md §9):
// 1. Color tools and pickers (design-labs)
// 2. Optical darkroom shaders, false color LUTs & scopes (reveal)
// 3. Syntax highlighting previews (obsidian-standard-garden)
// 4. Standalone e-ink adaptations (obsidian-chisel)
// 5. Documentation manual code demos (stnd.build)
const ALLOW_LIST = [
  "apps/design-labs",
  "apps/reveal/modules/develop/CheckLayerOverlay.svelte", // False color 10-zone technical map
  "apps/reveal/modules/develop/Scopes.svelte",            // Waveform & Vectorscope displays
  "apps/reveal/modules/develop/CropOverlay.svelte",       // Darkroom crop handles & mask
  "apps/obsidian-standard-garden/src/features/syntax-preview",
  "apps/obsidian-standard-garden/src/features/design-system/styles.css",
  "apps/obsidian-chisel/src/features/eink",
  "apps/stnd.build/modules/manual/content",
  "apps/claud-ia/modules/theme-claud-ia/theme-claud-ia.css", // App-local theme token definition ([data-theme="claud-ia"])
];

// Regex matching CSS color literals:
// 1. Hex: #rgb, #rgba, #rrggbb, #rrggbbaa (excluding CSS IDs or single-letter anchors)
// 2. rgb / rgba
// 3. hsl / hsla
const HEX_REGEX = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/g;
const RGB_REGEX = /\brgba?\([^)]+\)/g;
const HSL_REGEX = /\bhsla?\([^)]+\)/g;

function walk(dir) {
  const files = [];
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const ent of entries) {
      if (SKIP_FOLDERS.includes(ent.name)) continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        files.push(...walk(full));
      } else if (EXTENSIONS.some((ext) => ent.name.endsWith(ext))) {
        files.push(full);
      }
    }
  } catch {
    // sandbox permission fallback
  }
  return files;
}

function isAllowed(relPath) {
  return ALLOW_LIST.some((allowed) => relPath.startsWith(allowed));
}

function main() {
  const searchRoots = [path.join(ROOT, "apps"), path.join(ROOT, "packages")];
  const allFiles = searchRoots.flatMap((d) => walk(d));

  const infractions = [];
  const allowedSummary = {};
  const unlistedSummary = {};

  for (const file of allFiles) {
    const rel = path.relative(ROOT, file);

    // Skip packages/styles, packages/themes, and private/themes where tokens are defined
    if (rel.startsWith("packages/styles/") || rel.startsWith("packages/themes/") || rel.startsWith("private/themes/")) continue;
    if (rel.includes(".generated.") || rel.includes("themes.generated.js")) continue;

    const content = fs.readFileSync(file, "utf8");
    const lines = content.split("\n");

    const fileAllowed = isAllowed(rel);

    lines.forEach((line, idx) => {
      // Strip comments or inline ignore annotations
      if (line.includes("lint-color-ignore")) return;
      const stripped = line.replace(/\/\/.*$/, "").replace(/\/\*.*?\*\//g, "");

      const hexMatches = stripped.match(HEX_REGEX) || [];
      const rgbMatches = stripped.match(RGB_REGEX) || [];
      const hslMatches = stripped.match(HSL_REGEX) || [];

      const matches = [...hexMatches, ...rgbMatches, ...hslMatches];
      if (matches.length > 0) {
        if (fileAllowed) {
          allowedSummary[rel] = (allowedSummary[rel] || 0) + matches.length;
        } else {
          unlistedSummary[rel] = (unlistedSummary[rel] || 0) + matches.length;
          infractions.push({
            file: rel,
            line: idx + 1,
            colors: matches,
            snippet: line.trim(),
          });
        }
      }
    });
  }

  if (UPDATE_BASELINE) {
    const sorted = Object.fromEntries(Object.entries(unlistedSummary).sort(([x], [y]) => x.localeCompare(y)));
    fs.writeFileSync(BASELINE_FILE, JSON.stringify(sorted, null, 2) + "\n");
    console.log(`[lint-colors] Baseline written: ${Object.values(sorted).reduce((a, b) => a + b, 0)} literals in ${Object.keys(sorted).length} files.`);
    return;
  }

  if (RATCHET_MODE) {
    const baseline = fs.existsSync(BASELINE_FILE) ? JSON.parse(fs.readFileSync(BASELINE_FILE, "utf8")) : {};
    const grew = Object.entries(unlistedSummary).filter(([file, n]) => n > (baseline[file] || 0));
    const shrank = Object.entries(baseline).filter(([file, n]) => (unlistedSummary[file] || 0) < n);
    if (grew.length) {
      console.error("[lint-colors] New hard-coded colours (use a token from @stnd/styles; see packages/styles/README.md, roles guide):");
      for (const [file, n] of grew) console.error(`  ${file}: ${n} now, ${baseline[file] || 0} allowed`);
      for (const item of infractions.filter((i) => grew.some(([f]) => f === i.file)).slice(0, 12)) {
        console.error(`    ${item.file}:${item.line} -> ${item.colors.join(", ")}`);
      }
      process.exit(1);
    }
    const total = Object.values(unlistedSummary).reduce((a, b) => a + b, 0);
    console.log(`[lint-colors] Ratchet holds: ${total} literals, none added${shrank.length ? ` (${shrank.length} file(s) improved: run \`pnpm lint:colors --update-baseline\` to keep the gain)` : ""}.`);
    return;
  }

  if (SUMMARY_MODE) {
    console.log("=== Allowed Color Literals (Documented Exceptions) ===");
    for (const [f, count] of Object.entries(allowedSummary)) {
      console.log(`  [ALLOWED] ${f}: ${count}`);
    }
    console.log("\n=== Unlisted Color Literals ===");
    for (const [f, count] of Object.entries(unlistedSummary)) {
      console.log(`  [UNLISTED] ${f}: ${count}`);
    }
    return;
  }

  const unlistedCount = Object.values(unlistedSummary).reduce((a, b) => a + b, 0);
  const allowedCount = Object.values(allowedSummary).reduce((a, b) => a + b, 0);

  console.log(
    `[lint-colors] Scanned ${allFiles.length} files: ${allowedCount} allowed literals in documented tools/scopes.`,
  );

  if (infractions.length > 0) {
    console.log(`[lint-colors] Found ${unlistedCount} unlisted color literals in ${Object.keys(unlistedSummary).length} files:`);
    for (const item of infractions.slice(0, 30)) {
      console.log(`  ${item.file}:${item.line} -> ${item.colors.join(", ")}`);
    }
    if (infractions.length > 30) {
      console.log(`  ... and ${infractions.length - 30} more.`);
    }

    if (STRICT_MODE) {
      console.error("\n[lint-colors] Strict check failed. Migrate literals to @stnd/styles tokens.");
      process.exit(1);
    }
  } else {
    console.log("[lint-colors] Clean: zero unlisted color literals.");
  }
}

main();
