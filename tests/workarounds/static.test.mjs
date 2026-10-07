/**
 * Fast, static guards for the README "Active Workarounds & Hacks" section.
 * No server, no build — runs in about a second:
 *
 *     pnpm test:workarounds
 *
 * The slow, measuring half lives in `live.test.mjs` (`pnpm test:workarounds:live`).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { ROOT, read, json, walk, declarations, resolvedVersions, satisfies, floor, cmp, pnpmPackageJson } from "./lib/repo.mjs";
import path from "node:path";

const rootPkg = json("package.json");
const overrides = rootPkg.pnpm.overrides;
const tracked = ["astro", "vite", "svelte", "wrangler", "@astrojs/cloudflare", "@cloudflare/vite-plugin"];
const resolved = resolvedVersions(tracked);

// ── #3 — Theme SCSS must use plain selectors ─────────────────────────────────
test("#3 theme SCSS has no :global() and no invalid pseudo-selectors", () => {
  const files = walk(path.join(ROOT, "packages/themes"), { ext: [".scss"] });
  assert.ok(files.length > 0, "found no theme .scss files — did the folder move?");
  const offenders = [];
  for (const f of files) {
    read(path.relative(ROOT, f))
      .split("\n")
      .forEach((line, i) => {
        const code = line.replace(/\/\/.*$/, "");
        if (/:global\(/.test(code) || /(^|[\s,>+~]):img\b/.test(code)) {
          offenders.push(`${path.relative(ROOT, f)}:${i + 1}  ${line.trim()}`);
        }
      });
  }
  assert.deepEqual(offenders, [], "LightningCSS warns on these (README #3):\n" + offenders.join("\n"));
});

// ── #4 — the toolchain moves as one block ────────────────────────────────────
test("#4 every exact pin of astro / svelte matches the root pnpm override", () => {
  for (const name of ["astro", "svelte"]) {
    const bad = declarations(name).filter(
      (d) => /^\d/.test(d.range) && d.range !== overrides[name],
    );
    assert.deepEqual(bad, [], `${name} pinned away from override ${overrides[name]}`);
  }
});

test("#4 the lockfile resolves exactly one version of each tracked tool", () => {
  for (const name of tracked) {
    assert.equal(resolved[name].length, 1, `${name} resolved to ${JSON.stringify(resolved[name])} — two copies break Astro's virtual modules`);
  }
});

test("#4 resolved versions satisfy every range declared for them", () => {
  for (const name of ["astro", "svelte", "vite", "wrangler"]) {
    const [version] = resolved[name];
    const bad = declarations(name).filter(
      (d) => !/^(workspace:|\.|\*|>=)/.test(d.range) && !d.range.includes("/") && !satisfies(version, d.range),
    );
    assert.deepEqual(bad, [], `${name}@${version} does not satisfy a declared range`);
  }
});

test("#4 vite override floor meets astro's own vite requirement", () => {
  const astroVite = pnpmPackageJson("astro", resolved.astro[0]).dependencies?.vite;
  assert.ok(astroVite, "astro no longer declares a vite dependency — re-read README #4");
  assert.ok(
    cmp(floor(overrides.vite), floor(astroVite)) >= 0,
    `vite override ${overrides.vite} is below astro's requirement ${astroVite} — the stale-override failure of README #4(a)`,
  );
});

test("#4 wrangler declarations meet @cloudflare/vite-plugin's hard assertion", () => {
  const plugin = pnpmPackageJson("@cloudflare/vite-plugin", resolved["@cloudflare/vite-plugin"][0]);
  const need = plugin.peerDependencies.wrangler;
  const bad = declarations("wrangler").filter((d) => cmp(floor(d.range), floor(need)) < 0);
  assert.deepEqual(bad, [], `these declare wrangler below the plugin's required ${need}:\n${bad.map((b) => b.file + " " + b.range).join("\n")}`);
});

// ── The workaround switch itself ─────────────────────────────────────────────
test("ssrDepsPlugin honours STND_SSR_DEPS (full / net-only / off / invalid)", async () => {
  const load = async (mode) => {
    const prev = process.env.STND_SSR_DEPS;
    if (mode === undefined) delete process.env.STND_SSR_DEPS; else process.env.STND_SSR_DEPS = mode;
    try {
      const { ssrDepsPlugin } = await import("../../packages/cloudflare/ssr-deps.js");
      return ssrDepsPlugin({ ssrInclude: ["app-ssr-dep"], clientInclude: ["app-client-dep"] });
    } finally {
      if (prev === undefined) delete process.env.STND_SSR_DEPS; else process.env.STND_SSR_DEPS = prev;
    }
  };

  const full = await load(undefined);
  assert.ok(full.config().optimizeDeps.include.includes("app-client-dep"), "app deps must reach the client include list");
  assert.ok(full.configEnvironment("ssr").optimizeDeps.include.includes("app-ssr-dep"), "app deps must reach the SSR include list");
  assert.equal(full.configEnvironment("ssr").optimizeDeps.ignoreOutdatedRequests, true);

  const net = await load("net-only");
  assert.deepEqual(net.config().optimizeDeps.include, []);
  assert.equal(net.configEnvironment("ssr").optimizeDeps.ignoreOutdatedRequests, true);

  const off = await load("off");
  assert.equal(off.config, undefined);
  assert.equal(off.configEnvironment, undefined);

  await assert.rejects(() => load("bogus"), /STND_SSR_DEPS/);
});

// ── Documentation must not drift from the toolchain ──────────────────────────
// Each active workaround records the toolchain it was last measured against.
// Upgrade Astro or Vite without re-measuring and this fails — which is the point.
test("README 'Last re-tested' lines match the installed toolchain", () => {
  const readme = read("README.md");
  const section = readme.slice(readme.indexOf("## Active Workarounds & Hacks"), readme.indexOf("### Retired workarounds"));
  const lines = [...section.matchAll(/\*\*Last re-tested\*\*:\s*(\d{4}-\d{2}-\d{2})\s*\(([^)]*)\)/g)];
  assert.ok(lines.length >= 2, "expected 'Last re-tested' lines on the active workarounds (#1, #2)");
  for (const [, date, tools] of lines) {
    const astro = tools.match(/Astro\s+([\d.]+)/)?.[1];
    const vite = tools.match(/Vite\s+([\d.]+)/)?.[1];
    if (astro) assert.equal(astro, resolved.astro[0], `README says re-tested on Astro ${astro} (${date}); installed is ${resolved.astro[0]} — re-run \`pnpm test:workarounds:live\` and update the README`);
    if (vite) assert.equal(vite, resolved.vite[0], `README says re-tested on Vite ${vite} (${date}); installed is ${resolved.vite[0]} — re-run \`pnpm test:workarounds:live\` and update the README`);
  }
});
