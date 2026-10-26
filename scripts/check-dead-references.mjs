#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));

// Known-dead identifiers — each one was a real migration/removal this repo
// already went through. Grep catches them mechanically instead of relying on
// someone remembering (or re-discovering, again) that they're gone.
const DEAD_REFERENCES = [
  {
    pattern: "virtual:standard/",
    reason: "renamed to virtual:stnd/ — see @stnd/core/standard.js",
  },
  {
    pattern: "defineStandardCollection",
    reason: "removed entirely — use @stnd/loader-vault or @stnd/loader-notion",
  },
  {
    pattern: "@stnd/modules/collections",
    reason: "never existed as a real export — see packages/README.md Migration Map",
  },
  {
    pattern: "@stnd/client/stores",
    reason: "toast is now @stnd/modules/toast; shared state is @stnd/store",
  },
  {
    pattern: "@stnd/utils/stores",
    reason: "pre-migration path — see packages/README.md Migration Map",
  },
  {
    pattern: "@stnd/utils/auth",
    reason: "removed — sessions are better-auth (@stnd/account); locals.user",
  },
  {
    pattern: "@stnd/utils/cors",
    reason: "moved to @stnd/server/cors",
  },
  {
    pattern: "@stnd/utils/errors",
    reason: "moved to @stnd/server/errors",
  },
  {
    pattern: "@stnd/utils/i18n",
    reason: "moved to @stnd/server/i18n",
  },
  {
    pattern: "@stnd/lab",
    reason: "renamed to @stnd/workshop (a place to make things, not to test them) — Lab.svelte is now Workshop.svelte",
  },
  {
    pattern: "@stnd/modules/lab",
    reason: "renamed to @stnd/modules/workshop",
  },
  {
    pattern: "@stnd/utils/eink",
    reason: "moved to @stnd/client/eink",
  },
  {
    pattern: "@stnd/utils/document-converter",
    reason: "moved to @stnd/ingest",
  },
  {
    pattern: "@stnd/utils/permalink",
    reason: "deleted — duplicated slugify()/generatePermalink() already in utils.js",
  },
  {
    pattern: "@stnd/cloudflare/api/comments",
    reason: "deleted — 11ty-era GitHub-backed comments, not the D1 architecture",
  },
  {
    pattern: "@stnd/cloudflare/api/contact",
    reason: "deleted — stub endpoint, dead code",
  },
  {
    pattern: "@stnd/cloudflare/api/ai-search",
    reason: "deleted — app-specific endpoint with old domain references",
  },
  {
    pattern: "@stnd/ai",
    reason: "package removed — Cloudflare AI is used directly instead",
  },
  {
    pattern: "client-toast",
    reason: "dead module deleted — superseded by @stnd/modules/toast",
  },
  {
    pattern: "--shadow-ring-highlight",
    reason: "removed — dead draft token; use --shadow-ring or --shadow-raised",
  },
  {
    pattern: "--color-darker",
    reason: "removed — dead polarity alias; use standard shadows, fills or scrim",
  },
  {
    pattern: "--color-photo-frame",
    reason: "removed — superseded by --color-stage (neutral backdrop behind media)",
  },
  {
    pattern: "--color-light-accent-analogous",
    reason: "removed — unused accent strategy; use --color-accent",
  },
  {
    pattern: "--color-dark-accent-analogous",
    reason: "removed — unused accent strategy; use --color-accent",
  },
  {
    pattern: "--color-light-accent-complementary",
    reason: "removed — unused accent strategy; use --color-accent",
  },
  {
    pattern: "--color-dark-accent-complementary",
    reason: "removed — unused accent strategy; use --color-accent",
  },
  {
    pattern: "--color-light-on-accent",
    reason: "removed — dead per-scheme seed; use --color-on-accent",
  },
  {
    pattern: "--color-dark-on-accent",
    reason: "removed — dead per-scheme seed; use --color-on-accent",
  },
];

// Scoped to code + manifests only — not .md. Docs legitimately discuss dead
// paths (the Migration Map's "OLD: X -> NEW: Y" rows, this file's own
// reasons); a real regression only matters if it shows up in something that
// actually runs.
const INCLUDE_GLOBS = [
  "*.js",
  "*.mjs",
  "*.cjs",
  "*.ts",
  "*.tsx",
  "*.jsx",
  "*.astro",
  "*.svelte",
  "*.json",
  "*.css",
  "*.scss",
];

const EXCLUDE_GLOBS = [
  "!**/node_modules/**",
  "!**/.git/**",
  "!**/dist/**",
  "!**/.astro/**",
  "!**/.turbo/**",
  "!**/.svelte-kit/**",
  "!**/coverage/**",
  "!**/pnpm-lock.yaml",
  "!**/package-lock.json",
  "!**/yarn.lock",
  "!scripts/check-dead-references.mjs",
  "!tests/styles/conformance.test.mjs",
];

function ripgrepAvailable() {
  try {
    execFileSync("rg", ["--version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function findOccurrences({ pattern }) {
  // Explicit "." path argument is required: with no path and a non-TTY
  // stdin (which is what execFileSync gives the child), rg reads from
  // stdin instead of scanning the directory — silently returning nothing.
  const args = ["-n", "-F", "--no-heading", "-e", pattern];
  for (const glob of INCLUDE_GLOBS) args.push("-g", glob);
  for (const glob of EXCLUDE_GLOBS) args.push("-g", glob);
  args.push(".");
  try {
    const out = execFileSync("rg", args, { encoding: "utf-8", cwd: REPO_ROOT });
    return out.trim().split("\n").filter(Boolean);
  } catch (err) {
    // rg exits 1 when there are zero matches — that's the good outcome.
    if (err.status === 1) return [];
    throw err;
  }
}

function main() {
  if (!ripgrepAvailable()) {
    console.warn("[check-dead-references] rg not found — skipping (install ripgrep to enable this check).");
    return;
  }

  let failures = 0;
  for (const dead of DEAD_REFERENCES) {
    const hits = findOccurrences(dead);
    if (hits.length === 0) continue;
    failures += hits.length;
    console.error(`\n✗ Found dead reference: "${dead.pattern}"`);
    console.error(`  ${dead.reason}`);
    for (const hit of hits) console.error(`  ${hit}`);
  }

  if (failures > 0) {
    console.error(`\n${failures} dead reference(s) found. Fix them before committing.`);
    process.exit(1);
  }

  console.log("[check-dead-references] clean.");
}

main();
