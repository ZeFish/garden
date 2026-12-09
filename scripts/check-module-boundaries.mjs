#!/usr/bin/env node
/**
 * Law 4 — vertical slices — for every app, every file type, every channel.
 *
 * A feature module depends only on itself and the foundation (`core`, or any
 * module whose manifest says `role: "foundation"`). The foundation depends on
 * no feature. An app that is not a Standard web app (Reveal: Tauri + Svelte, no
 * manifests) may name its composition root in package.json
 * (`"stnd": { "compositionRoot": "shell" }`): the one module that assembles the
 * others, so it may import all of them, while nothing may import it. dependency-cruiser (`pnpm boundaries`) checks .js/.ts/.svelte
 * imports, but only in apps/stnd.gd, and a module can depend on a sibling
 * without importing anything. This script sees all of it:
 *
 *   - imports, in .js .mjs .ts .svelte .astro    → ERR_CROSS_MODULE_IMPORT /
 *                                                  ERR_FOUNDATION_IMPORTS_FEATURE
 *   - calling a sibling's Astro action           → ERR_CROSS_MODULE_CALL
 *     (`actions.reportNote(…)` where reportNote is defined in another module)
 *   - fetching a sibling's API route             → ERR_CROSS_MODULE_CALL
 *     (`fetch("/api/search")` where /api/search is another module's route)
 *
 * Custom DOM events crossing modules are listed as information only: an event
 * is the sanctioned loose channel, but it is still a contract worth seeing.
 *
 * A ratchet, like lint-colors: the violations that exist today are recorded in
 * module-boundaries.baseline.json. `--ratchet` (what `pnpm check` runs) fails on
 * any violation not in the baseline. `--update-baseline` rewrites it, to lock
 * in a fix. Without flags it lists everything and exits 0.
 */
import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, relative, resolve, dirname, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const BASELINE_FILE = join(ROOT, "scripts", "module-boundaries.baseline.json");
const RATCHET = process.argv.includes("--ratchet");
const UPDATE = process.argv.includes("--update-baseline");
const DOC = "https://stnd.build/manual/diagnostic/";

const SOURCE = /\.(js|mjs|ts|svelte|astro)$/;
const SKIP_DIRS = new Set(["node_modules", "dist", ".astro", ".wrangler", "__tests__"]);

/** Source files under `dir`, without build output, dependencies or tests. */
function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (SKIP_DIRS.has(entry.name)) return [];
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return SOURCE.test(entry.name) && !/\.(test|spec)\./.test(entry.name) ? [full] : [];
  });
}

/** Code without comments: a usage example in a doc block is not a dependency. */
const stripComments = (code) =>
  code
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/^[ \t]*\/\/.*$/gm, "");

/** Import specifiers: static, re-export, side-effect and dynamic. */
function specifiers(code) {
  const found = new Set();
  for (const m of code.matchAll(/(?:import|export)\s[^;'"]*?from\s*["']([^"']+)["']/g)) found.add(m[1]);
  for (const m of code.matchAll(/import\s*["']([^"']+)["']/g)) found.add(m[1]);
  for (const m of code.matchAll(/import\(\s*["']([^"']+)["']\s*\)/g)) found.add(m[1]);
  return [...found];
}

const IGNORED_EVENTS =
  /^(astro:|click|dblclick|key|input|change|submit|focus|blur|load|DOMContentLoaded|scroll|resize|drag|drop|pointer|mouse|touch|visibilitychange|storage|message|popstate|hashchange|beforeunload|error|paste|copy|cut|select|wheel|contextmenu|transition|animation)/;

const violations = [];
const events = [];

for (const app of readdirSync(join(ROOT, "apps"), { withFileTypes: true })) {
  const modulesDir = join(ROOT, "apps", app.name, "modules");
  if (!app.isDirectory() || !existsSync(modulesDir)) continue;
  const modules = readdirSync(modulesDir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name);

  // Who is foundation, who defines which action, who owns which API route.
  const foundation = new Set(["core"]);
  let compositionRoot = null;
  try {
    compositionRoot = JSON.parse(readFileSync(join(ROOT, "apps", app.name, "package.json"), "utf8")).stnd?.compositionRoot ?? null;
  } catch {}
  const actionOwner = new Map();
  const apiRoutes = [];
  for (const mod of modules) {
    const manifest = join(modulesDir, mod, "index.module.js");
    if (existsSync(manifest)) {
      const text = readFileSync(manifest, "utf8");
      if (/role:\s*["']foundation["']/.test(text)) foundation.add(mod);
      for (const m of text.matchAll(/path:\s*["'](\/api\/[^"'[]*)/g)) apiRoutes.push([m[1].replace(/\/$/, ""), mod]);
    }
    for (const name of ["actions.ts", "actions.js"]) {
      const file = join(modulesDir, mod, name);
      if (!existsSync(file)) continue;
      for (const m of stripComments(readFileSync(file, "utf8")).matchAll(/^\s+([A-Za-z0-9_]+):\s*defineAction\b/gm)) {
        actionOwner.set(m[1], mod);
      }
    }
  }

  /** The module an import specifier points into, or null if outside `modules/`. */
  const moduleOf = (spec, fromFile) => {
    const alias = spec.match(/^@modules\/([^/]+)/);
    if (alias) return alias[1];
    if (!spec.startsWith(".")) return null;
    const rel = relative(modulesDir, resolve(dirname(fromFile), spec));
    return rel.startsWith("..") ? null : rel.split(sep)[0];
  };

  /** Record a dependency of `own` on `target`, if Law 4 forbids it. */
  const check = (file, own, target, kind, detail) => {
    if (!target || target === own || foundation.has(target) || own === compositionRoot) return;
    const fromFoundation = foundation.has(own);
    const code =
      kind === "import"
        ? fromFoundation
          ? "ERR_FOUNDATION_IMPORTS_FEATURE"
          : "ERR_CROSS_MODULE_IMPORT"
        : "ERR_CROSS_MODULE_CALL";
    violations.push({ key: `${app.name}/${file} → ${target} ${kind} ${detail}`, app: app.name, file, own, target, kind, detail, code, fromFoundation });
  };

  const dispatched = new Map();
  const listened = new Map();

  for (const full of sourceFiles(modulesDir)) {
    const file = relative(modulesDir, full);
    const own = file.split(sep)[0];
    const code = stripComments(readFileSync(full, "utf8"));

    for (const spec of specifiers(code)) check(file, own, moduleOf(spec, full), "import", spec);

    for (const m of code.matchAll(/\bactions\.([A-Za-z0-9_]+)\b/g)) {
      check(file, own, actionOwner.get(m[1]), "action", m[1]);
    }

    for (const m of code.matchAll(/fetch\(\s*[`"'](\/api\/[^`"'?$]*)/g)) {
      const path = m[1].replace(/\/$/, "");
      const owner = apiRoutes
        .filter(([route]) => path === route || path.startsWith(`${route}/`))
        .sort((a, b) => b[0].length - a[0].length)[0];
      if (owner) check(file, own, owner[1], "fetch", path);
    }

    for (const m of code.matchAll(/dispatchEvent\(\s*new\s+CustomEvent\(\s*["']([^"']+)/g)) {
      if (!dispatched.has(m[1])) dispatched.set(m[1], new Set());
      dispatched.get(m[1]).add(own);
    }
    for (const m of code.matchAll(/addEventListener\(\s*["']([^"']+)/g)) {
      if (!listened.has(m[1])) listened.set(m[1], new Set());
      listened.get(m[1]).add(own);
    }
  }

  for (const [name, from] of dispatched) {
    if (IGNORED_EVENTS.test(name)) continue;
    const to = [...(listened.get(name) || [])].filter((m) => !from.has(m));
    if (to.length) events.push(`${app.name}: "${name}"  ${[...from].join(", ")} → ${to.join(", ")}`);
  }
}

// De-duplicate (the same call can appear several times in one file).
const unique = [...new Map(violations.map((v) => [v.key, v])).values()];
const baseline = existsSync(BASELINE_FILE) ? new Set(JSON.parse(readFileSync(BASELINE_FILE, "utf8"))) : new Set();

if (UPDATE) {
  writeFileSync(BASELINE_FILE, `${JSON.stringify(unique.map((v) => v.key).sort(), null, 2)}\n`);
  console.log(`[check-module-boundaries] baseline written: ${unique.length} known violation(s).`);
  process.exit(0);
}

const fresh = unique.filter((v) => !baseline.has(v.key));
const fixed = [...baseline].filter((key) => !unique.some((v) => v.key === key));
const shown = RATCHET ? fresh : unique;

const fixFor = (v) => {
  if (v.kind === "import" && v.fromFoundation) return `the foundation must not know "${v.target}": open a hook zone and let it fill it`;
  if (v.kind === "import") return `open a hook zone and let "${v.target}" fill it, or move the shared code to core or an @stnd/* package`;
  if (v.kind === "action") return `"${v.target}" owns this action: move the UI that calls it into "${v.target}" (a launcher view or hook it registers), or move the action to core`;
  return `"${v.target}" owns this route: move the caller into "${v.target}", or move the route to core`;
};
const slugOf = (code) =>
  ({ ERR_CROSS_MODULE_IMPORT: "cross-module-import", ERR_FOUNDATION_IMPORTS_FEATURE: "foundation-imports-feature", ERR_CROSS_MODULE_CALL: "cross-module-call" })[code];

for (const v of shown) {
  console.warn(`\n  apps/${v.app}/modules/${v.file}\n    [${v.code}] ${v.kind} ${v.detail}   (${v.own} → ${v.target})`);
  console.warn(`    fix: ${fixFor(v)} — ${DOC}${slugOf(v.code)}`);
}

if (!RATCHET && events.length) {
  console.log("\n  Custom events crossing modules (information — an event is a loose contract, but a contract):");
  for (const line of events) console.log(`    ${line}`);
}

if (fixed.length) {
  console.log(`\n[check-module-boundaries] ${fixed.length} baseline violation(s) are gone — lock it in: node scripts/check-module-boundaries.mjs --update-baseline`);
}

if (RATCHET && fresh.length) {
  console.error(`\n[check-module-boundaries] ${fresh.length} new Law 4 violation(s). The baseline only shrinks.`);
  process.exit(1);
}
console.log(
  `\n[check-module-boundaries] ${unique.length} known violation(s), ${fresh.length} new${RATCHET ? "" : " (run with --ratchet to gate)"}.`,
);
