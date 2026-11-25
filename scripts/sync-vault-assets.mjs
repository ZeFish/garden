#!/usr/bin/env node
/**
 * Syncs Atelier font notes (`atelier/fonts/*\/README.md`) and generated Obsidian
 * theme notes (`atelier/themes/*\/generated/obsidian/*.md`) into the local
 * Obsidian vault's `Kernel/Fonts` and `Kernel/Themes` directories.
 *
 * Idempotent: skips files whose contents are already identical so mtimes and
 * Obsidian Sync do not churn on unchanged assets.
 * Skips cleanly if the vault directory is not present (e.g. in CI).
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

const vaultDir =
  process.env.VAULT_PATH || path.join(os.homedir(), "Documents", "Atelier");

if (!fs.existsSync(vaultDir)) {
  console.log(
    "Vault not found — skipped asset sync (set VAULT_PATH to enable).",
  );
  process.exit(0);
}

/**
 * Copies `src` to `dest` only when `dest` does not exist or its contents differ.
 * @returns {boolean} true if `dest` was written, false if already up to date.
 */
function copyIfChanged(src, dest) {
  const next = fs.readFileSync(src);
  if (fs.existsSync(dest)) {
    const prev = fs.readFileSync(dest);
    if (prev.equals(next)) return false;
  }
  fs.writeFileSync(dest, next);
  return true;
}

function syncFonts() {
  const srcRoot = path.join(repoRoot, "atelier", "fonts");
  const destRoot = path.join(vaultDir, "Kernel", "Fonts");
  if (!fs.existsSync(srcRoot)) return { total: 0, updated: 0 };

  fs.mkdirSync(destRoot, { recursive: true });
  let total = 0;
  let updated = 0;

  for (const entry of fs.readdirSync(srcRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const readme = path.join(srcRoot, entry.name, "README.md");
    if (!fs.existsSync(readme)) continue;
    total++;
    if (copyIfChanged(readme, path.join(destRoot, `${entry.name}.md`))) {
      updated++;
    }
  }
  return { total, updated };
}

function syncThemes() {
  const srcRoot = path.join(repoRoot, "atelier", "themes");
  const destRoot = path.join(vaultDir, "Kernel", "Themes");
  if (!fs.existsSync(srcRoot)) return { total: 0, updated: 0 };

  fs.mkdirSync(destRoot, { recursive: true });
  let total = 0;
  let updated = 0;

  for (const entry of fs.readdirSync(srcRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const obsidianDir = path.join(srcRoot, entry.name, "generated", "obsidian");
    if (!fs.existsSync(obsidianDir)) continue;
    for (const file of fs.readdirSync(obsidianDir)) {
      if (!file.endsWith(".md")) continue;
      total++;
      if (copyIfChanged(path.join(obsidianDir, file), path.join(destRoot, file))) {
        updated++;
      }
    }
  }
  return { total, updated };
}

const fonts = syncFonts();
const themes = syncThemes();

console.log(
  `Synced vault assets to ${path.join(vaultDir, "Kernel")}: ` +
    `${fonts.total} fonts (${fonts.updated} updated), ` +
    `${themes.total} themes (${themes.updated} updated).`,
);
