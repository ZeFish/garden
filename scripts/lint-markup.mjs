#!/usr/bin/env node
/**
 * scripts/lint-markup.mjs
 *
 * Scans components (.astro, .svelte) for semantic purity and Single Source of Truth:
 *   1. ERR_SEMANTIC_TAG_REDUNDANT: Tag-duplicating classes on semantic elements (<nav class="*-nav">, etc.)
 *      Docs: https://stnd.build/manual/diagnostic/semantic-tag-redundant
 *   2. ERR_HYBRID_ELEMENT_STYLING: Mixing layout utilities (.flex, .grid, etc.) with inline layout styles
 *      Docs: https://stnd.build/manual/diagnostic/hybrid-element-styling
 *
 * Usage:
 *     node scripts/lint-markup.mjs                   # Scan and report
 *     node scripts/lint-markup.mjs --ratchet         # Enforce ratchet (fails if violations increase)
 *     node scripts/lint-markup.mjs --update-baseline # Lock in new lower baseline
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(__filename), "..");

const ARGS = process.argv.slice(2);
const RATCHET_MODE = ARGS.includes("--ratchet");
const UPDATE_BASELINE = ARGS.includes("--update-baseline");
const BASELINE_FILE = path.join(path.dirname(__filename), "lint-markup.baseline.json");

const EXTENSIONS = [".astro", ".svelte"];
const SCAN_DIRS = ["apps", "packages"];
const SKIP_FOLDERS = [
  "node_modules",
  "dist",
  ".astro",
  ".git",
  ".turbo",
  ".svelte-kit",
  "build",
  "generated",
  "coverage"
];

function findFiles(dir) {
  let results = [];
  if (!fs.existsSync(dir)) return results;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (SKIP_FOLDERS.includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...findFiles(full));
    } else if (EXTENSIONS.some(ext => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

export function lintFile(filePath) {
  const content = fs.readFileSync(filePath, "utf-8");
  const lines = content.split("\n");
  const relPath = path.relative(ROOT, filePath);
  const issues = [];

  lines.forEach((line, index) => {
    const lineNum = index + 1;
    const trimmed = line.trim();

    // Skip comments
    if (trimmed.startsWith("<!--") || trimmed.startsWith("//") || trimmed.startsWith("/*") || trimmed.startsWith("*")) {
      return;
    }

    // 1. Semantic Tag Redundant (ERR_SEMANTIC_TAG_REDUNDANT)
    const tagMatch = line.match(/<(header|footer|nav|aside|dialog|main)\b[^>]*class=["']([^"']+)["']/i);
    if (tagMatch) {
      const tag = tagMatch[1].toLowerCase();
      const classes = tagMatch[2].split(/\s+/);
      const redundant = classes.find(c => c.toLowerCase().includes(tag));
      if (redundant) {
        issues.push({
          code: "ERR_SEMANTIC_TAG_REDUNDANT",
          file: relPath,
          line: lineNum,
          tag,
          class: redundant,
          snippet: trimmed,
          message: `Found tag-duplicating class ".${redundant}" on <${tag}>.`,
          doc: "https://stnd.build/manual/diagnostic/semantic-tag-redundant"
        });
      }
    }

    // 2. Hybrid Element Styling (ERR_HYBRID_ELEMENT_STYLING)
    if (/class=["'][^"']*\b(flex|grid|grid-\d+|items-|justify-|gap-)[^"']*["'][^>]*style=["'][^"']*(?:display|gap|align-items|justify-content):/i.test(line)) {
      issues.push({
        code: "ERR_HYBRID_ELEMENT_STYLING",
        file: relPath,
        line: lineNum,
        snippet: trimmed,
        message: `Element mixes framework utility layout classes with inline layout styles.`,
        doc: "https://stnd.build/manual/diagnostic/hybrid-element-styling"
      });
    }
  });

  return issues;
}

function run() {
  const allFiles = [];
  for (const dir of SCAN_DIRS) {
    allFiles.push(...findFiles(path.join(ROOT, dir)));
  }

  const fileIssuesMap = {};
  let totalIssues = 0;

  for (const file of allFiles) {
    const issues = lintFile(file);
    if (issues.length > 0) {
      const rel = path.relative(ROOT, file);
      fileIssuesMap[rel] = issues;
      totalIssues += issues.length;
    }
  }

  if (UPDATE_BASELINE) {
    const baseline = {
      total: totalIssues,
      files: {}
    };
    for (const [f, issues] of Object.entries(fileIssuesMap)) {
      baseline.files[f] = issues.length;
    }
    fs.writeFileSync(BASELINE_FILE, JSON.stringify(baseline, null, 2) + "\n");
    console.log(`[lint-markup] Baseline updated: ${totalIssues} issue(s) recorded in ${path.relative(ROOT, BASELINE_FILE)}.`);
    process.exit(0);
  }

  if (RATCHET_MODE) {
    if (!fs.existsSync(BASELINE_FILE)) {
      console.error(`[lint-markup] Ratchet error: baseline file ${BASELINE_FILE} not found. Run with --update-baseline first.`);
      process.exit(1);
    }
    const baseline = JSON.parse(fs.readFileSync(BASELINE_FILE, "utf-8"));
    const baselineTotal = baseline.total || 0;

    let hasRegression = false;
    const newViolations = [];

    for (const [f, issues] of Object.entries(fileIssuesMap)) {
      const allowed = baseline.files[f] || 0;
      if (issues.length > allowed) {
        hasRegression = true;
        const excess = issues.slice(allowed);
        newViolations.push(...excess);
      }
    }

    if (totalIssues > baselineTotal || hasRegression) {
      console.error(`\n❌ [lint-markup] FATAL: Semantic or Single-Source-of-Truth markup regression detected!`);
      console.error(`   Total issues: ${totalIssues} (baseline allowed: ${baselineTotal})\n`);
      for (const v of newViolations) {
        console.error(`  [${v.code}] ${v.file}:${v.line}`);
        console.error(`    ${v.message}`);
        console.error(`    Snippet: ${v.snippet}`);
        console.error(`    Diagnostic & Fix: ${v.doc}\n`);
      }
      process.exit(1);
    }

    if (totalIssues < baselineTotal) {
      console.log(`[lint-markup] Ratchet improved! Down from ${baselineTotal} to ${totalIssues} issue(s). Run 'pnpm lint:markup --update-baseline' to lock in.`);
    } else {
      console.log(`[lint-markup] Ratchet holds: ${totalIssues} baseline issue(s), none added.`);
    }
    process.exit(0);
  }

  // Default summary report
  console.log(`\n=== Standard Framework Markup & Semantics Auditor ===`);
  console.log(`Total scanned files: ${allFiles.length}`);
  console.log(`Total issues found: ${totalIssues}\n`);

  for (const [f, issues] of Object.entries(fileIssuesMap)) {
    console.log(`📁 ${f} (${issues.length} issue${issues.length > 1 ? "s" : ""}):`);
    for (const issue of issues) {
      console.log(`  Line ${issue.line} [${issue.code}]: ${issue.message}`);
      console.log(`    Docs: ${issue.doc}`);
    }
    console.log("");
  }
}

run();
