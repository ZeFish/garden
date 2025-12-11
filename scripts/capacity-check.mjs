import { promisify } from "node:util";
import { exec as execCb } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const exec = promisify(execCb);
const DIST_WORKER = "dist/_worker.js";
const DIST_CLIENT_DIR = "dist/_astro";
const MAX_MODULE_SIZE = 1024 * 1024; // 1 MB
const MAX_TOTAL_SIZE = 15 * 1024 * 1024; // 15 MB safety target
const PERF_THRESHOLD_MS = 50; // Cloudflare CPU soft limit
const DEV_SERVER = "http://127.0.0.1:8789"; // Development server URL

function log(message, type = "info") {
  const colors = {
    green: "\x1b[32m",
    yellow: "\x1b[33m",
    red: "\x1b[31m",
    bold: "\x1b[1m",
    reset: "\x1b[0m",
  };

  const color =
    type === "success"
      ? colors.green
      : type === "warning"
        ? colors.yellow
        : type === "error"
          ? colors.red
          : "";

  console.log(`${color}${message}${colors.reset}`);
}

async function measureBundle() {
  if (!fs.existsSync(DIST_WORKER)) {
    throw new Error(`Worker module not found at ${DIST_WORKER}`);
  }

  const stats = fs.statSync(DIST_WORKER);
  if (stats.size > MAX_MODULE_SIZE) {
    throw new Error(
      `Worker module exceeds 1 MB: ${(stats.size / 1024 / 1024).toFixed(2)} MB`,
    );
  }
  log(
    `Worker module size OK: ${(stats.size / 1024 / 1024).toFixed(2)} MB`,
    "success",
  );
}

async function measureTotal() {
  let total = 0;

  // Check worker module
  if (fs.existsSync(DIST_WORKER)) {
    total += fs.statSync(DIST_WORKER).size;
  }

  // Check client assets
  if (fs.existsSync(DIST_CLIENT_DIR)) {
    const clientFiles = fs.readdirSync(DIST_CLIENT_DIR);
    clientFiles.forEach((f) => {
      const filePath = path.join(DIST_CLIENT_DIR, f);
      if (fs.statSync(filePath).isFile()) {
        total += fs.statSync(filePath).size;
      }
    });
  }

  if (total > MAX_TOTAL_SIZE) {
    throw new Error(
      `Total bundle exceeds safe target (${(total / 1024 / 1024).toFixed(2)} MB)`,
    );
  }
  log(
    `Total bundle size OK: ${(total / 1024 / 1024).toFixed(2)} MB`,
    "success",
  );
}

async function measurePerf() {
  const start = performance.now();

  try {
    const response = await fetch(`${DEV_SERVER}/`, {
      method: "GET",
      headers: { "User-Agent": "capacity-check" },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const duration = performance.now() - start;

    if (duration > PERF_THRESHOLD_MS) {
      log(
        `Warning: handler took ${duration.toFixed(1)} ms (over ${PERF_THRESHOLD_MS} ms target)`,
        "warning",
      );
    } else {
      log(`Perf OK: ${duration.toFixed(1)} ms`, "success");
    }
  } catch (error) {
    throw new Error(`Performance check failed: ${error.message}`);
  }
}

async function cleanup() {
  try {
    await exec("pkill -f 'wrangler pages dev' || true");
    await exec("pkill -f 'npm run dev:ssr' || true");
  } catch (error) {
    // Ignore cleanup errors
  }
}

(async () => {
  try {
    log("🚀 Starting Cloudflare capacity check...", "info");

    // Build the project
    log("📦 Building Astro...", "info");
    await exec("npm run build");

    // Check bundle sizes
    log("📏 Checking bundle sizes...", "info");
    await measureBundle();
    await measureTotal();

    // Start local dev server for performance testing
    log("🔧 Starting local Pages Function runtime...", "info");
    exec("npm run dev:ssr --port 8789");

    // Wait for server to start
    await new Promise((resolve) => setTimeout(resolve, 5000));

    // Measure performance
    log("⚡ Measuring performance...", "info");
    await measurePerf();

    log("✅ Capacity check passed.", "success");
    process.exit(0);
  } catch (err) {
    log("❌ Capacity check failed.", "error");
    log(err.message || err, "error");
    process.exit(1);
  } finally {
    await cleanup();
  }
})();
