/**
 * Live re-test of the README "Active Workarounds & Hacks" section.
 *
 *     pnpm test:workarounds:live            # all of it, several minutes
 *     UPDATE_BASELINES=1 pnpm test:workarounds:live   # re-record artifact counts
 *     LIVE_COMPARE=1 LIVE_RUNS=6 pnpm test:workarounds:live  # full vs net-only vs off, 6 cold starts each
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
const RUNS = Number(process.env.LIVE_RUNS ?? 2);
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

// ── #2 — cold-start burst ────────────────────────────────────────────────────
// Measured 2026-10-07 (Astro 7.3.6 / Vite 8.3.3 / adapter 14.3.4, 6 cold starts
// per mode): every cold start logs the "file does not exist … deps_ssr/…" crash,
// and about one burst in three answers 5xx on most requests — identically with
// the pre-bundling lists (`full`), without them (`off`), and with only the
// safety net (`net-only`). The bug is real; the lists do not stop it.
//
// So this is a CANARY, not a gate: it passes while the bug is alive and fails
// the day it is not, because that is the day README #2 can be retired. (A test
// demanding "no 5xx" would fail forever on a bug we know about.)
const BURST = ["/", "/privacy/", "/terms/", "/eink-demo", "/magic-paste-demo", "/plugins/test-katex", "/plugins/test-mermaid", "/plugins/test-p5", "/rss.xml", "/", "/privacy/", "/terms/", "/eink-demo", "/rss.xml"];
const sigTotal = (run) => Object.values(run.signatures).reduce((a, b) => a + b, 0);

test("#2 canary: the cold-start dep-optimizer crash is still reproducible", async (t) => {
  const r = await repeatBurst(RUNS, { appDir: GD, paths: BURST, env: { STND_SSR_DEPS: "full" } });
  assert.ok(r.started > 0, "no cold start succeeded — nothing was measured (see startupTail in the dev log)");
  const sigs = r.raw.filter((x) => x.started).map(sigTotal);
  t.diagnostic(`full  started ${r.started}/${r.runs}  runs answering 5xx ${r.failedRuns}  crash signatures per run [${sigs.join(", ")}]`);
  assert.ok(
    sigs.some((n) => n > 0),
    `README #2 no longer reproduces over ${r.started} cold starts (0 crash signatures, ${r.failedRuns} runs with 5xx). ` +
      "Re-run with LIVE_COMPARE=1 and LIVE_RUNS=6; if it stays clean, retire ssrDepsPlugin's lists and move #2 to 'Retired workarounds'.",
  );
});

// Optional and slow: does the workaround change anything? Prints, never fails.
test("#2 comparison (LIVE_COMPARE=1): full vs net-only vs off", { skip: process.env.LIVE_COMPARE !== "1" }, async (t) => {
  for (const mode of ["full", "net-only", "off"]) {
    const r = await repeatBurst(RUNS, { appDir: GD, paths: BURST, env: { STND_SSR_DEPS: mode } });
    const sigs = r.raw.filter((x) => x.started).map(sigTotal);
    t.diagnostic(`${mode.padEnd(8)} started ${r.started}/${r.runs}  runs answering 5xx ${r.failedRuns}  crash signatures per run [${sigs.join(", ")}]`);
  }
});

after(() => {
  if (UPDATE) writeFileSync(BASELINES, JSON.stringify(baselines, null, 2) + "\n");
});
