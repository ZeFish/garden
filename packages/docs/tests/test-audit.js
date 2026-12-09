import path from "node:path";
import assert from "node:assert";
import { fileURLToPath } from "node:url";
import { auditApplication } from "../src/auditors/app-auditor.js";
import { lintMarkup } from "../src/auditors/style-auditor.js";
import { extractTokens } from "../src/data/tokens.js";
import { UTILITIES } from "../src/data/utilities.js";
import { HOOKS_SPEC } from "../src/data/hooks.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STND_GD_PATH = path.resolve(__dirname, "../../../apps/stnd.gd");

console.log("=== 1. Checking Design Tokens Extractor ===");
const tokens = extractTokens();
console.log(`Extracted ${tokens.length} design tokens (e.g., ${tokens.slice(0, 3).map(t => t.name).join(", ")})`);

console.log("\n=== 2. Checking HTML Utilities & Semantics ===");
console.log(`Registered ${UTILITIES.length} utility categories with ${UTILITIES.reduce((acc, c) => acc + c.classes.length, 0)} classes/components`);

console.log("\n=== 3. Checking Unified Hooks Spec ===");
console.log(`Hooks spec loaded: ${HOOKS_SPEC.types.length} hook types and ${HOOKS_SPEC.rules.length} enforcement rules`);

console.log("\n=== 4. Auditing Standard Garden (apps/stnd.gd) ===");
const report = auditApplication(STND_GD_PATH);

console.log(`App Audit Status: ${report.complianceStatus}`);
console.log(`Total Issues: ${report.totalIssues} (${report.errorsCount} errors, ${report.warningsCount} warnings)`);
console.log(`Laws Summary:`, JSON.stringify(report.lawsSummary, null, 2));
console.log(`Total Modules Scanned: ${report.modulesAudit.length}`);
console.log(`Total Hooks Discovered: ${report.hooksRegistry.length}`);

// Print hook discovery summary
console.log("\nRegistered Hooks in standard.garden:");
const hookCounts = {};
for (const h of report.hooksRegistry) {
  hookCounts[h.hook] = (hookCounts[h.hook] || 0) + 1;
}
for (const [hook, count] of Object.entries(hookCounts)) {
  console.log(`  - ${hook}: ${count} registration(s)`);
}

// Print module issues if any
const failedModules = report.modulesAudit.filter(m => m.issues.length > 0);
if (failedModules.length > 0) {
  console.log(`\nModules with findings (${failedModules.length}):`);
  for (const m of failedModules) {
    console.log(`\n[${m.moduleName}] Status: ${m.status}`);
    for (const issue of m.issues) {
      console.log(`  - [${issue.severity.toUpperCase()}] ${issue.rule}: ${issue.message}`);
      if (issue.file) console.log(`    at: ${path.relative(STND_GD_PATH, issue.file)}${issue.line ? `:${issue.line}` : ""}`);
    }
  }
} else {
  console.log("\nAll modules passed with zero issues!");
}

console.log("\n=== 5. Checking Semantic <main> Linting ===");
const dirtySnippet = '<main class="studio-main prose rhythm">';
const cleanSnippet = '<main class="prose left rhythm">';
const dirtyIssues = lintMarkup(dirtySnippet, "test.astro");
const cleanIssues = lintMarkup(cleanSnippet, "test.astro");

assert.ok(dirtyIssues.some(i => i.rule === "semantic_main_clean" && i.severity === "error"), "Must catch redundant *-main class on <main>");
assert.equal(cleanIssues.length, 0, "Clean <main class='prose left rhythm'> must pass without issues");
console.log("✓ Semantic <main> clean rule verified");

console.log("\n=== 6. Checking Semantic Tags Clean Linting ===");
const dirtyNav = '<nav class="sidebar-nav" aria-label="Chapters">';
const cleanNav = '<nav aria-label="Chapters">';
const dirtyNavIssues = lintMarkup(dirtyNav, "test.astro");
const cleanNavIssues = lintMarkup(cleanNav, "test.astro");

assert.ok(dirtyNavIssues.some(i => i.rule === "semantic_tag_clean" && i.severity === "warning"), "Must catch tag-duplicating class on semantic elements");
assert.equal(cleanNavIssues.length, 0, "Clean <nav aria-label='...'> must pass without issues");
console.log("✓ Semantic tags clean rule verified");

console.log("\n=== 7. Checking Single Source of Truth Linting ===");
const dirtyHybrid = '<div class="flex gap-2" style="align-items: center;">Content</div>';
const cleanUtil = '<div class="flex items-center gap-2">Content</div>';
const dirtyHybridIssues = lintMarkup(dirtyHybrid, "test.astro");
const cleanUtilIssues = lintMarkup(cleanUtil, "test.astro");

assert.ok(dirtyHybridIssues.some(i => i.rule === "single_source_of_truth" && i.severity === "warning"), "Must catch hybrid mixing of utilities and inline layout");
assert.equal(cleanUtilIssues.length, 0, "Clean 100% utility class element must pass without issues");
console.log("✓ Single Source of Truth rule verified");
