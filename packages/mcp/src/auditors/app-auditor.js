import fs from "node:fs";
import path from "node:path";
import { auditModule } from "./module-auditor.js";
import { lintMarkup } from "./style-auditor.js";
import { auditAstroFile } from "./astro-auditor.js";

/**
 * Standard Framework - Complete Application Auditor
 * Validates whole app against Utopie Laws, modules, and hooks architecture.
 */

export function auditApplication(appDir) {
  const result = {
    appPath: appDir,
    timestamp: new Date().toISOString(),
    lawsSummary: {
      law1_no_shims: "Compliant",
      law3_astro_no_logic: "Pending",
      law4_vertical_slices: "Pending",
      law5_src_minimal: "Pending"
    },
    modulesAudit: [],
    srcAudit: null,
    hooksRegistry: [],
    totalIssues: 0,
    errorsCount: 0,
    warningsCount: 0,
    complianceStatus: "PASSED"
  };

  if (!fs.existsSync(appDir)) {
    throw new Error(`Application directory not found: ${appDir}`);
  }

  // 1. Audit Law #5: Minimal src/
  const srcDir = path.join(appDir, "src");
  result.srcAudit = auditSrcDirectory(srcDir);

  // 2. Audit Modules
  const modulesDir = path.join(appDir, "modules");
  if (fs.existsSync(modulesDir)) {
    const moduleFolders = fs.readdirSync(modulesDir, { withFileTypes: true })
      .filter(d => d.isDirectory() && !d.name.startsWith("."));

    for (const folder of moduleFolders) {
      const modulePath = path.join(modulesDir, folder.name);
      const modAudit = auditModule(modulePath);
      result.modulesAudit.push(modAudit);

      // Collect registered hooks
      extractHooksFromModule(modulePath, folder.name, result.hooksRegistry);
    }
  }

  // 3. Aggregate totals
  let errors = 0;
  let warnings = 0;

  if (result.srcAudit && result.srcAudit.issues) {
    for (const issue of result.srcAudit.issues) {
      if (issue.severity === "error") errors++;
      else warnings++;
    }
  }

  for (const mod of result.modulesAudit) {
    for (const issue of mod.issues) {
      if (issue.severity === "error") errors++;
      else warnings++;
    }
  }

  result.totalIssues = errors + warnings;
  result.errorsCount = errors;
  result.warningsCount = warnings;
  result.complianceStatus = errors > 0 ? "FAILED" : (warnings > 0 ? "PASSED_WITH_WARNINGS" : "PASSED");

  result.lawsSummary.law3_astro_no_logic = errors > 0 && result.modulesAudit.some(m => m.issues.some(i => i.rule === "law_3_astro_no_logic" && i.severity === "error")) ? "Violated" : "Compliant";
  result.lawsSummary.law4_vertical_slices = errors > 0 && result.modulesAudit.some(m => m.issues.some(i => i.rule === "law_4_one_way_dependency_flow")) ? "Violated" : "Compliant";
  result.lawsSummary.law5_src_minimal = result.srcAudit?.status === "failed" ? "Violated" : "Compliant";

  return result;
}

function auditSrcDirectory(srcDir) {
  const issues = [];
  if (!fs.existsSync(srcDir)) {
    return { status: "passed", filesCount: 0, issues: [] };
  }

  const allFiles = [];
  function collectFiles(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        collectFiles(full);
      } else if (entry.isFile() && !entry.name.startsWith(".")) {
        allFiles.push(full);
      }
    }
  }
  collectFiles(srcDir);

  // If src/ has large amounts of domain logic, flag it
  const componentsInSrc = allFiles.filter(f => f.includes("/components/"));
  if (componentsInSrc.length > 5) {
    issues.push({
      rule: "law_5_src_minimal",
      severity: "warning",
      message: `Found ${componentsInSrc.length} components directly in \`src/components/\`. Law #5: Application code belongs in feature folders under \`modules/\`. \`src/\` should be minimal.`
    });
  }

  return {
    status: issues.length > 0 ? "warning" : "passed",
    filesCount: allFiles.length,
    issues
  };
}

function extractHooksFromModule(modulePath, moduleName, registry) {
  const manifestJs = path.join(modulePath, "index.module.js");
  const manifestTs = path.join(modulePath, "index.module.ts");
  const manifestPath = fs.existsSync(manifestJs) ? manifestJs : (fs.existsSync(manifestTs) ? manifestTs : null);

  if (!manifestPath) return;

  const content = fs.readFileSync(manifestPath, "utf-8");
  const hooksMatch = content.match(/hooks:\s*\{([\s\S]*?)\n\s*\},/);
  if (!hooksMatch) return;

  const hooksBlock = hooksMatch[1];
  const lines = hooksBlock.split("\n");

  let currentHook = null;
  let currentTargetBuffer = "";

  for (const line of lines) {
    // Top-level hook property inside hooks: { ... } (indented by 2 to 4 spaces, followed by key :)
    const keyMatch = line.match(/^\s{2,4}["']([a-zA-Z0-9_:-]+)["']\s*:\s*(.*)/);
    if (keyMatch) {
      if (currentHook) {
        registry.push({
          hook: currentHook,
          module: moduleName,
          isServerOnly: currentTargetBuffer.includes("server: true"),
          isAction: currentHook.startsWith("launcher:") || currentHook.startsWith("selection:") || currentHook.endsWith(":action")
        });
      }
      currentHook = keyMatch[1];
      currentTargetBuffer = keyMatch[2];
    } else if (currentHook) {
      currentTargetBuffer += "\n" + line;
    }
  }

  if (currentHook) {
    registry.push({
      hook: currentHook,
      module: moduleName,
      isServerOnly: currentTargetBuffer.includes("server: true"),
      isAction: currentHook.startsWith("launcher:") || currentHook.startsWith("selection:") || currentHook.endsWith(":action")
    });
  }
}
