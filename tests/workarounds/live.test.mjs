/**
 * Live re-test of the README "Active Workarounds & Hacks" section.
 *
 *     pnpm test:workarounds:live            # all of it, several minutes
 *     UPDATE_BASELINES=1 pnpm test:workarounds:live   # re-record artifact counts
 *     LIVE_RUNS=6 pnpm test:workarounds:live           # more cold starts per mode
 *
 * Run it after any Astro / Vite / adapter / wrangler upgrade, then update the
 * "Last re-tested" lines in the README (the fast test fails until you do).
 * It builds and starts real dev servers, so it is deliberately not part of
 * `pnpm test`.
 */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ROOT, json } from "./lib/repo.mjs";
import { buildClean, inspectArtifacts } from "./lib/build-probe.mjs";
import { coldBurst, repeatBurst } from "./lib/dev-probe.mjs";

const BASELINES = path.join(ROOT, "tests/workarounds/baselines.json");
const baselines = json("tests/workarounds/baselines.json");
const UPDATE = process.env.UPDATE_BASELINES === "1";
const RUNS = Number(process.env.LIVE_RUNS ?? 3);
const GD = path.join(ROOT, "apps/stnd.gd");

// ── Re-test protocol: a green build is not proof ─────────────────────────────
for (const [app, expected] of Object.entries(baselines.apps)) {
  test(`build ${app}: clean dist emits the baseline artifacts`, (t) => {
    const built = buildClean(app);
    assert.equal(built.exit, 0, `astro build failed:\n${built.log.slice(-2000)}`);
    const got = inspectArtifacts(built.appDir);

    assert.deepEqual(got.brokenImports, [], "chunks import files that were never emitted");
    assert.deepEqual(got.missingAssets, [], "pages reference /_astro/ assets that were never emitted");

    if (UPDATE) {
      baselines.apps[app] = {
        clientChunks: got.clientChunks,
        pages: got.pages,
        ...(expected.rssItems !== undefined && { rssItems: got.rssItems }),
      };
      return;
    }
    assert.equal(got.clientChunks, expected.clientChunks, `client chunks: ${got.clientChunks}, baseline ${expected.clientChunks} (exit 0 is not proof — see README re-test protocol)`);
    assert.equal(got.pages, expected.pages, `prerendered pages: ${got.pages}, baseline ${expected.pages}`);
    if (expected.rssItems !== undefined) {
      assert.ok(got.rssItems > 0, "rss.xml has no items — is the vault path in src/content.config.ts still right?");
      assert.equal(got.rssItems, expected.rssItems, `rss items: ${got.rssItems}, baseline ${expected.rssItems} (articles added or removed? re-record with UPDATE_BASELINES=1)`);
    }
    t.diagnostic(`${app}: ${got.clientChunks} chunks, ${got.pages} pages${got.rssItems != null ? `, ${got.rssItems} rss items` : ""}`);
  });
}

// ── #1 — getCollection() inside an injected route, in dev ────────────────────
test("#1 injected route reads its collection under `astro dev`", async (t) => {
  const run = await coldBurst({ appDir: GD, paths: ["/rss.xml"] });
  assert.ok(run.started, `dev server never started in ${run.startAttempts} attempts:\n${run.startupTail}`);
  const [{ status, body }] = run.results;
  assert.equal(status, 200);
  const items = (body.match(/<item>/g) ?? []).length;
  assert.ok(
    items > 0,
    "getCollection() returned nothing inside an injected route under astro dev — README #1 is back: " +
      "read the `vault` singleton from @stnd/loader-vault in injected routes again, and restore the loader's warning",
  );
  t.diagnostic(`/rss.xml served ${items} items in dev`);
});

// ── #2 — cold-start burst, with and without the pre-bundling lists ───────────
const BURST = ["/", "/privacy/", "/terms/", "/eink-demo", "/magic-paste-demo", "/plugins/test-katex", "/plugins/test-mermaid", "/plugins/test-p5", "/rss.xml", "/", "/privacy/", "/terms/", "/eink-demo", "/rss.xml"];

test("#2 cold-start burst: production setup never answers 5xx, and how it compares to 'off'", async (t) => {
  const tally = {};
  for (const mode of ["full", "off"]) {
    const r = await repeatBurst(RUNS, { appDir: GD, paths: BURST, env: { STND_SSR_DEPS: mode } });
    const sigs = r.raw.filter((x) => x.started).map((x) => Object.values(x.signatures).reduce((a, b) => a + b, 0));
    tally[mode] = { ...r, sigs };
    t.diagnostic(`${mode.padEnd(4)}  started ${r.started}/${r.runs}  runs with 5xx ${r.failedRuns}  log-signatures per run [${sigs.join(", ")}]`);
  }
  assert.ok(tally.full.started > 0, "no full-mode run ever started — nothing was measured");
  assert.equal(tally.full.failedRuns, 0, "the production setup answered 5xx/no-answer during a cold-start burst (README #2)");

  // Informational: is the workaround earning its keep? Fails only with STRICT_NECESSITY=1.
  if (tally.off.started > 0 && tally.off.failedRuns <= tally.full.failedRuns) {
    const total = (m) => tally[m].sigs.reduce((a, b) => a + b, 0);
    const msg = `'off' was no worse than 'full' (5xx runs ${tally.off.failedRuns} vs ${tally.full.failedRuns}; log signatures ${total("off")} vs ${total("full")}) — ssrDepsPlugin is not demonstrably necessary on this toolchain`;
    t.diagnostic(msg);
    if (process.env.STRICT_NECESSITY === "1") assert.fail(msg);
  }
});

after(() => {
  if (UPDATE) writeFileSync(BASELINES, JSON.stringify(baselines, null, 2) + "\n");
});
