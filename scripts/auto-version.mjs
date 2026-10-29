#!/usr/bin/env node

import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

const isDryRun = process.argv.includes("--dry-run");
const bumpAll = process.argv.includes("--all");

function run(cmd, options = {}) {
  return execSync(cmd, { cwd: ROOT_DIR, encoding: "utf-8", ...options });
}

function runSilent(cmd, options = {}) {
  try {
    return run(cmd, { stdio: ["pipe", "pipe", "ignore"], ...options }).trim();
  } catch {
    return "";
  }
}

async function isVersionPublished(pkgName, version) {
  try {
    const res = await fetch(
      `https://registry.npmjs.org/${encodeURIComponent(pkgName)}/${encodeURIComponent(version)}`,
      {
        method: "HEAD",
        headers: { "User-Agent": "utopie-auto-version" },
      }
    );
    if (res.status === 200) return true;
    if (res.status === 404) return false;
  } catch {
    // network error fallback
  }

  const out = runSilent(`npm view "${pkgName}@${version}" version --json`);
  return out.replace(/"/g, "").trim() === version;
}

function hasExistingChangeset(pkgName) {
  const changesetDir = path.join(ROOT_DIR, ".changeset");
  if (!fs.existsSync(changesetDir)) return false;
  const files = fs
    .readdirSync(changesetDir)
    .filter((f) => f.endsWith(".md") && f !== "README.md");

  for (const file of files) {
    const content = fs.readFileSync(path.join(changesetDir, file), "utf-8");
    if (
      content.includes(`"${pkgName}"`) ||
      content.includes(`'${pkgName}'`) ||
      content.includes(`${pkgName}:`)
    ) {
      return true;
    }
  }
  return false;
}

function syncCliTemplates(newCoreVersion) {
  const templatesDir = path.join(ROOT_DIR, "packages", "cli", "templates");
  if (!fs.existsSync(templatesDir)) return;

  const entries = fs.readdirSync(templatesDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const pkgJsonPath = path.join(templatesDir, entry.name, "package.json");
    if (!fs.existsSync(pkgJsonPath)) continue;

    try {
      const content = fs.readFileSync(pkgJsonPath, "utf-8");
      const pkgJson = JSON.parse(content);
      let updated = false;

      if (pkgJson.dependencies?.["@stnd/core"]) {
        pkgJson.dependencies["@stnd/core"] = `^${newCoreVersion}`;
        updated = true;
      }
      if (pkgJson.devDependencies?.["@stnd/core"]) {
        pkgJson.devDependencies["@stnd/core"] = `^${newCoreVersion}`;
        updated = true;
      }

      if (updated) {
        fs.writeFileSync(pkgJsonPath, JSON.stringify(pkgJson, null, 2) + "\n");
        console.log(`[sync] Updated @stnd/core to ^${newCoreVersion} in templates/${entry.name}/package.json`);
      }
    } catch (err) {
      console.warn(`[sync] Could not update template ${entry.name}:`, err.message);
    }
  }
}

async function main() {
  console.log("=== Standard Auto-Version ===");
  if (isDryRun) console.log("Mode: DRY-RUN (no files will be written)");

  // 1. Discover packages
  const allPackages = JSON.parse(runSilent("pnpm m ls --json") || "[]");
  const publishablePackages = allPackages.filter(
    (pkg) =>
      !pkg.private &&
      pkg.path &&
      pkg.path.includes(path.sep + "packages" + path.sep)
  );

  console.log(`Found ${publishablePackages.length} publishable packages in packages/`);

  // 2. Determine git diff range
  let baseSha = process.env.BEFORE_SHA;
  if (!baseSha || /^0+$/.test(baseSha)) {
    baseSha = runSilent("git rev-parse --verify HEAD~1");
  }

  console.log(`Base git revision: ${baseSha || "none (checking uncommitted changes only)"}`);

  let changedFiles = [];
  if (baseSha) {
    const diffOutput = runSilent(`git diff --name-only ${baseSha} HEAD`);
    if (diffOutput) {
      changedFiles = diffOutput.split("\n").map((f) => f.trim()).filter(Boolean);
    }
  }

  const statusOutput = runSilent("git status --porcelain");
  if (statusOutput) {
    const localFiles = statusOutput
      .split("\n")
      .map((line) => line.slice(3).trim())
      .filter(Boolean);
    changedFiles = Array.from(new Set([...changedFiles, ...localFiles]));
  }

  console.log(`Detected ${changedFiles.length} changed file(s) in range.`);

  // 3. Determine bump type
  let bumpType = "patch";
  if (baseSha) {
    const commitLog = runSilent(`git log ${baseSha}..HEAD --oneline`);
    if (/feat:|feat\(|BREAKING CHANGE|!:/i.test(commitLog)) {
      bumpType = "minor";
    }
  }
  console.log(`Target bump type: ${bumpType}`);

  // 4. Identify packages with changes
  const packagesToBump = [];

  for (const pkg of publishablePackages) {
    const relPath = path.relative(ROOT_DIR, pkg.path);
    const hasChanges =
      bumpAll ||
      changedFiles.some(
        (f) => f.startsWith(relPath + "/") && !f.endsWith("CHANGELOG.md")
      );

    if (!hasChanges) continue;

    const published = await isVersionPublished(pkg.name, pkg.version);
    console.log(`[check] ${pkg.name}@${pkg.version} - modified: ${hasChanges}, on registry: ${published}`);

    if (published || bumpAll) {
      if (hasExistingChangeset(pkg.name)) {
        console.log(`[skip] ${pkg.name} already has a pending changeset.`);
      } else {
        packagesToBump.push(pkg);
      }
    } else {
      console.log(`[pending] ${pkg.name}@${pkg.version} is not yet on npm; no extra bump needed.`);
    }
  }

  // If @stnd/core is bumped, also bump @stnd/cli so updated templates are released
  if (packagesToBump.some((p) => p.name === "@stnd/core")) {
    const cliPkg = publishablePackages.find((p) => p.name === "@stnd/cli");
    if (cliPkg && !packagesToBump.some((p) => p.name === "@stnd/cli")) {
      console.log("[link] @stnd/core modified -> adding @stnd/cli to release queue");
      packagesToBump.push(cliPkg);
    }
  }

  if (packagesToBump.length === 0) {
    const pendingChangesets = fs.existsSync(path.join(ROOT_DIR, ".changeset"))
      ? fs
          .readdirSync(path.join(ROOT_DIR, ".changeset"))
          .filter((f) => f.endsWith(".md") && f !== "README.md")
      : [];

    if (pendingChangesets.length === 0) {
      console.log("No packages require version bumping.");
      return;
    }
    console.log(`Found ${pendingChangesets.length} manual changeset(s) to process.`);
  } else {
    console.log(`Packages to bump (${packagesToBump.length}):`, packagesToBump.map((p) => p.name).join(", "));
  }

  if (isDryRun) {
    console.log("[dry-run] Completed successfully. Exiting without changes.");
    return;
  }

  // 5. Generate changesets
  const changesetDir = path.join(ROOT_DIR, ".changeset");
  if (!fs.existsSync(changesetDir)) {
    fs.mkdirSync(changesetDir, { recursive: true });
  }

  for (const pkg of packagesToBump) {
    const safeName = pkg.name.replace(/[^a-zA-Z0-9_-]/g, "_");
    const changesetFile = path.join(changesetDir, `auto-${safeName}.md`);
    const content = `---
"${pkg.name}": ${bumpType}
---

Auto-bumped ${pkg.name} due to modified code.
`;
    fs.writeFileSync(changesetFile, content, "utf-8");
    console.log(`[changeset] Created ${path.relative(ROOT_DIR, changesetFile)}`);
  }

  // 6. Apply version bumps via changesets
  console.log("Running changeset version...");
  run("pnpm changeset version", { stdio: "inherit" });

  // 7. Sync CLI templates with newly bumped @stnd/core version
  try {
    const corePkgJson = JSON.parse(
      fs.readFileSync(path.join(ROOT_DIR, "packages", "core", "package.json"), "utf-8")
    );
    syncCliTemplates(corePkgJson.version);
  } catch (err) {
    console.warn("Could not read @stnd/core version to sync templates:", err.message);
  }

  // 7b. The generated theme outputs (the VS Code manifests) are stamped with the themes package's
  // version, and they are versioned and mirrored publicly: regenerate them now, so they land in
  // this commit instead of leaving every checkout with a dirty tree after the next build.
  console.log("Regenerating the theme outputs for the new versions...");
  run("pnpm --filter @stnd/themes run build:themes", { stdio: "inherit" });

  // 8. Update lockfile
  console.log("Updating lockfile with pnpm install --no-frozen-lockfile...");
  run("pnpm install --no-frozen-lockfile", { stdio: "inherit" });

  // 9. Commit and push if running in CI
  const postStatus = runSilent("git status --porcelain");
  if (postStatus) {
    console.log("Modified files after versioning:");
    console.log(postStatus);

    if (process.env.CI) {
      console.log("Running in CI. Committing and pushing back to repository...");
      run('git config user.name "github-actions[bot]"');
      run('git config user.email "github-actions[bot]@users.noreply.github.com"');
      run("git add -A");
      run('git commit -m "chore(release): auto-bump package versions [skip ci]"');
      // main moves while this job runs (a push landing in between made the
      // release fail as non-fast-forward): replay the bump on top of it.
      run("git pull --rebase --autostash origin main");
      run("git push origin HEAD:main");
      console.log("Successfully pushed version bumps to main.");
    } else {
      console.log("Local run complete. Remember to commit and push changes.");
    }
  } else {
    console.log("Working tree clean. No new version bumps applied.");
  }
}

main().catch((err) => {
  console.error("Auto-version error:", err);
  process.exit(1);
});
