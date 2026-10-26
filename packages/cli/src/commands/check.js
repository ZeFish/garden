import fs from "node:fs";
import path from "node:path";

const COMPONENT_EXTENSIONS = [".astro", ".svelte", ".html"];
const STYLE_EXTENSIONS = [".css", ".scss", ".astro", ".svelte", ".html"];
const CODE_EXTENSIONS = [".astro", ".svelte", ".html", ".js", ".ts", ".mjs", ".css", ".scss"];
const SKIP_FOLDERS = new Set([
  "node_modules",
  "dist",
  ".astro",
  ".git",
  ".turbo",
  ".svelte-kit",
  "build",
  "generated",
  "coverage",
  "templates"
]);

/**
 * Recursively find code and component files
 */
export function findFiles(dir, extensions = CODE_EXTENSIONS) {
  const results = [];
  if (!fs.existsSync(dir)) return results;

  const stat = fs.statSync(dir);
  if (stat.isFile()) {
    if (extensions.some(ext => dir.endsWith(ext))) {
      results.push(dir);
    }
    return results;
  }

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (SKIP_FOLDERS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...findFiles(full, extensions));
    } else if (extensions.some(ext => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

/**
 * 1. Check markup and style rules (.astro, .svelte, .html)
 */
export function lintMarkupContent(content, relativePath = "inline") {
  const lines = content.split("\n");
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
          rule: "semantic_purity",
          severity: "error",
          file: relativePath,
          line: lineNum,
          tag,
          class: redundant,
          snippet: trimmed,
          message: `Found tag-duplicating class ".${redundant}" on <${tag}>.`,
          doc: "https://stnd.build/manual/diagnostic/semantic-tag-redundant",
          repair: {
            problem: `Class ".${redundant}" duplicates native semantic HTML tag <${tag}>.`,
            solution: `Remove class ".${redundant}". Target <${tag}> directly in scoped <style> or use intention classes.`,
            bad: `<${tag} class="${redundant}">`,
            good: `<${tag}>`
          }
        });
      }
    }

    // 2. Hybrid Element Styling (ERR_HYBRID_ELEMENT_STYLING)
    if (/class=["'][^"']*\b(flex|grid|grid-\d+|items-|justify-|gap-)[^"']*["'][^>]*style=["'][^"']*(?:display|gap|align-items|justify-content):/i.test(line)) {
      issues.push({
        code: "ERR_HYBRID_ELEMENT_STYLING",
        rule: "single_source_of_truth",
        severity: "error",
        file: relativePath,
        line: lineNum,
        snippet: trimmed,
        message: `Element mixes framework utility layout classes with inline layout styles.`,
        doc: "https://stnd.build/manual/diagnostic/hybrid-element-styling",
        repair: {
          problem: "Element layout is split across HTML utility classes and inline layout styles.",
          solution: "Choose Mode A (100% utility classes) or Mode B (100% scoped CSS with all utility classes removed).",
          options: [
            {
              mode: "Mode A (100% utility classes)",
              action: "Remove inline layout styles and use framework utilities exclusively in HTML."
            },
            {
              mode: "Mode B (100% scoped CSS)",
              action: "Remove layout utility classes from the element and declare full layout in component scoped <style>."
            }
          ]
        }
      });
    }

    // 3. External CDN Dependencies (ERR_EXTERNAL_CDN) - skip public demo assets
    if (!relativePath.includes("/public/")) {
      const cdnMatch = line.match(/<(?:script|link)\b[^>]*(?:src|href)=["'](https?:\/\/(?:cdn\.|unpkg\.|cdnjs\.|jsdelivr\.|fonts\.googleapis)[^"']+)["']/i);
      if (cdnMatch) {
        issues.push({
          code: "ERR_EXTERNAL_CDN",
          rule: "no_external_cdns",
          severity: "error",
          file: relativePath,
          line: lineNum,
          snippet: trimmed,
          message: `Found external third-party CDN reference (${cdnMatch[1]}).`,
          doc: "https://stnd.build/manual/diagnostic/external-cdn",
          repair: {
            problem: `External CDN dependencies compromise privacy, security, and offline resilience.`,
            solution: `Self-host the asset or use framework packages (@stnd/fonts, @stnd/icon, or npm imports).`,
            bad: trimmed,
            good: `// Self-host asset or install via pnpm`
          }
        });
      }
    }
  });

  return issues;
}

/**
 * 2. Check rhythm conformance (No arbitrary decimal multipliers on --space)
 */
export function lintRhythmConformance(content, relativePath = "inline") {
  const lines = content.split("\n");
  const issues = [];

  lines.forEach((line, index) => {
    const lineNum = index + 1;
    const trimmed = line.trim();

    // Skip comments
    if (trimmed.startsWith("/*") || trimmed.startsWith("*") || trimmed.startsWith("//")) {
      return;
    }

    // Detect arbitrary decimal multiplier on var(--space) or var(--space-N)
    // Matches: calc(var(--space) * 1.45), calc(0.85 * var(--space)), calc(var(--space-2) * 1.5), etc.
    const rhythmMatch = line.match(/calc\([^)]*(?:var\(--space(?:-[0-9]+)?\)\s*\*\s*([0-9]*\.[0-9]+)|([0-9]*\.[0-9]+)\s*\*\s*var\(--space(?:-[0-9]+)?\))[^)]*\)/i);
    if (rhythmMatch) {
      const multiplier = rhythmMatch[1] || rhythmMatch[2];
      issues.push({
        code: "ERR_ARBITRARY_RHYTHM_MULTIPLIER",
        rule: "rhythm_conformance",
        severity: "error",
        file: relativePath,
        line: lineNum,
        snippet: trimmed,
        message: `Found arbitrary decimal multiplier "${multiplier}" on "var(--space)". Use canonical rhythm tokens (--space-half, --trim, --space-d*) instead of floating-point multipliers.`,
        doc: "https://stnd.build/manual/diagnostic/arbitrary-rhythm-multiplier",
        repair: {
          problem: `Multiplying "var(--space)" by decimal "${multiplier}" creates an off-grid interval that breaks vertical rhythm and misaligns borders.`,
          solution: `Compose canonical rhythm steps: calc(var(--space) + var(--space-half)), calc(var(--space) + var(--trim)), or var(--space-d*).`,
          bad: rhythmMatch[0],
          good: `calc(var(--space) + var(--space-half))`
        }
      });
    }
  });

  return issues;
}

/**
 * 3. Check Astro business logic (Law #3)
 */
export function lintAstroLogic(content, relativePath = "inline.astro") {
  const issues = [];
  const frontmatterMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!frontmatterMatch) return issues;

  const frontmatter = frontmatterMatch[1];
  const lines = frontmatter.split("\n");

  lines.forEach((line, index) => {
    const lineNum = index + 2;
    const trimmed = line.trim();

    // Skip comment lines
    if (trimmed.startsWith("//") || trimmed.startsWith("/*") || trimmed.startsWith("*")) {
      return;
    }

    // Direct DB query calls
    if (/\b(d1|db|database|kysely|prisma|drizzle)\.(prepare|selectFrom|select|insertInto|insert|update|delete|raw|execute)\b/i.test(line)) {
      issues.push({
        code: "ERR_ASTRO_BUSINESS_LOGIC",
        rule: "law_3_astro_no_logic",
        severity: "error",
        file: relativePath,
        line: lineNum,
        snippet: trimmed,
        message: "Found direct database query in .astro frontmatter. Law #3: .astro files must hold no business logic.",
        doc: "https://stnd.build/manual/diagnostic/astro-business-logic",
        repair: {
          problem: "Presentation template directly querying database.",
          solution: "Move queries into domain models under @modules/core/models/ or feature models.",
          bad: trimmed,
          good: "const data = await getDomainModel();"
        }
      });
    }

    // Direct database client imports
    if (/from\s+["'](kysely|drizzle-orm|better-auth\/db|@better-auth\/kysely-adapter)["']/i.test(line)) {
      issues.push({
        code: "ERR_ASTRO_BUSINESS_LOGIC",
        rule: "law_3_astro_no_logic",
        severity: "error",
        file: relativePath,
        line: lineNum,
        snippet: trimmed,
        message: "Direct database client imported in .astro frontmatter.",
        doc: "https://stnd.build/manual/diagnostic/astro-business-logic",
        repair: {
          problem: "Database client imported directly into rendering component.",
          solution: "Encapsulate database access in domain models under @modules/core/models/.",
          bad: trimmed,
          good: "import { getModel } from '@modules/core/models/...';"
        }
      });
    }
  });

  return issues;
}

/**
 * 3. Check module boundaries (Law #4: Vertical slices)
 */
export function lintModuleBoundaries(content, relativePath, cwd) {
  const issues = [];
  const normalized = relativePath.replace(/\\/g, "/");
  const moduleMatch = normalized.match(/(?:^|\/)modules\/([^/]+)\//);
  if (!moduleMatch) return issues;

  const currentModuleName = moduleMatch[1];
  const isFoundation = currentModuleName === "core";

  // Strip comments before analyzing imports
  const codeWithoutComments = content
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

  const importRegex = /(?:import|from)\s+["']([^"']+)["']/g;
  let match;

  while ((match = importRegex.exec(codeWithoutComments)) !== null) {
    const importPath = match[1];

    // Alias import check: @modules/<target>
    if (/^@modules\/([^/]+)/.test(importPath)) {
      const target = importPath.match(/^@modules\/([^/]+)/)[1];
      if (isFoundation && target !== "core") {
        // The foundation is the shell: features depend on it, never the reverse.
        issues.push({
          code: "ERR_FOUNDATION_IMPORTS_FEATURE",
          rule: "law_4_vertical_slices",
          severity: "error",
          file: relativePath,
          snippet: match[0],
          message: `The foundation module "core" imports feature module "${target}" ("${importPath}"). Law #4: dependencies flow features -> core, never the reverse.`,
          doc: "https://stnd.build/manual/diagnostic/foundation-imports-feature",
          repair: {
            problem: `The shell (core) depends on the feature module "${target}", so "${target}" can no longer be removed or extracted.`,
            solution: `Open a hook zone in core and let "${target}" fill it: <Hook zone="core:<name>" props={{ ... }} /> in core, and hooks: { "core:<name>": ["./Component.astro"] } in the manifest of "${target}".`,
            bad: match[0],
            good: `<Hook zone="core:<name>" />`
          }
        });
        continue;
      }
      if (!isFoundation && target !== currentModuleName && target !== "core") {
        issues.push({
          code: "ERR_CROSS_MODULE_IMPORT",
          rule: "law_4_vertical_slices",
          severity: "error",
          file: relativePath,
          snippet: match[0],
          message: `Illegal sibling module import "${importPath}". Law #4: Feature modules must never import from sibling feature modules directly.`,
          doc: "https://stnd.build/manual/diagnostic/cross-module-import",
          repair: {
            problem: `Feature module "${currentModuleName}" directly imports sibling module "${target}".`,
            solution: `Route through foundation spine (@modules/core), an @stnd/* package, or a hook event.`,
            bad: match[0],
            good: `import { ... } from "@modules/core/..."`
          }
        });
      }
    }
  }

  return issues;
}

/**
 * 4. Check module manifest (hooks validity)
 */
export function lintModuleManifest(content, relativePath) {
  const issues = [];
  if (!relativePath.endsWith("index.module.js") && !relativePath.endsWith("index.module.ts")) {
    return issues;
  }

  const lines = content.split("\n");
  lines.forEach((line, index) => {
    const lineNum = index + 1;
    if (/(?:launcher:|graft:|:action)/.test(line) && /server:\s*true/.test(line)) {
      issues.push({
        code: "ERR_HOOK_SERVER_ON_ACTION",
        rule: "hooks_integrity",
        severity: "error",
        file: relativePath,
        line: lineNum,
        snippet: line.trim(),
        message: "Setting server: true on an action extension hook is a fatal build error. Action extensions have no SSR/client split.",
        doc: "https://stnd.build/manual/diagnostic/hook-server-on-action",
        repair: {
          problem: "Action extensions execute client-side and cannot be server-only.",
          solution: "Remove server: true from the action hook registration.",
          bad: line.trim(),
          good: line.replace(/server:\s*true,?\s*/g, "").trim()
        }
      });
    }
  });

  return issues;
}

/**
 * 5. Check foundation spine uniqueness per application
 * (Law #4: Exactly one foundation spine module per application)
 */
export function lintFoundationModules(manifestList) {
  const issues = [];
  const appsMap = new Map();

  for (const item of manifestList) {
    const norm = item.relativePath.replace(/\\/g, "/");
    const match = norm.match(/(?:^|(.*?)\/)modules\/([^/]+)\/index\.module\.(?:js|ts)$/);
    if (!match) continue;

    const appPrefix = match[1] || "root";
    const moduleName = match[2];

    if (!appsMap.has(appPrefix)) {
      appsMap.set(appPrefix, []);
    }
    appsMap.get(appPrefix).push({
      relativePath: item.relativePath,
      moduleName,
      content: item.content
    });
  }

  for (const [appName, modules] of appsMap.entries()) {
    const foundationModules = [];

    for (const mod of modules) {
      const hasFoundationRole = /role:\s*["']foundation["']/i.test(mod.content);
      const isNamedCore = mod.moduleName === "core";

      if (hasFoundationRole || isNamedCore) {
        foundationModules.push({
          moduleName: mod.moduleName,
          relativePath: mod.relativePath,
          explicitRole: hasFoundationRole
        });
      }
    }

    if (foundationModules.length > 1) {
      const names = foundationModules.map(m => `"${m.moduleName}"`).join(", ");
      for (const mod of foundationModules) {
        issues.push({
          code: "ERR_MULTIPLE_FOUNDATION_MODULES",
          rule: "law_4_vertical_slices",
          severity: "error",
          file: mod.relativePath,
          module: mod.moduleName,
          message: `Application "${appName}" declares multiple foundation modules: [${names}]. An application must have exactly one foundation spine.`,
          doc: "https://stnd.build/manual/diagnostic/multiple-foundation-modules",
          repair: {
            problem: `More than one module acts as foundation spine in "${appName}".`,
            solution: `Ensure exactly one module is the foundation spine (typically "modules/core" with role: "foundation"). Other modules must be feature slices.`,
            bad: `Multiple foundation modules: ${names}`,
            good: `Single foundation module: "core"`
          }
        });
      }
    }
  }

  return issues;
}

/**
 * Single file dispatcher
 */
export function lintFile(filePath, cwd) {
  const relativePath = path.relative(cwd, filePath);
  const issues = [];

  try {
    const content = fs.readFileSync(filePath, "utf-8");
    const ext = path.extname(filePath);

    // 1. Markup & Semantics
    if (COMPONENT_EXTENSIONS.includes(ext)) {
      issues.push(...lintMarkupContent(content, relativePath));
    }

    // 2. Rhythm & Style Conformance
    if (STYLE_EXTENSIONS.includes(ext)) {
      issues.push(...lintRhythmConformance(content, relativePath));
    }

    // 3. Astro Logic (Law #3)
    if (ext === ".astro") {
      issues.push(...lintAstroLogic(content, relativePath));
    }

    // 4. Module Boundaries (Law #4)
    issues.push(...lintModuleBoundaries(content, relativePath, cwd));

    // 5. Manifest Hooks
    issues.push(...lintModuleManifest(content, relativePath));
  } catch {
    // Skip unreadable files
  }

  return issues;
}

/**
 * Compatibility wrapper for single-content checks in tests
 */
export function lintContent(content, relativePath = "inline") {
  const issues = [];
  issues.push(...lintMarkupContent(content, relativePath));
  issues.push(...lintRhythmConformance(content, relativePath));
  if (relativePath.endsWith(".astro")) {
    issues.push(...lintAstroLogic(content, relativePath));
  }
  return issues;
}

/**
 * Main command entry point: stnd check [path] [options]
 */
export async function runCheck(args = []) {
  const cwd = process.cwd();

  // Parse arguments
  let targetPath = null;
  let ratchetMode = false;
  let updateBaseline = false;
  let baselinePath = null;
  let format = "human"; // human | agent | json | compact

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--ratchet") {
      ratchetMode = true;
    } else if (arg === "--update-baseline") {
      updateBaseline = true;
    } else if (arg.startsWith("--baseline=")) {
      baselinePath = path.resolve(cwd, arg.split("=")[1]);
    } else if (arg === "--baseline" && args[i + 1]) {
      baselinePath = path.resolve(cwd, args[++i]);
    } else if (arg.startsWith("--format=")) {
      format = arg.split("=")[1];
    } else if (arg === "--format" && args[i + 1]) {
      format = args[++i];
    } else if (arg === "--agent") {
      format = "agent";
    } else if (arg === "--json") {
      format = "json";
    } else if (arg === "--compact") {
      format = "compact";
    } else if (!arg.startsWith("-") && !targetPath) {
      targetPath = path.resolve(cwd, arg);
    }
  }

  // Determine root directory and baseline location
  const isMonorepo = fs.existsSync(path.join(cwd, "pnpm-workspace.yaml")) || fs.existsSync(path.join(cwd, "turbo.json"));
  const defaultBaseline = isMonorepo
    ? path.join(cwd, "scripts", "lint-markup.baseline.json")
    : path.join(cwd, ".stnd-baseline.json");

  const effectiveBaseline = baselinePath || defaultBaseline;

  // Collect target files
  const filesToScan = [];
  if (targetPath) {
    filesToScan.push(...findFiles(targetPath));
  } else if (isMonorepo) {
    for (const sub of ["apps", "packages"]) {
      const p = path.join(cwd, sub);
      if (fs.existsSync(p)) filesToScan.push(...findFiles(p));
    }
  } else {
    for (const sub of ["src", "modules"]) {
      const p = path.join(cwd, sub);
      if (fs.existsSync(p)) filesToScan.push(...findFiles(p));
    }
    if (filesToScan.length === 0) {
      filesToScan.push(...findFiles(cwd));
    }
  }

  // Perform linting
  const fileIssuesMap = {};
  const allIssues = [];

  for (const file of filesToScan) {
    const issues = lintFile(file, cwd);
    if (issues.length > 0) {
      const rel = path.relative(cwd, file);
      fileIssuesMap[rel] = issues;
      allIssues.push(...issues);
    }
  }

  // Cross-file check: Foundation spine uniqueness per application
  const manifestList = [];
  for (const file of filesToScan) {
    if (file.endsWith("index.module.js") || file.endsWith("index.module.ts")) {
      try {
        const content = fs.readFileSync(file, "utf-8");
        manifestList.push({
          relativePath: path.relative(cwd, file),
          content
        });
      } catch {}
    }
  }
  const foundationIssues = lintFoundationModules(manifestList);
  for (const issue of foundationIssues) {
    if (!fileIssuesMap[issue.file]) {
      fileIssuesMap[issue.file] = [];
    }
    fileIssuesMap[issue.file].push(issue);
    allIssues.push(issue);
  }

  const totalIssues = allIssues.length;

  // 1. Update Baseline Mode
  if (updateBaseline) {
    const baseline = {
      total: totalIssues,
      updatedAt: new Date().toISOString(),
      files: {}
    };
    for (const [f, issues] of Object.entries(fileIssuesMap)) {
      baseline.files[f] = issues.length;
    }
    fs.mkdirSync(path.dirname(effectiveBaseline), { recursive: true });
    fs.writeFileSync(effectiveBaseline, JSON.stringify(baseline, null, 2) + "\n");

    if (format === "agent" || format === "json") {
      console.log(JSON.stringify({
        status: "baseline_updated",
        baselineFile: path.relative(cwd, effectiveBaseline),
        totalIssues
      }, null, 2));
    } else {
      console.log(`[stnd check] Baseline updated: ${totalIssues} issue(s) locked into ${path.relative(cwd, effectiveBaseline)}.`);
    }
    process.exit(0);
  }

  // 2. Ratchet Mode
  if (ratchetMode) {
    if (!fs.existsSync(effectiveBaseline)) {
      const msg = `Ratchet baseline file not found at ${path.relative(cwd, effectiveBaseline)}. Run 'stnd check --update-baseline' first.`;
      if (format === "agent" || format === "json") {
        console.error(JSON.stringify({ status: "error", message: msg }, null, 2));
      } else {
        console.error(`❌ [stnd check] ${msg}`);
      }
      process.exit(1);
    }

    const baseline = JSON.parse(fs.readFileSync(effectiveBaseline, "utf-8"));
    const baselineTotal = baseline.total || 0;
    const newViolations = [];

    for (const [f, issues] of Object.entries(fileIssuesMap)) {
      const allowed = (baseline.files && baseline.files[f]) || 0;
      if (issues.length > allowed) {
        const excess = issues.slice(allowed);
        newViolations.push(...excess);
      }
    }

    const hasRegression = totalIssues > baselineTotal || newViolations.length > 0;

    if (hasRegression) {
      if (format === "agent" || format === "json") {
        console.error(JSON.stringify({
          status: "regression",
          totalIssues,
          baselineTotal,
          newViolationsCount: newViolations.length,
          violations: newViolations
        }, null, 2));
      } else {
        console.error(`\n❌ [stnd check] FATAL: Framework rules regression detected!`);
        console.error(`   Total issues: ${totalIssues} (baseline allowed: ${baselineTotal})\n`);
        for (const v of newViolations) {
          console.error(`  [${v.code}] ${v.file}${v.line ? ":" + v.line : ""}`);
          console.error(`    ${v.message}`);
          if (v.snippet) console.error(`    Snippet: ${v.snippet}`);
          console.error(`    Docs:    ${v.doc}`);
          console.error(`    Repair:  ${v.repair.solution || v.repair.problem}\n`);
        }
      }
      process.exit(1);
    }

    if (format === "agent" || format === "json") {
      console.log(JSON.stringify({
        status: "passed",
        totalIssues,
        baselineTotal,
        improved: totalIssues < baselineTotal
      }, null, 2));
    } else {
      if (totalIssues < baselineTotal) {
        console.log(`[stnd check] Ratchet improved! Down from ${baselineTotal} to ${totalIssues} issue(s). Run 'stnd check --update-baseline' to lock in.`);
      } else {
        console.log(`[stnd check] Ratchet holds: ${totalIssues} baseline issue(s), none added.`);
      }
    }
    process.exit(0);
  }

  // 3. Default Audit Reporting
  if (format === "agent" || format === "json") {
    console.log(JSON.stringify({
      status: totalIssues === 0 ? "passed" : "failed",
      scannedFiles: filesToScan.length,
      totalIssues,
      issues: allIssues
    }, null, 2));
    process.exit(totalIssues === 0 ? 0 : 1);
  }

  if (format === "compact") {
    for (const issue of allIssues) {
      console.log(`${issue.file}:${issue.line || 1}:1: [${issue.code}] ${issue.message} (${issue.doc})`);
    }
    process.exit(totalIssues === 0 ? 0 : 1);
  }

  // Human format
  console.log(`\n🌿 Standard Framework Check`);
  console.log(`Scanned: ${filesToScan.length} file(s)`);
  console.log(`Issues:  ${totalIssues}\n`);

  if (totalIssues === 0) {
    console.log(`✨ All components conform to Standard framework architecture and styling laws.\n`);
    process.exit(0);
  }

  for (const [f, issues] of Object.entries(fileIssuesMap)) {
    console.log(`📁 ${f} (${issues.length} issue${issues.length > 1 ? "s" : ""}):`);
    for (const issue of issues) {
      console.log(`  Line ${issue.line || 1} [${issue.code}]:`);
      console.log(`    Message: ${issue.message}`);
      if (issue.snippet) console.log(`    Snippet: ${issue.snippet}`);
      console.log(`    Docs:    ${issue.doc}`);
      console.log(`    Repair:  ${issue.repair.solution || issue.repair.problem}`);
    }
    console.log("");
  }

  process.exit(1);
}
