#!/usr/bin/env node
// Write one changelog section for a project, from the commits since a point in
// history. Built for the plugin's release workflow, usable by hand.
//
//   node scripts/changelog-section.mjs <project> <version>
//        (--since <ref> | --since-grep <regex>)
//        [--changelog <file>] [--notes-out <file>] [--skip-empty]
//
//   --since-grep   the last commit whose subject matches (e.g. "release v") is the start
//   --changelog    prepend the section to this CHANGELOG.md
//   --notes-out    also write the section, without its title, as release notes
//   --skip-empty   when nothing user-facing changed, write nothing and exit 3

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createChangelog, prependSection } from "./lib/changelog.mjs";
import { projects } from "./changelog-projects.mjs";

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? undefined : args[i + 1];
};
const [projectName, version] = args.filter((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"));
const project = projects[projectName];
if (!project || !version) {
  console.error(`usage: changelog-section.mjs <${Object.keys(projects).join("|")}> <version> (--since <ref> | --since-grep <regex>) [--changelog <file>] [--notes-out <file>] [--skip-empty]`);
  process.exit(1);
}

const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
let since = flag("since");
const grep = flag("since-grep");
if (!since && grep) {
  since = execFileSync("git", ["log", "-1", "--format=%H", "-E", `--grep=${grep}`], { cwd: root, encoding: "utf8" }).trim();
}
if (!since) {
  console.error("No starting point: pass --since <ref>, or --since-grep matching an earlier commit.");
  process.exit(1);
}

const changelog = createChangelog(project.options);
const commits = changelog.commitsIn(`${since}..HEAD`);
const today = new Date().toISOString().slice(0, 10);
const section = changelog.renderSection(version, today, commits);

if (section.includes("_Internal changes only._") && args.includes("--skip-empty")) {
  console.error(`${commits.length} commit(s) since ${since.slice(0, 9)}, none user-facing: nothing written.`);
  process.exit(3);
}

const changelogFile = flag("changelog");
if (changelogFile) prependSection(changelogFile, section);
const notesOut = flag("notes-out");
if (notesOut) fs.writeFileSync(notesOut, section.replace(/^## .*\n+/, ""));
console.log(section);
