#!/usr/bin/env node
// Cut a version of an app that keeps its own changelog and has no release
// pipeline of its own (today: the Garden site).
//
//   node scripts/release-app.mjs <site> <patch|minor|major|X.Y.Z> [--dry-run] [--tag]
//
// Bumps the version in the app's package.json, prepends a changelog section
// built from the commits since the previous `<prefix>X.Y.Z` tag, and — with
// --tag — commits and tags. Reveal has its own, richer script
// (apps/reveal/scripts/release.mjs); the plugin is versioned by its workflow.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createChangelog, nextVersion, prependSection } from "./lib/changelog.mjs";
import { projects } from "./changelog-projects.mjs";

const args = process.argv.slice(2);
const [name, bump] = args.filter((a) => !a.startsWith("--"));
const dryRun = args.includes("--dry-run");
const tag = args.includes("--tag");
const project = projects[name];

if (!project?.versionFile || !bump) {
  const releasable = Object.keys(projects).filter((k) => projects[k].versionFile);
  console.error(`usage: release-app.mjs <${releasable.join("|")}> <patch|minor|major|X.Y.Z> [--dry-run] [--tag]`);
  process.exit(1);
}

const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
const at = (p) => path.join(root, p);
const git = (...a) => execFileSync("git", a, { cwd: root, encoding: "utf8" }).trim();

const pkg = JSON.parse(fs.readFileSync(at(project.versionFile), "utf8"));
const current = pkg.version;
const version = nextVersion(current, bump);
const lastTag = `${project.tagPrefix}${current}`;

try {
  git("rev-parse", "--verify", `refs/tags/${lastTag}`);
} catch {
  console.error(`No tag ${lastTag}: cannot tell what changed since ${current}.\nTag the commit that shipped it first: git tag ${lastTag} <commit>`);
  process.exit(1);
}

const changelog = createChangelog(project.options);
const commits = changelog.commitsIn(`${lastTag}..HEAD`);
const section = changelog.renderSection(version, new Date().toISOString().slice(0, 10), commits);

if (dryRun) {
  console.log(`${current} -> ${version}  (${commits.length} commits since ${lastTag})\n`);
  console.log(section);
  process.exit(0);
}

pkg.version = version;
fs.writeFileSync(at(project.versionFile), JSON.stringify(pkg, null, 2) + "\n");
prependSection(at(project.changelog), section);
console.log(`${name} ${current} -> ${version}`);

if (tag) {
  git("add", project.versionFile, project.changelog);
  git("commit", "-m", `chore(${name}): release v${version}`);
  git("tag", `${project.tagPrefix}${version}`);
  console.log(`Committed and tagged ${project.tagPrefix}${version}. Push with: git push && git push origin ${project.tagPrefix}${version}`);
} else {
  console.log(`Review the diff, then commit and tag ${project.tagPrefix}${version} (or rerun with --tag).`);
}
