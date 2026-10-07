/** Small, dependency-free helpers shared by the workaround tests. */
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
export const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
export const json = (rel) => JSON.parse(read(rel));

/** Walk a directory, skipping the folders that never hold source. */
export function walk(dir, { skip = ["node_modules", "dist", ".astro", "generated", "target"], ext } = {}) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (skip.includes(name)) continue;
    const full = path.join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) out.push(...walk(full, { skip, ext }));
    else if (!ext || ext.some((e) => name.endsWith(e))) out.push(full);
  }
  return out;
}

/** Every workspace package.json (apps/* and packages/**), minus templates. */
export function workspaceManifests() {
  return [
    ...walk(path.join(ROOT, "apps"), { ext: ["package.json"] }),
    ...walk(path.join(ROOT, "packages"), { ext: ["package.json"], skip: ["node_modules", "templates", "generated"] }),
  ]
    .filter((f) => path.basename(f) === "package.json")
    .map((f) => ({ file: path.relative(ROOT, f), pkg: JSON.parse(readFileSync(f, "utf8")) }));
}

/** Every declaration of `name` across all dependency tables of all manifests. */
export function declarations(name) {
  const out = [];
  for (const { file, pkg } of workspaceManifests()) {
    for (const table of ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"]) {
      if (pkg[table]?.[name]) out.push({ file, table, range: pkg[table][name] });
    }
  }
  return out;
}

// ── minimal semver (exact, ^, >=, ||) — enough for the ranges this repo uses ──
const parse = (v) => v.replace(/^[\^~>=\s]+/, "").split(".").map((n) => parseInt(n, 10) || 0);
export function cmp(a, b) {
  const [x, y] = [parse(a), parse(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}
/** Lowest version a range admits (what a fresh minimum install could resolve to). */
export const floor = (range) => range.split("||")[0].trim().replace(/^[\^~>=\s]+/, "");
export function satisfies(version, range) {
  return range.split("||").some((part) => {
    const r = part.trim();
    if (r.startsWith("^")) {
      const base = parse(r);
      const v = parse(version);
      const upper = base[0] > 0 ? [base[0] + 1, 0, 0] : base[1] > 0 ? [0, base[1] + 1, 0] : [0, 0, base[2] + 1];
      return cmp(version, r) >= 0 && cmp(version, upper.join(".")) < 0 && v[0] === (base[0] > 0 ? base[0] : v[0]);
    }
    if (r.startsWith(">=")) return cmp(version, r) >= 0;
    return cmp(version, r) === 0;
  });
}

/** Versions actually resolved in pnpm-lock.yaml (package → sorted unique list). */
export function resolvedVersions(names) {
  const lock = read("pnpm-lock.yaml");
  const found = Object.fromEntries(names.map((n) => [n, new Set()]));
  for (const line of lock.split("\n")) {
    const m = line.match(/^ {2}'?(@?[^@\s']+(?:\/[^@\s']+)?)@(\d+\.\d+\.\d+)[^:]*'?:\s*$/);
    if (m && found[m[1]]) found[m[1]].add(m[2]);
  }
  return Object.fromEntries(Object.entries(found).map(([k, v]) => [k, [...v].sort()]));
}

/** package.json of an installed package, found in the pnpm store by name + exact version. */
export function pnpmPackageJson(name, version) {
  const store = path.join(ROOT, "node_modules/.pnpm");
  const prefix = `${name.replace("/", "+")}@${version}`;
  const dir = readdirSync(store).find((d) => d === prefix || d.startsWith(prefix + "_"));
  if (!dir) throw new Error(`${name}@${version} is in the lockfile but not installed — run pnpm install`);
  return JSON.parse(readFileSync(path.join(store, dir, "node_modules", name, "package.json"), "utf8"));
}
