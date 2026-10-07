/**
 * Cold-start dev probe — the measuring instrument behind README
 * "Active Workarounds & Hacks" #1 and #2.
 *
 * Starts `astro dev` on a fresh port with a cold Vite cache, fires a burst of
 * concurrent requests at it, and reports what came back. It never *judges*:
 * a run is one of
 *
 *   { started: false }                       the server never became ready
 *                                            (environmental — not a verdict)
 *   { started: true, statuses, signatures }  what the burst returned, plus the
 *                                            known failure signatures found in
 *                                            the dev log
 *
 * Why a burst on a cold cache: the #2 crash is a race. Vite re-optimizes a
 * dependency mid-request, replaces the chunk files, and an in-flight request
 * 500s ("The file does not exist … deps_ssr/…"). It only shows when several
 * requests overlap the first optimization pass.
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import path from "node:path";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** TCP sockets in TIME_WAIT. Near 16 000 the OS has no ephemeral port left to hand out. */
export function timeWait() {
  const r = spawnSync("netstat", ["-an", "-p", "tcp"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return (r.stdout.match(/TIME_WAIT/g) ?? []).length;
}

/**
 * On this machine Synology Drive syncs all of ~/Documents (node_modules and
 * dist included) and its local client opens thousands of short connections to
 * its daemon on 127.0.0.1:49175, draining the ephemeral ports — which the dev
 * server then cannot get (`EADDRNOTAVAIL`). Start only once the pressure is off,
 * and report what it was so a contaminated run is visible.
 */
async function waitForPorts(maxWaitMs = 120000, threshold = 2000) {
  const deadline = Date.now() + maxWaitMs;
  let n = timeWait();
  while (n > threshold && Date.now() < deadline) {
    await sleep(3000);
    n = timeWait();
  }
  return n;
}

/** Failure signatures we know how to name. Order matters: first match wins per line. */
export const SIGNATURES = [
  ["dep-file-missing", /The file does not exist at .*optimize deps directory/],
  ["outdated-optimize-dep", /Outdated Optimize Dep/i],
  ["module-runner", /Failed to (load|fetch) (url|module)/i],
];

/**
 * A free port *below* the OS ephemeral range (49152+). The dev server connects
 * back to itself during start-up; on a port inside the ephemeral range the
 * kernel can hand that connection the same number as its source port and
 * refuse it (`connect EADDRNOTAVAIL 127.0.0.1:<port>`) — a start-up failure
 * that has nothing to do with the workaround being measured.
 */
async function freePort() {
  for (let attempt = 0; attempt < 50; attempt++) {
    const port = 20000 + Math.floor(Math.random() * 12000);
    const ok = await new Promise((resolve) => {
      const srv = createServer();
      srv.once("error", () => resolve(false));
      srv.listen(port, "127.0.0.1", () => srv.close(() => resolve(true)));
    });
    if (ok) return port;
  }
  throw new Error("no free port found in 20000-31999");
}

async function up(port, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      await fetch(`http://localhost:${port}/robots.txt`, {
        signal: AbortSignal.timeout(3000),
      });
      return true;
    } catch {
      await sleep(500);
    }
  }
  return false;
}

async function down(port, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      await fetch(`http://localhost:${port}/`, { signal: AbortSignal.timeout(1000) });
      await sleep(300);
    } catch {
      return true;
    }
  }
  return false;
}

function readSignatures(appDir) {
  const log = path.join(appDir, ".astro", "dev.log");
  if (!existsSync(log)) return {};
  const found = {};
  for (const line of readFileSync(log, "utf8").split("\n")) {
    for (const [name, re] of SIGNATURES) {
      if (re.test(line)) {
        found[name] = (found[name] ?? 0) + 1;
        break;
      }
    }
  }
  return found;
}

/**
 * @param {object} o
 * @param {string} o.appDir        absolute path of the Astro app
 * @param {string[]} o.paths       routes to hit concurrently (repeat a path to overlap it)
 * @param {Record<string,string>} [o.env]  extra env (e.g. STND_SSR_DEPS)
 * @param {number} [o.startTimeoutMs]
 */
export async function coldBurst({ appDir, paths, env = {}, startTimeoutMs = 120000, startAttempts = 3 }) {
  let last;
  for (let attempt = 1; attempt <= startAttempts; attempt++) {
    last = await coldBurstOnce({ appDir, paths, env, startTimeoutMs });
    if (last.started) return { ...last, startAttempts: attempt };
  }
  return { ...last, startAttempts };
}

/**
 * The dev stack itself fails to start roughly one time in four on this machine
 * (`connect EADDRNOTAVAIL 127.0.0.1:<port>` inside workerd's own plumbing —
 * independent of any workaround under test), so a failed start is retried
 * rather than read as a result.
 */
async function coldBurstOnce({ appDir, paths, env, startTimeoutMs }) {
  const timeWaitAtStart = await waitForPorts();
  const port = await freePort();
  const run = (args) =>
    spawnSync("pnpm", ["exec", "astro", ...args], { cwd: appDir, env: { ...process.env, ...env }, encoding: "utf8" });

  run(["dev", "stop"]);
  rmSync(path.join(appDir, ".astro"), { recursive: true, force: true });
  rmSync(path.join(appDir, "node_modules", ".vite"), { recursive: true, force: true });

  const child = spawn("pnpm", ["exec", "astro", "dev", "--port", String(port), "--force"], {
    cwd: appDir,
    env: { ...process.env, WRANGLER_LOG: "error", CLOUDFLARE_VITE_FORCE_LOCAL: "true", ...env },
    stdio: "ignore",
    detached: true,
  });
  child.unref();

  try {
    if (!(await up(port, startTimeoutMs))) {
      const log = path.join(appDir, ".astro", "dev.log");
      const tail = existsSync(log) ? readFileSync(log, "utf8").split("\n").slice(-6).join("\n") : "(no dev.log)";
      return { started: false, port, timeWaitAtStart, startupTail: tail };
    }

    const results = await Promise.all(
      paths.map(async (p) => {
        try {
          const res = await fetch(`http://localhost:${port}${p}`, {
            signal: AbortSignal.timeout(120000),
          });
          const body = await res.text();
          return { path: p, status: res.status, body };
        } catch (e) {
          return { path: p, status: 0, body: "", error: String(e) };
        }
      }),
    );
    return {
      started: true,
      port,
      timeWaitAtStart,
      statuses: results.map((r) => r.status),
      results,
      signatures: readSignatures(appDir),
    };
  } finally {
    run(["dev", "stop"]);
    await down(port);
  }
}

/** Run `coldBurst` n times and tally. `started: false` runs are counted apart, never as failures. */
export async function repeatBurst(n, opts) {
  const runs = [];
  for (let i = 0; i < n; i++) runs.push(await coldBurst(opts));
  const valid = runs.filter((r) => r.started);
  const failed = valid.filter((r) => r.statuses.some((s) => s >= 500 || s === 0));
  return { runs: n, started: valid.length, failedRuns: failed.length, raw: runs };
}
