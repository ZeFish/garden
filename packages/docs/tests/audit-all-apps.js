import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { auditApplication } from "../src/auditors/app-auditor.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APPS_DIR = path.resolve(__dirname, "../../../apps");

const apps = [
  "stnd.build",
  "reveal.photos",
  "utopie.studio",
  "translate",
  "avelo-stat",
  "reveal"
];

console.log("=================================================================");
console.log("  STANDARD FRAMEWORK MULTI-APP ARCHITECTURAL AUDIT (@stnd/docs)  ");
console.log("=================================================================\n");

const overallResults = [];

for (const appName of apps) {
  const appPath = path.join(APPS_DIR, appName);
  if (!fs.existsSync(appPath)) continue;

  try {
    const report = auditApplication(appPath);
    overallResults.push({ appName, report });

    console.log(`\n-------------------------------------------------------------`);
    console.log(`📦 APP: apps/${appName}`);
    console.log(`-------------------------------------------------------------`);
    console.log(`Status: ${report.complianceStatus}`);
    console.log(`Modules scanned: ${report.modulesAudit.length}`);
    console.log(`Hooks discovered: ${report.hooksRegistry.length}`);
    console.log(`Issues: ${report.totalIssues} (${report.errorsCount} errors, ${report.warningsCount} warnings)`);
    console.log(`Laws compliance:`, JSON.stringify(report.lawsSummary));

    if (report.hooksRegistry.length > 0) {
      console.log(`Registered Hooks:`);
      for (const h of report.hooksRegistry) {
        console.log(`  - [${h.hook}] from module "${h.module}"${h.isServerOnly ? " (server-only)" : ""}`);
      }
    }

    const failedMods = report.modulesAudit.filter(m => m.issues.length > 0);
    if (failedMods.length > 0) {
      console.log(`Findings by module:`);
      for (const m of failedMods) {
        console.log(`  ▶ [${m.moduleName}] (${m.issues.length} issue(s))`);
        for (const issue of m.issues) {
          const loc = issue.file ? path.relative(appPath, issue.file) : "";
          console.log(`    - [${issue.severity.toUpperCase()}] ${issue.rule}: ${issue.message}`);
          if (loc) console.log(`      at ${loc}${issue.line ? `:${issue.line}` : ""}`);
        }
      }
    }

    if (report.srcAudit && report.srcAudit.issues.length > 0) {
      console.log(`src/ findings:`);
      for (const issue of report.srcAudit.issues) {
        console.log(`  - [${issue.severity.toUpperCase()}] ${issue.rule}: ${issue.message}`);
      }
    }
  } catch (err) {
    console.error(`Error auditing ${appName}:`, err);
  }
}

console.log(`\n=============================================================`);
console.log(`SUMMARY MATRIX`);
console.log(`=============================================================`);
console.table(overallResults.map(({ appName, report }) => ({
  App: appName,
  Status: report.complianceStatus,
  Errors: report.errorsCount,
  Warnings: report.warningsCount,
  Modules: report.modulesAudit.length,
  Hooks: report.hooksRegistry.length,
  "Law #3": report.lawsSummary.law3_astro_no_logic,
  "Law #4": report.lawsSummary.law4_vertical_slices,
  "Law #5": report.lawsSummary.law5_src_minimal
})));
