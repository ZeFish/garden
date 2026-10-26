import fs from "node:fs";
import path from "node:path";
import { lintMarkup } from "./style-auditor.js";
import { auditAstroFile } from "./astro-auditor.js";

/**
 * Standard Framework - Vertical Slice Module Auditor
 * Enforces Law #4 (One-way dependency flow), Manifest standards, Hooks rules, and SPA lifecycle.
 */

export function auditModule(moduleDir) {
  const issues = [];
  const moduleName = path.basename(moduleDir);

  if (!fs.existsSync(moduleDir)) {
    return {
      moduleName,
      status: "error",
      issues: [{ rule: "module_exists", severity: "error", message: `Directory not found: ${moduleDir}` }]
    };
  }

  // 1. Check for Manifest
  const manifestJs = path.join(moduleDir, "index.module.js");
  const manifestTs = path.join(moduleDir, "index.module.ts");
  const manifestPath = fs.existsSync(manifestJs) ? manifestJs : (fs.existsSync(manifestTs) ? manifestTs : null);

  if (!manifestPath) {
    issues.push({
      file: moduleDir,
      rule: "manifest_required",
      severity: "error",
      message: `Module "${moduleName}" is missing an \`index.module.js\` or \`index.module.ts\` manifest.`
    });
  } else {
    const manifestContent = fs.readFileSync(manifestPath, "utf-8");

    // Check module ID
    if (!/id:\s*["'][^"']+["']/.test(manifestContent)) {
      issues.push({
        file: manifestPath,
        rule: "manifest_id",
        severity: "warning",
        message: `Manifest in "${moduleName}" should declare an explicit \`id: "${moduleName}"\`.`
      });
    }

    // Check Hooks in manifest
    auditManifestHooks(manifestContent, manifestPath, issues);
  }

  // 2. Scan all files in the module for boundary violations (Law #4), .astro logic (Law #3), and SPA lifecycle
  scanModuleFiles(moduleDir, moduleDir, moduleName, issues);

  return {
    moduleName,
    status: issues.some(i => i.severity === "error") ? "failed" : (issues.length > 0 ? "warning" : "passed"),
    issues
  };
}

function auditManifestHooks(manifestContent, manifestPath, issues) {
  const hooksMatch = manifestContent.match(/hooks:\s*\{([\s\S]*?)\n\s*\},?/);
  if (!hooksMatch) return;

  const hooksBlock = hooksMatch[1];
  const hookLines = hooksBlock.split("\n");

  for (const line of hookLines) {
    if (/(launcher:|graft:|:action)\s*[:=]/.test(line) && /server:\s*true/.test(line)) {
      issues.push({
        file: manifestPath,
        rule: "hook_server_flag_on_action",
        severity: "error",
        message: "Setting `server: true` on an action extension (`launcher:` or `:action`) is a build-time fatal error. Action extensions have no SSR/client split."
      });
    }

    if (line.includes("/server/") && !line.includes("server: true")) {
      issues.push({
        file: manifestPath,
        rule: "server_hook_safety",
        severity: "warning",
        message: "Hook handler points to a `/server/` path but does not declare `server: true`. Explicitly declare `server: true` to prevent shipping server logic to client bundles."
      });
    }
  }
}

function scanModuleFiles(currentDir, rootModuleDir, rootModuleName, issues) {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name);

    if (entry.isDirectory()) {
      if (entry.name !== "node_modules" && entry.name !== ".astro" && entry.name !== "dist") {
        scanModuleFiles(fullPath, rootModuleDir, rootModuleName, issues);
      }
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name);
      const isCodeFile = [".js", ".ts", ".mjs", ".astro", ".svelte"].includes(ext);

      if (isCodeFile) {
        const content = fs.readFileSync(fullPath, "utf-8");

        // Law #4: Check for Sibling Feature Module imports
        checkBoundaryImports(content, fullPath, rootModuleDir, rootModuleName, issues);

        // Law #3: Check .astro files
        if (ext === ".astro") {
          const astroIssues = auditAstroFile(content, fullPath);
          issues.push(...astroIssues);
        }

        // Check Styling, Markup & Emojis
        if ([".astro", ".svelte", ".html"].includes(ext)) {
          const styleIssues = lintMarkup(content, fullPath);
          issues.push(...styleIssues);
        }

        // Check Client-side SPA Lifecycle in scripts
        if ([".js", ".ts"].includes(ext) && !fullPath.includes("/server/") && !fullPath.includes("/routes/") && !fullPath.includes("__tests__")) {
          checkSpaLifecycle(content, fullPath, issues);
        }
      }
    }
  }
}

function checkSpaLifecycle(content, filePath, issues) {
  // If script queries DOM directly in top-level code or IIFE
  const hasDomQueries = /document\.(querySelector|getElementById|querySelectorAll)\b/.test(content);
  const hasEventBindings = /\.addEventListener\s*\(\s*["'](submit|click|input|change)["']/.test(content);
  const hasAstroPageLoad = /["']astro:page-load["']|["']astro:after-swap["']/.test(content);
  const exportsInitFunction = /export\s+function\s+(init\w*|setup\w*)/.test(content);

  if (hasDomQueries && hasEventBindings && !hasAstroPageLoad && !exportsInitFunction) {
    issues.push({
      file: filePath,
      rule: "client_script_spa_lifecycle",
      severity: "warning",
      message: "Client script binds DOM event listeners directly but lacks an `astro:page-load` listener or an exported `init` function. The script will fail to attach listeners on client-side View Transitions."
    });
  }
}

function checkBoundaryImports(content, filePath, rootModuleDir, currentModuleName, issues) {
  const isFoundation = currentModuleName === "core";

  const codeWithoutComments = content
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

  const importRegex = /(?:import|from)\s+["']([^"']+)["']/g;
  let match;

  while ((match = importRegex.exec(codeWithoutComments)) !== null) {
    const importPath = match[1];

    // The foundation (core) is the shell: features depend on it, never the reverse.
    if (isFoundation) {
      const target = importPath.match(/^@modules\/([^/]+)/)?.[1];
      if (target && target !== "core") {
        issues.push({
          file: filePath,
          rule: "law_4_foundation_imports_feature",
          code: "ERR_FOUNDATION_IMPORTS_FEATURE",
          severity: "error",
          message: `The foundation module "core" imports feature module "${target}" ("${importPath}"). Law #4: dependencies flow features -> core, never the reverse. Open a hook zone in core (<Hook zone="core:<name>" props={{ ... }} />) and let "${target}" fill it from its manifest (hooks: { "core:<name>": ["./Component.astro"] }).`,
          doc: "https://stnd.build/manual/diagnostic/foundation-imports-feature"
        });
      }
      continue;
    }

    if (importPath.startsWith(".")) {
      const resolvedTarget = path.resolve(path.dirname(filePath), importPath);
      const relativeToModule = path.relative(rootModuleDir, resolvedTarget);
      if (relativeToModule.startsWith("..") && !relativeToModule.startsWith("../node_modules")) {
        const modulesDir = path.dirname(rootModuleDir);
        const relativeToModules = path.relative(modulesDir, resolvedTarget);
        if (relativeToModules.startsWith("core/") || relativeToModules === "core") {
          continue;
        }

        issues.push({
          file: filePath,
          rule: "law_4_one_way_dependency_flow",
          severity: "error",
          message: `Illegal escape import "${importPath}". Law #4: Feature modules must never import from sibling feature modules directly. Route through foundation spine (modules/core/) or @stnd/* packages.`
        });
      }
    }

    if (/^@modules\/([^/]+)/.test(importPath)) {
      const target = importPath.match(/^@modules\/([^/]+)/)[1];
      if (target !== currentModuleName && target !== "core") {
        issues.push({
          file: filePath,
          rule: "law_4_one_way_dependency_flow",
          severity: "error",
          message: `Illegal sibling module import "${importPath}". Law #4: Feature modules must never import from sibling feature modules directly. Route through foundation spine (modules/core/) or @stnd/* packages.`
        });
      }
    }
  }
}
