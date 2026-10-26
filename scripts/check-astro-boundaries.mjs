#!/usr/bin/env node
/**
 * Module boundaries for `.astro` files — the gap in `pnpm boundaries`.
 *
 * dependency-cruiser (.dependency-cruiser.cjs) enforces "a module may only import
 * itself or a foundation module" on .js / .ts / .svelte, but it cannot parse
 * .astro, so every import in an Astro frontmatter or <script> slips through.
 * This applies the same rule to them: a file in `modules/X/` may import from
 * `modules/Y/` only when Y is X, or Y is a foundation module (`role: "foundation"`,
 * in practice `core`).
 *
 * A WARNING by default: it prints what it finds and exits 0. `--strict` exits 1,
 * for the day the violations are fixed and this becomes a gate.
 */
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { join, relative, resolve, dirname, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const strict = process.argv.includes("--strict");

/** Every `.astro` file under `dir`, skipping build output and dependencies. */
function astroFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", "dist", ".astro", ".wrangler"].includes(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...astroFiles(full));
    else if (entry.name.endsWith(".astro")) out.push(full);
  }
  return out;
}

/** Specifiers of static imports, re-exports and dynamic `import("…")` calls (comments ignored). */
function specifiers(code) {
  // A usage example in a doc comment is not an import.
  const source = code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "");
  const found = new Set();
  for (const m of source.matchAll(/(?:import|export)\s[^;'"]*?from\s*["']([^"']+)["']/g)) found.add(m[1]);
  for (const m of source.matchAll(/import\s*["']([^"']+)["']/g)) found.add(m[1]);
  for (const m of source.matchAll(/import\(\s*["']([^"']+)["']\s*\)/g)) found.add(m[1]);
  return [...found];
}

const warnings = [];
let scanned = 0;
const appsDir = join(ROOT, "apps");
for (const app of readdirSync(appsDir, { withFileTypes: true })) {
  const modulesDir = join(appsDir, app.name, "modules");
  if (!app.isDirectory() || !existsSync(modulesDir)) continue;

  // Foundation modules: any module whose manifest says so (core, by convention).
  const foundation = new Set(["core"]);
  for (const mod of readdirSync(modulesDir, { withFileTypes: true })) {
    const manifest = join(modulesDir, mod.name, "index.module.js");
    if (mod.isDirectory() && existsSync(manifest) && /role:\s*["']foundation["']/.test(readFileSync(manifest, "utf8"))) {
      foundation.add(mod.name);
    }
  }

  /** The module a specifier points into, or null if it points outside `modules/`. */
  const moduleOf = (spec, fromFile) => {
    const alias = spec.match(/^@modules\/([^/]+)/);
    if (alias) return alias[1];
    if (spec.startsWith(".")) {
      const rel = relative(modulesDir, resolve(dirname(fromFile), spec));
      if (!rel.startsWith("..")) return rel.split(sep)[0];
    }
    return null;
  };

  for (const file of astroFiles(modulesDir)) {
    scanned++;
    const own = relative(modulesDir, file).split(sep)[0];
    for (const spec of specifiers(readFileSync(file, "utf8"))) {
      const target = moduleOf(spec, file);
      if (!target || target === own || foundation.has(target)) continue;
      warnings.push({ file: relative(ROOT, file), spec, own, target, own_is_foundation: foundation.has(own) });
    }
  }
}

if (warnings.length === 0) {
  console.log(`[check-astro-boundaries] ${scanned} .astro files, no cross-module imports.`);
} else {
  console.warn("[check-astro-boundaries] warning — .astro files importing across modules (Law 4):");
  for (const w of warnings) {
    const code = w.own_is_foundation ? "ERR_FOUNDATION_IMPORTS_FEATURE" : "ERR_CROSS_MODULE_IMPORT";
    const doc = w.own_is_foundation ? "foundation-imports-feature" : "cross-module-import";
    console.warn(`\n  ${w.file}\n    [${code}] imports ${w.spec}   (${w.own} → ${w.target})`);
    console.warn(`    fix: open a hook zone and let "${w.target}" fill it — https://stnd.build/manual/diagnostic/${doc}`);
  }
  console.warn(`\n  ${warnings.length} import(s): a hook zone (<Hook zone="owner:name" />) usually replaces the import; otherwise move the shared code to core or an @stnd/* package.`);
  if (strict) process.exit(1);
}
