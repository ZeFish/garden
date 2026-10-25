import fs from "node:fs";
import path from "node:path";

const EXTENSIONS = [".astro", ".svelte", ".html"];
const SKIP_FOLDERS = new Set([
  "node_modules",
  "dist",
  ".astro",
  ".git",
  ".turbo",
  ".svelte-kit",
  "build",
  "generated",
  "coverage"
]);

/**
 * Recursively find all component and markup files in a directory
 */
export function findFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;

  const stat = fs.statSync(dir);
  if (stat.isFile()) {
    if (EXTENSIONS.some(ext => dir.endsWith(ext))) {
      results.push(dir);
    }
    return results;
  }

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (SKIP_FOLDERS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...findFiles(full));
    } else if (EXTENSIONS.some(ext => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

/**
 * Lint single file content for Standard framework markup rules
 */
export function lintContent(content, relativePath = "inline") {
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
  });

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
    try {
      const content = fs.readFileSync(file, "utf-8");
      const rel = path.relative(cwd, file);
      const issues = lintContent(content, rel);
      if (issues.length > 0) {
        fileIssuesMap[rel] = issues;
        allIssues.push(...issues);
      }
    } catch {
      // Ignore unreadable files
    }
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
        console.error(`\n❌ [stnd check] FATAL: Framework markup regression detected!`);
        console.error(`   Total issues: ${totalIssues} (baseline allowed: ${baselineTotal})\n`);
        for (const v of newViolations) {
          console.error(`  [${v.code}] ${v.file}:${v.line}`);
          console.error(`    ${v.message}`);
          console.error(`    Snippet: ${v.snippet}`);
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
      console.log(`${issue.file}:${issue.line}:1: [${issue.code}] ${issue.message} (${issue.doc})`);
    }
    process.exit(totalIssues === 0 ? 0 : 1);
  }

  // Human format
  console.log(`\n🌿 Standard Framework Check`);
  console.log(`Scanned: ${filesToScan.length} component(s)`);
  console.log(`Issues:  ${totalIssues}\n`);

  if (totalIssues === 0) {
    console.log(`✨ All components conform to Standard semantic purity and styling rules.\n`);
    process.exit(0);
  }

  for (const [f, issues] of Object.entries(fileIssuesMap)) {
    console.log(`📁 ${f} (${issues.length} issue${issues.length > 1 ? "s" : ""}):`);
    for (const issue of issues) {
      console.log(`  Line ${issue.line} [${issue.code}]:`);
      console.log(`    Message: ${issue.message}`);
      console.log(`    Snippet: ${issue.snippet}`);
      console.log(`    Docs:    ${issue.doc}`);
      console.log(`    Repair:  ${issue.repair.solution || issue.repair.problem}`);
    }
    console.log("");
  }

  process.exit(1);
}
