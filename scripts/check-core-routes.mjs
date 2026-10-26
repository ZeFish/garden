#!/usr/bin/env node
/**
 * Law 4, "core = the shell" (see README): a foundation module (`role: "foundation"`,
 * in practice `core`) holds the app's shell — `/`, the error pages and file-like
 * utility routes (`/favicon.ico`, `/dynamic-theme.css`). Anything else is a feature
 * and belongs in a module of its own.
 *
 * A WARNING, never an error: it prints what it finds and exits 0, so it can sit in
 * `pnpm check` without blocking anything. `--strict` exits 1, for the day it is
 * promoted to a gate.
 */
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const strict = process.argv.includes("--strict");

/** `/`, error pages, and routes whose last segment is a file name (`/favicon.ico`). */
const isShellRoute = (path) =>
  path === "/" || /^\/(404|500)\/?$/.test(path) || /\.[a-z0-9]+$/i.test(path);

/** The `path: "…"` entries of the manifest's top-level `routes: [...]` array. */
function routesOf(source) {
  const start = source.search(/^\s{0,4}routes:\s*\[/m);
  if (start === -1) return [];
  let depth = 0;
  let end = start;
  for (let i = source.indexOf("[", start); i < source.length; i++) {
    if (source[i] === "[") depth++;
    if (source[i] === "]" && --depth === 0) {
      end = i;
      break;
    }
  }
  return [...source.slice(start, end).matchAll(/path:\s*["'`]([^"'`]+)["'`]/g)].map((m) => m[1]);
}

const warnings = [];
const appsDir = join(ROOT, "apps");
for (const app of readdirSync(appsDir, { withFileTypes: true })) {
  const modulesDir = join(appsDir, app.name, "modules");
  if (!app.isDirectory() || !existsSync(modulesDir)) continue;
  for (const mod of readdirSync(modulesDir, { withFileTypes: true })) {
    const manifest = join(modulesDir, mod.name, "index.module.js");
    if (!mod.isDirectory() || !existsSync(manifest)) continue;
    const source = readFileSync(manifest, "utf8");
    if (!/role:\s*["']foundation["']/.test(source)) continue;
    const extra = routesOf(source).filter((p) => !isShellRoute(p));
    if (extra.length) warnings.push({ manifest: relative(ROOT, manifest), extra });
  }
}

if (warnings.length === 0) {
  console.log("[check-core-routes] every foundation module is just a shell.");
} else {
  console.warn("[check-core-routes] warning — feature routes in a foundation module (Law 4):");
  for (const { manifest, extra } of warnings) {
    console.warn(`\n  ${manifest}`);
    for (const p of extra) console.warn(`    ${p}`);
  }
  console.warn(
    `\n  ${warnings.reduce((n, w) => n + w.extra.length, 0)} route(s): move each to a module of its own.`,
  );
  if (strict) process.exit(1);
}
