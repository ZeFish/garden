import { promisify } from "node:util";
import { exec as execCb } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const exec = promisify(execCb);
const DIST_WORKER = "dist/_worker.js";
const DIST_CLIENT_DIR = "dist/_astro";
const MAX_MODULE_SIZE = 10 * 1024 * 1024; // 10 MB (Cloudflare Functions limit)
const MAX_TOTAL_SIZE = 15 * 1024 * 1024; // 15 MB safety target
const PERF_THRESHOLD_MS = 50; // Cloudflare CPU soft limit
const DEV_SERVER = "http://127.0.0.1:8088"; // Development server URL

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

  // Calculate total size of all files in the worker directory
  let totalSize = 0;
  function calculateDirSize(dirPath) {
    const items = fs.readdirSync(dirPath);
    for (const item of items) {
      const itemPath = path.join(dirPath, item);
      const stats = fs.statSync(itemPath);
      if (stats.isDirectory()) {
        calculateDirSize(itemPath);
      } else {
        totalSize += stats.size;
      }
    }
  }
  calculateDirSize(DIST_WORKER);

  const sizeMB = totalSize / 1024 / 1024;
  if (totalSize > MAX_MODULE_SIZE) {
    throw new Error(
      `Worker bundle exceeds 10 MB limit: ${sizeMB.toFixed(2)} MB`,
    );
  }
  log(
    `Worker module size OK: ${sizeMB.toFixed(2)} MB`,
    "success",
  );
}

async function measureTotal() {
  let total = 0;

  // Calculate total size of all files in the worker directory
  if (fs.existsSync(DIST_WORKER)) {
    function calculateDirSize(dirPath) {
      const items = fs.readdirSync(dirPath);
      for (const item of items) {
        const itemPath = path.join(dirPath, item);
        const stats = fs.statSync(itemPath);
        if (stats.isDirectory()) {
          calculateDirSize(itemPath);
        } else {
          total += stats.size;
        }
      }
    }
    calculateDirSize(DIST_WORKER);
  }

  // Check if under Cloudflare Functions 10MB limit
  const maxFunctionSize = 10 * 1024 * 1024; // 10MB
  if (total > maxFunctionSize) {
    throw new Error(
      `Function bundle exceeds Cloudflare limit: ${(total / 1024 / 1024).toFixed(2)} MB > 10MB`,
    );
  }

  log(
    `Function bundle size OK: ${(total / 1024 / 1024).toFixed(2)} MB`,
    "success",
  );
}

async function measurePerf() {
  const maxRetries = 3;
  const retryDelay = 2000;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const start = performance.now();
      const response = await fetch(`${DEV_SERVER}/`, {
        method: "GET",
        headers: { "User-Agent": "capacity-check" },
        signal: AbortSignal.timeout(10000), // 10s timeout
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
      return; // Success, exit function

    } catch (error) {
      if (attempt === maxRetries) {
        throw new Error(`Performance check failed after ${maxRetries} attempts: ${error.message}`);
      }
      log(`Attempt ${attempt} failed, retrying in ${retryDelay}ms...`, "warning");
      await new Promise(resolve => setTimeout(resolve, retryDelay));
    }
  }
}

async function cleanup() {
  try {
    // Kill any processes using port 8088 (same as package.json clean:ports)
    await exec("lsof -ti:8088 | xargs kill -9 2>/dev/null || true");
    // Also try the more specific process killing
    await exec("pkill -f 'wrangler pages dev' || true");
    await exec("pkill -f 'npm run dev:ssr' || true");
    // Wait a moment for processes to fully terminate
    await new Promise(resolve => setTimeout(resolve, 2000));
  } catch (error) {
    // Ignore cleanup errors but log them
    log(`Cleanup warning: ${error.message}`, "warning");
  }
}

(async () => {
  try {
    log("🚀 Starting Cloudflare capacity check...", "info");

    // Build the project (skip clean since we want to test existing build)
    log("📦 Building Astro...", "info");
    await exec("astro build");

    // Check bundle sizes
    log("📏 Checking bundle sizes...", "info");
    await measureBundle();
    await measureTotal();

    // Clean up any existing servers before starting
    await cleanup();

    // Clean up any existing servers before starting
    await cleanup();

    // Start local dev server for performance testing
    log("🔧 Starting local Pages Function runtime...", "info");
    exec("wrangler pages dev ./dist --port 8088");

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
