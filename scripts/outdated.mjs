#!/usr/bin/env node

/**
 * Standard Garden — Dependency Freshness Check
 *
 * Quick overview of key framework dependencies across the monorepo.
 * Run: pnpm run outdated
 *
 * Checks the important stuff first (Astro, Svelte, Vite, Wrangler, etc.)
 * then optionally shows everything else via `pnpm outdated -r`.
 */

import { execSync } from "node:child_process";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");

// ── Key dependencies to track ───────────────────────────────────────────────
// These are the ones that matter most for staying current.
const KEY_DEPS = [
  "astro",
  "@astrojs/cloudflare",
  "@astrojs/svelte",
  "@astrojs/sitemap",
  "@astrojs/check",
  "@astrojs/node",
  "svelte",
  "vite",
  "rollup",
  "wrangler",
  "typescript",
  "zod",
  "nanostores",
  "sass-embedded",
];

// ── Colors ──────────────────────────────────────────────────────────────────
const c = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  magenta: "\x1b[35m",
  cyan: "\x1b[36m",
  orange: "\x1b[38;5;208m",
};

function banner() {
  console.log();
  console.log(
    `${c.orange}::${c.yellow}stnd${c.orange}::${c.reset} ${c.bold}Dependency Freshness Check${c.reset}`,
  );
  console.log(`${c.dim}${"─".repeat(55)}${c.reset}`);
}

/**
 * Collect all package.json files in the monorepo (root + apps + packages).
 */
function collectPackageJsons() {
  const pkgs = [{ path: join(ROOT, "package.json"), label: "monorepo root" }];

  for (const dir of ["apps", "packages"]) {
    const base = join(ROOT, dir);
    if (!existsSync(base)) continue;
    for (const entry of readdirSync(base, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const pkgPath = join(base, entry.name, "package.json");
      if (existsSync(pkgPath)) {
        pkgs.push({ path: pkgPath, label: `${dir}/${entry.name}` });
      }
    }
  }

  return pkgs;
}

/**
 * Gather installed versions of key deps across all workspace packages.
 * Returns Map<depName, { installed: string, where: string[] }>
 */
function gatherInstalled() {
  const found = new Map();
  const pkgs = collectPackageJsons();

  for (const { path: pkgPath, label } of pkgs) {
    let pkg;
    try {
      pkg = JSON.parse(readFileSync(pkgPath, "utf-8"));
    } catch {
      continue;
    }

    const allDeps = {
      ...pkg.dependencies,
      ...pkg.devDependencies,
      ...pkg.peerDependencies,
    };

    for (const dep of KEY_DEPS) {
      if (!allDeps[dep]) continue;
      const version = allDeps[dep].replace(/^[\^~]|workspace:\*?/g, "").trim();
      if (!version) continue;

      if (!found.has(dep)) {
        found.set(dep, { installed: version, where: [label] });
      } else {
        const existing = found.get(dep);
        existing.where.push(label);
        // Keep the most specific (longest) version string
        if (version.length > existing.installed.length) {
          existing.installed = version;
        }
      }
    }
  }

  return found;
}

/**
 * Look up the latest version on npm for a given package + dist-tag.
 */
function getLatest(pkg, tag = "latest") {
  try {
    const raw = execSync(`npm view ${pkg} dist-tags --json 2>/dev/null`, {
      encoding: "utf-8",
      timeout: 15000,
    });
    const tags = JSON.parse(raw);
    return { latest: tags.latest || null, beta: tags.beta || null };
  } catch {
    return { latest: null, beta: null };
  }
}

/**
 * Compare two semver-ish strings. Returns:
 *  "current"  — on latest (or newer)
 *  "patch"    — patch update available
 *  "minor"    — minor update available
 *  "major"    — major update available
 *  "unknown"  — can't parse
 */
function compareVersions(installed, latest) {
  if (!installed || !latest) return "unknown";

  const parse = (v) => {
    const clean = v.replace(/^[^\d]*/, "");
    const match = clean.match(
      /^(\d+)\.(\d+)\.(\d+)(?:-(alpha|beta|rc)\.?(\d+)?)?/,
    );
    if (!match) return null;
    return {
      major: +match[1],
      minor: +match[2],
      patch: +match[3],
      preTag: match[4] || null, // "alpha" | "beta" | "rc" | null
      preNum: match[5] != null ? +match[5] : null,
      raw: v,
    };
  };

  const i = parse(installed);
  const l = parse(latest);
  if (!i || !l) return "unknown";

  // Compare core version first
  if (i.major < l.major) return "major";
  if (i.major > l.major) return "current";
  if (i.minor < l.minor) return "minor";
  if (i.minor > l.minor) return "current";
  if (i.patch < l.patch) return "patch";
  if (i.patch > l.patch) return "current";

  // Same major.minor.patch — compare pre-release tags
  // No pre-release beats any pre-release (stable > beta)
  if (i.preTag && !l.preTag) return "patch"; // installed is pre, latest is stable
  if (!i.preTag && l.preTag) return "current"; // installed is stable, latest is pre
  if (!i.preTag && !l.preTag) return "current"; // both stable, same version

  // Both have pre-release tags — compare tag rank then number
  const preRank = { alpha: 0, beta: 1, rc: 2 };
  const iRank = preRank[i.preTag] ?? -1;
  const lRank = preRank[l.preTag] ?? -1;
  if (iRank < lRank) return "patch";
  if (iRank > lRank) return "current";

  // Same pre-release tag — compare the number
  if (i.preNum != null && l.preNum != null) {
    if (i.preNum < l.preNum) return "patch";
  }

  return "current";
}

function statusIcon(status) {
  switch (status) {
    case "current":
      return `${c.green}✓${c.reset}`;
    case "patch":
      return `${c.blue}↑${c.reset}`;
    case "minor":
      return `${c.yellow}↑${c.reset}`;
    case "major":
      return `${c.red}⬆${c.reset}`;
    default:
      return `${c.dim}?${c.reset}`;
  }
}

function statusLabel(status) {
  switch (status) {
    case "current":
      return `${c.green}current${c.reset}`;
    case "patch":
      return `${c.blue}patch${c.reset}`;
    case "minor":
      return `${c.yellow}minor${c.reset}`;
    case "major":
      return `${c.red}major${c.reset}`;
    default:
      return `${c.dim}unknown${c.reset}`;
  }
}

// ── Main ────────────────────────────────────────────────────────────────────

banner();

const installed = gatherInstalled();

if (installed.size === 0) {
  console.log(`${c.dim}  No key dependencies found.${c.reset}`);
  process.exit(0);
}

console.log(
  `${c.dim}  Checking ${installed.size} key dependencies...${c.reset}`,
);
console.log();

// Table header
const colPkg = 28;
const colInst = 22;
const colLatest = 22;
const colBeta = 22;

console.log(
  `  ${"Package".padEnd(colPkg)} ${"Installed".padEnd(colInst)} ${"Latest".padEnd(colLatest)} ${"Beta".padEnd(colBeta)}`,
);
console.log(
  `  ${c.dim}${"─".repeat(colPkg + colInst + colLatest + colBeta + 3)}${c.reset}`,
);

let updatesAvailable = 0;
let betaUpdates = 0;

for (const dep of KEY_DEPS) {
  if (!installed.has(dep)) continue;
  const { installed: ver } = installed.get(dep);

  const { latest, beta } = getLatest(dep);

  // Compare against latest stable
  const stableStatus = compareVersions(ver, latest);

  // Compare against beta (if dep is currently on beta)
  const isBeta =
    ver.includes("beta") || ver.includes("alpha") || ver.includes("rc");
  const betaStatus = isBeta && beta ? compareVersions(ver, beta) : null;

  if (stableStatus !== "current" && stableStatus !== "unknown")
    updatesAvailable++;
  if (betaStatus && betaStatus !== "current" && betaStatus !== "unknown")
    betaUpdates++;

  // For beta deps, prioritize showing the beta status
  const primaryStatus =
    betaStatus && betaStatus !== "current" ? betaStatus : stableStatus;
  const icon = statusIcon(primaryStatus);

  const latestStr = latest
    ? stableStatus === "current"
      ? `${c.green}${latest}${c.reset}`
      : `${c.yellow}${latest}${c.reset}`
    : `${c.dim}—${c.reset}`;

  const betaStr = beta
    ? isBeta
      ? betaStatus === "current"
        ? `${c.green}${beta}${c.reset}`
        : `${c.magenta}${beta}${c.reset}`
      : `${c.dim}${beta}${c.reset}`
    : `${c.dim}—${c.reset}`;

  const verStr = isBeta ? `${c.cyan}${ver}${c.reset}` : ver;

  console.log(
    `  ${icon} ${dep.padEnd(colPkg - 2)} ${verStr.padEnd(colInst + (isBeta ? 9 : 0))} ${latestStr.padEnd(colLatest + 9)} ${betaStr}`,
  );
}

// ── Summary ─────────────────────────────────────────────────────────────────
console.log();
console.log(`  ${c.dim}${"─".repeat(55)}${c.reset}`);

if (updatesAvailable === 0 && betaUpdates === 0) {
  console.log(`  ${c.green}${c.bold}Everything is fresh! 🌱${c.reset}`);
} else {
  if (updatesAvailable > 0) {
    console.log(
      `  ${c.yellow}${updatesAvailable} stable update${updatesAvailable > 1 ? "s" : ""} available${c.reset}`,
    );
  }
  if (betaUpdates > 0) {
    console.log(
      `  ${c.magenta}${betaUpdates} beta update${betaUpdates > 1 ? "s" : ""} available${c.reset}`,
    );
  }
  console.log();
  console.log(`  ${c.dim}Quick upgrade:${c.reset}`);
  console.log(
    `    ${c.cyan}pnpm update --interactive --recursive --latest${c.reset}`,
  );
  console.log(
    `    ${c.cyan}pnpm update --recursive --latest${c.reset}  ${c.dim}(auto)${c.reset}`,
  );
}

// ── Full check ──────────────────────────────────────────────────────────────
const args = process.argv.slice(2);
if (args.includes("--all") || args.includes("-a")) {
  console.log();
  console.log(
    `${c.orange}::${c.yellow}stnd${c.orange}::${c.reset} ${c.bold}Full pnpm outdated${c.reset}`,
  );
  console.log(`${c.dim}${"─".repeat(55)}${c.reset}`);
  console.log();
  try {
    execSync("pnpm outdated -r", { stdio: "inherit" });
  } catch {
    // pnpm outdated exits with code 1 when there are outdated deps
  }
} else {
  console.log();
  console.log(
    `  ${c.dim}Run ${c.cyan}pnpm outdated${c.dim} for the full picture,`,
  );
  console.log(
    `  or  ${c.cyan}pnpm outdated --all${c.dim} for recursive monorepo check.${c.reset}`,
  );
}

console.log();
