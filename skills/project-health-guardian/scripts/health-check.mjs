#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const args = new Set(process.argv.slice(2));
const learn = !args.has("--no-learn");
const strict = args.has("--strict");

const cwd = process.cwd();
const stateDir = path.join(cwd, "skills", "project-health-guardian", "state");
const statePath = path.join(stateDir, "issues.json");

const checks = [
  {
    name: "Monorepo check",
    command: "pnpm check",
  },
  {
    name: "stnd.gd tests",
    command: "cd apps/stnd.gd && pnpm test",
  },
];

function runCheck(check) {
  const result = spawnSync(check.command, {
    cwd,
    shell: true,
    encoding: "utf8",
    maxBuffer: 1024 * 1024 * 20,
  });

  const stdout = result.stdout || "";
  const stderr = result.stderr || "";
  const combined = `${stdout}\n${stderr}`;

  return {
    name: check.name,
    command: check.command,
    code: Number.isInteger(result.status) ? result.status : 1,
    output: combined,
  };
}

function normalizeSignature(line) {
  return line
    .replace(/\/Users\/[^\s)]+/g, "<path>")
    .replace(/[A-Z]:\\[^\s)]+/g, "<path>")
    .replace(/\d{2}:\d{2}:\d{2}/g, "<time>")
    .replace(/\d+\.\d+s/g, "<duration>")
    .replace(/\b\d+\b/g, "<n>")
    .trim();
}

function extractSignatures(output) {
  const lines = output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const signatures = new Set();
  for (const line of lines) {
    const lower = line.toLowerCase();
    const ignoreSignal =
      /found 0 errors and 0 warnings/i.test(line) ||
      /x \d+ dependency violations \(0 errors, 0 warnings\)/i.test(line) ||
      /\[plugin vite:reporter\]\s*$/i.test(line);
    if (ignoreSignal) {
      continue;
    }

    const isSignal =
      line.includes("[WARN]") ||
      lower.startsWith("warning") ||
      lower.includes(" error") ||
      lower.startsWith("error") ||
      line.includes("ERR_") ||
      line.includes("Command failed with exit code") ||
      line.includes("Generated an empty chunk") ||
      line.includes("dynamic import will not move module into another chunk") ||
      line.includes("is not recognized as a valid pseudo-class");
    if (isSignal) {
      signatures.add(normalizeSignature(line));
    }
  }
  return [...signatures];
}

function readState() {
  if (!fs.existsSync(statePath)) {
    return {
      schemaVersion: 1,
      updatedAt: null,
      knownIssues: {},
    };
  }
  const raw = fs.readFileSync(statePath, "utf8");
  return JSON.parse(raw);
}

function writeState(state) {
  fs.mkdirSync(stateDir, { recursive: true });
  fs.writeFileSync(statePath, `${JSON.stringify(state, null, 2)}\n`, "utf8");
}

function walkFiles(dir, predicate, out = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === "node_modules" || entry.name === ".git") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, predicate, out);
      continue;
    }
    if (entry.isFile() && predicate(full)) out.push(full);
  }
  return out;
}

function scanArchitectureFindings() {
  const findings = [];
  const routesRoot = path.join(cwd, "apps", "stnd.gd", "modules");
  if (!fs.existsSync(routesRoot)) return findings;

  const routeFiles = walkFiles(
    routesRoot,
    (file) => file.endsWith(".astro") && file.includes(`${path.sep}routes${path.sep}`),
  );

  for (const file of routeFiles) {
    const rel = path.relative(cwd, file);
    const content = fs.readFileSync(file, "utf8");
    const moduleMatch = rel.match(/apps\/stnd\.gd\/modules\/([^/]+)\//);
    const moduleName = moduleMatch ? moduleMatch[1] : "unknown";

    const scriptRegex = /<script\b[^>]*>([\s\S]*?)<\/script>/g;
    let match;
    while ((match = scriptRegex.exec(content)) !== null) {
      const body = (match[1] || "").trim();
      if (!body) continue;
      const lineCount = body.split(/\r?\n/).length;
      const hasRuntimeLogic =
        /addEventListener|fetch\(|window\.|location\.|history\.|CustomEvent|setInterval|setTimeout|astro:actions/.test(
          body,
        );

      if (lineCount >= 20 && hasRuntimeLogic) {
        findings.push(
          `[ARCH] long inline route script in ${rel} (${lineCount} lines) — move to modules/${moduleName}/client/*.ts`,
        );
      }
    }
  }

  return findings;
}

const now = new Date().toISOString();
const state = readState();

const results = checks.map(runCheck);
const architectureFindings = scanArchitectureFindings();
const allSignatures = new Set([
  ...results.flatMap((r) => extractSignatures(r.output)),
  ...architectureFindings,
]);

const newlySeen = [];
for (const signature of allSignatures) {
  const known = state.knownIssues[signature];
  if (!known) {
    newlySeen.push(signature);
    if (learn) {
      state.knownIssues[signature] = {
        firstSeen: now,
        lastSeen: now,
        count: 1,
      };
    }
    continue;
  }
  if (learn) {
    known.lastSeen = now;
    known.count += 1;
  }
}

if (learn) {
  state.updatedAt = now;
  writeState(state);
}

const failingChecks = results.filter((r) => r.code !== 0);

console.log("Health Check Summary");
console.log("====================");
for (const result of results) {
  const status = result.code === 0 ? "PASS" : `FAIL (${result.code})`;
  console.log(`- ${result.name}: ${status}`);
}
console.log("");
console.log(`Known issue signatures: ${Object.keys(state.knownIssues).length}`);
console.log(`New issue signatures this run: ${newlySeen.length}`);
console.log(`Architecture findings this run: ${architectureFindings.length}`);

if (architectureFindings.length > 0) {
  console.log("");
  console.log("Architecture findings:");
  for (const finding of architectureFindings) {
    console.log(`- ${finding}`);
  }
}

if (newlySeen.length > 0) {
  console.log("");
  console.log("New signatures:");
  for (const signature of newlySeen) {
    console.log(`- ${signature}`);
  }
}

if (failingChecks.length > 0) {
  console.error("");
  console.error(`Failing checks: ${failingChecks.length}`);
  for (const failure of failingChecks) {
    const tail = failure.output
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(-20);
    console.error("");
    console.error(`[${failure.name}] ${failure.command}`);
    for (const line of tail) {
      console.error(`  ${line}`);
    }
  }
  process.exit(1);
}

if (strict && newlySeen.length > 0) {
  console.error("");
  console.error("Strict mode failed: new issue signatures detected.");
  process.exit(2);
}
