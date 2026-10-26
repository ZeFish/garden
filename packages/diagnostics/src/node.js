/**
 * Node-only half of the package: walking the file tree and reading files.
 * (`@stnd/diagnostics` itself stays pure — strings in, issues out — so it runs anywhere.)
 */
import fs from "node:fs";
import path from "node:path";
import { lintSource } from "./run.js";

export const CODE_EXTENSIONS = [".astro", ".svelte", ".html", ".js", ".ts", ".mjs", ".css", ".scss"];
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
  "templates",
]);

/** Recursively find code and component files under a file or directory. */
export function findFiles(dir, extensions = CODE_EXTENSIONS) {
  const results = [];
  if (!fs.existsSync(dir)) return results;

  if (fs.statSync(dir).isFile()) {
    if (extensions.some((ext) => dir.endsWith(ext))) results.push(dir);
    return results;
  }

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_FOLDERS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...findFiles(full, extensions));
    else if (extensions.some((ext) => entry.name.endsWith(ext))) results.push(full);
  }
  return results;
}

/** Lint one file on disk; an unreadable file yields no issues. */
export function lintFile(filePath, cwd, options) {
  try {
    return lintSource(fs.readFileSync(filePath, "utf-8"), path.relative(cwd, filePath), options);
  } catch {
    return [];
  }
}
