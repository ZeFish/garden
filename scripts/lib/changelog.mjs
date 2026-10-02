// Turns the monorepo commits that touched one directory into Keep-a-Changelog
// style sections. Shared by every project that keeps its own CHANGELOG.md
// (Reveal, the Garden site, the Obsidian plugin) — each one only says WHICH
// directory and WHICH scopes are its own; the reading of commit messages is
// the same.

import { execFileSync } from "node:child_process";
import fs from "node:fs";

export const SECTIONS = ["Added", "Changed", "Fixed", "Performance"];

// Commits that say nothing to someone reading the changelog.
const NOISE = [
  /^chore(\(.*\))?[:!]/i,
  /^docs?(\(.*\))?[:!]/i,
  /^test(\(.*\))?[:!]/i,
  /^ci(\(.*\))?[:!]/i,
  /^wip\b/i,
  /^merge\b/i,
  /^save uncommitted/i,
  /^(big|a big one|big one|hola|stage|awd|adawd|plugin update|theme update|the guide and brick \d)$/i,
  /^big\b/i,
  /[{}]/, // a pasted CSS/JS fragment, not a sentence
  /^(update|edit|change|tweak)\s+\S+\.(astro|css|scss|js|mjs|ts|svelte|md|json)$/i, // "Update Foo.astro" says nothing
];

const CONVENTIONAL_TYPES = /^(feat|fix|perf|refactor|polish|tweak|i18n|build|style)$/;

// `dir` is repo-relative, so git must run from the repo root whatever the
// script's own working directory is (release scripts run from inside apps/*).
function git(args) {
  return execFileSync("git", args, {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    cwd: execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim(),
  });
}

/**
 * @param {object} options
 * @param {string} options.dir  repo-relative directory the project lives in
 * @param {RegExp} [options.foreignScopes]  conventional scopes that belong to another project even when the commit touched `dir`
 * @param {RegExp} [options.ownScopes]  if set, a scoped commit must match it (each comma-separated part is tried)
 * @param {RegExp} [options.excludeText]  subjects matching this are dropped (for unscoped commits about another project)
 */
export function createChangelog({ dir, foreignScopes, ownScopes, excludeText }) {
  /** Commits touching `dir` in `range` (e.g. "reveal-v0.46.0..HEAD"), oldest first. */
  function commitsIn(range) {
    const args = ["log", "--reverse", "--format=%H%x1f%ad%x1f%s", "--date=short"];
    if (range) args.push(range);
    args.push("--", dir);
    return git(args)
      .split("\n")
      .filter(Boolean)
      .map((line) => {
        const [hash, date, subject] = line.split("\x1f");
        return { hash, date, subject };
      });
  }

  function classify(subject) {
    const conventional = subject.match(/^(\w+)(?:\(([^)]*)\))?!?:\s*(.+)$/);
    const versioned = subject.match(/^Reveal\s+\d+\.\d+\.\d+:\s*(.+)$/);
    const plain = subject.match(/^Reveal:\s*(.+)$/);

    let type;
    let scope = "";
    let text;
    if (conventional && CONVENTIONAL_TYPES.test(conventional[1])) {
      [, type, scope = "", text] = conventional;
    } else if (versioned || plain) {
      text = (versioned || plain)[1];
      type = /\bfix(es|ed)?\b/i.test(text) ? "fix" : "feat";
    } else {
      // Unconventional: read the leading verb, else file it under Changed.
      text = subject;
      if (/^(add|introduce|create|implement|support)\b/i.test(subject)) type = "feat";
      else if (/^(fix|repair|resolve|correct|stop|prevent)\b/i.test(subject)) type = "fix";
      else type = "refactor";
    }

    if (NOISE.some((re) => re.test(subject))) return null;
    if (excludeText && excludeText.test(subject)) return null;
    // Anything too short to carry meaning ("adawd", "stage", "hola").
    if (text.split(/\s+/).length < 2 && text.length < 14) return null;

    const parts = scope.split(",").map((s) => s.trim()).filter(Boolean);
    if (foreignScopes && parts.length && parts.every((p) => foreignScopes.test(p))) return null;
    if (ownScopes && parts.length && !parts.some((p) => ownScopes.test(p))) return null;

    const section = { feat: "Added", fix: "Fixed", perf: "Performance" }[type] ?? "Changed";
    return { section, text: text.charAt(0).toUpperCase() + text.slice(1) };
  }

  /** Group commits into { Added: [...], Changed: [...], … }, dropping noise and repeats. */
  function group(commits) {
    const out = Object.fromEntries(SECTIONS.map((s) => [s, []]));
    for (const { subject } of commits) {
      const entry = classify(subject);
      if (entry && !out[entry.section].includes(entry.text)) out[entry.section].push(entry.text);
    }
    return out;
  }

  function renderSection(version, date, commits) {
    const grouped = group(commits);
    const body = SECTIONS.filter((s) => grouped[s].length)
      .map((s) => `### ${s}\n\n${grouped[s].map((t) => `- ${t}`).join("\n")}`)
      .join("\n\n");
    return `## ${version} — ${date}\n\n${body || "_Internal changes only._"}\n`;
  }

  return { commitsIn, classify, group, renderSection };
}

/** `1.2.3` + "minor" → `1.3.0`; an explicit `X.Y.Z` is returned as is. */
export function nextVersion(version, kind) {
  if (/^\d+\.\d+\.\d+/.test(kind)) return kind;
  const [major, minor, patch] = version.split(/[.-]/).map(Number);
  if (kind === "major") return `${major + 1}.0.0`;
  if (kind === "minor") return `${major}.${minor + 1}.0`;
  if (kind === "patch") return `${major}.${minor}.${patch + 1}`;
  throw new Error(`Unknown bump "${kind}"`);
}

/** Put `section` right under the title of `file`, newest first. Creates the file if needed. */
export function prependSection(file, section, title = "# Changelog") {
  const existing = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : `${title}\n`;
  const [head, ...rest] = existing.split(/\n(?=## )/);
  fs.writeFileSync(file, `${head.trimEnd()}\n\n${section}\n${rest.join("\n")}`);
}

/**
 * Write a whole changelog from a list of [version, lastCommitHashPrefix] pairs
 * (oldest first). Everything up to and including each boundary commit belongs
 * to that version; the last pair's boundary may be "HEAD".
 * @param {{ skipEmpty?: boolean }} [options]  skipEmpty drops versions whose commits are all noise
 * @returns {string} the sections, newest first
 */
export function sectionsFromBoundaries(changelog, commits, boundaries, { skipEmpty = false } = {}) {
  const ends = [];
  for (const [version, hash] of boundaries) {
    const i = hash === "HEAD" ? commits.length - 1 : commits.findIndex((c) => c.hash.startsWith(hash));
    if (i < 0) throw new Error(`No commit starts with ${hash}`);
    ends.push([i, version]);
  }
  ends.sort((a, b) => a[0] - b[0]);
  let start = 0;
  const sections = [];
  for (const [i, version] of ends) {
    const slice = commits.slice(start, i + 1);
    start = i + 1;
    if (!slice.length) continue;
    const rendered = changelog.renderSection(version, slice[slice.length - 1].date, slice);
    // A rebuild with nothing a reader would care about: leave it out.
    if (skipEmpty && rendered.includes("_Internal changes only._")) continue;
    sections.push(rendered);
  }
  return sections.reverse().join("\n");
}
