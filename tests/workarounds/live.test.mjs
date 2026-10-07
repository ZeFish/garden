/**
 * Live re-test of the README "Active Workarounds & Hacks" section.
 *
 *     pnpm test:workarounds:live            # all of it, several minutes
 *     UPDATE_BASELINES=1 pnpm test:workarounds:live   # re-record artifact counts
 *     LIVE_RUNS=6 pnpm test:workarounds:live           # more cold starts per variant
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

// ── Retired #1 — getCollection() inside an injected route, in dev ────────────
test("retired #1: an injected route reads its collection under `astro dev`", async (t) => {
  const run = await coldBurst({ appDir: GD, paths: ["/rss.xml"] });
  assert.ok(run.started, `dev server never started in ${run.startAttempts} attempts:\n${run.startupTail}`);
  const [{ status, body }] = run.results;
  assert.equal(status, 200);
  const items = (body.match(/<item>/g) ?? []).length;
  assert.ok(
    items > 0,
    "getCollection() returned nothing inside an injected route under astro dev — the Astro 6.x bug is back. " +
      "The `vault` singleton that worked around it was removed from @stnd/loader-vault on 2026-10-07; restore it from commit 7f0ea3a4a (README 'Retired workarounds')",
  );
  t.diagnostic(`/rss.xml served ${items} items in dev`);
});

// ── #1 — cold-start burst ────────────────────────────────────────────────────
// The crash: better-auth lazily imports its Kysely adapter, the dep optimizer
// re-hashes that chunk mid-request, and a cold dev server logs
// "The file does not exist … deps_ssr/kysely-adapter-*.js" (AccountMiddleware
// swallows it, so session validation fails silently behind a 200).
//
// Measured 2026-10-07 (Astro 7.3.6 / Vite 8.3.3 / adapter 14.3.4, 6 cold starts
// per variant): 34 crash signatures and 1 burst of 5xx WITHOUT the exclusion,
// 0 and 0 WITH it. The pre-bundling lists alone changed nothing (2/6 vs 2/6).
// So `stnd.gd` excludes better-auth from the SSR optimizer (`ssrExclude`).
const BURST = ["/", "/privacy/", "/terms/", "/eink-demo", "/magic-paste-demo", "/plugins/test-katex", "/plugins/test-mermaid", "/plugins/test-p5", "/rss.xml", "/api/auth/get-session", "/", "/privacy/", "/terms/", "/eink-demo", "/rss.xml"];
const sigTotal = (run) => Object.values(run.signatures).reduce((a, b) => a + b, 0);
const summarize = (r) => `started ${r.started}/${r.runs}  bursts with 5xx ${r.failedRuns}  crash signatures per run [${r.raw.filter((x) => x.started).map(sigTotal).join(", ")}]  socket TIME_WAIT at start [${r.raw.map((x) => x.timeWaitAtStart).join(", ")}]`;

test("#1 fix holds: the production setup shows no dep-optimizer crash on a cold start", async (t) => {
  const r = await repeatBurst(RUNS, { appDir: GD, paths: BURST });
  t.diagnostic(`production   ${summarize(r)}`);
  assert.ok(r.started > 0, "no cold start succeeded — nothing was measured");
  const sigs = r.raw.filter((x) => x.started).map(sigTotal);
  assert.deepEqual(sigs.filter((n) => n > 0), [], "the 'file does not exist … deps_ssr' crash is back with the exclusion on — README #1");
  assert.equal(r.failedRuns, 0, "a cold-start burst answered 5xx or nothing");
  // The burst includes the auth endpoint: the exclusion must not have broken it.
  const session = r.raw.find((x) => x.started)?.results.find((x) => x.path === "/api/auth/get-session");
  assert.equal(session?.status, 200, "/api/auth/get-session no longer answers 200 with better-auth excluded");
});

// CANARY: with the exclusion switched off the bug must still be there. If it is
// not, upstream fixed it and the exclusion (and README #1) can be retired.
test("#1 canary: without the exclusion the crash is still reproducible", async (t) => {
  const r = await repeatBurst(RUNS, { appDir: GD, paths: BURST, env: { STND_SSR_EXCLUDE: "none" } });
  t.diagnostic(`no exclusion ${summarize(r)}`);
  assert.ok(r.started > 0, "no cold start succeeded — nothing was measured");
  assert.ok(
    r.raw.filter((x) => x.started).some((x) => sigTotal(x) > 0),
    `README #1 no longer reproduces over ${r.started} cold starts WITHOUT the exclusion. ` +
      "Re-run with LIVE_RUNS=6; if it stays clean, drop `ssrExclude` from apps/stnd.gd/astro.config.mjs and move #1 to 'Retired workarounds'.",
  );
});

after(() => {
  if (UPDATE) writeFileSync(BASELINES, JSON.stringify(baselines, null, 2) + "\n");
});
