#!/usr/bin/env node
/**
 * Syncs private font notes (`private/fonts/*\/README.md`) and canonical
 * private theme notes (`private/themes/*\/<name>.md`) into the local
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
  const srcRoot = path.join(repoRoot, "private", "fonts");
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
  const srcRoot = path.join(repoRoot, "private", "themes");
  const destRoot = path.join(vaultDir, "Kernel", "Themes");
  if (!fs.existsSync(srcRoot)) return { total: 0, updated: 0 };

  fs.mkdirSync(destRoot, { recursive: true });
  let total = 0;
  let updated = 0;

  for (const entry of fs.readdirSync(srcRoot, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith("_")) continue;
    const mdFile = `${entry.name}.md`;
    const mdPath = path.join(srcRoot, entry.name, mdFile);
    if (!fs.existsSync(mdPath)) continue;
    total++;
    if (copyIfChanged(mdPath, path.join(destRoot, mdFile))) {
      updated++;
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

if (process.argv.includes("--watch")) {
  const fontsRoot = path.join(repoRoot, "private", "fonts");
  const themesRoot = path.join(repoRoot, "private", "themes");
  const destFonts = path.join(vaultDir, "Kernel", "Fonts");
  const destThemes = path.join(vaultDir, "Kernel", "Themes");
  const timers = new Map();

  const stamp = () => new Date().toTimeString().slice(0, 8);
  const schedule = (key, fn) => {
    clearTimeout(timers.get(key));
    timers.set(
      key,
      setTimeout(() => {
        timers.delete(key);
        fn();
      }, 80),
    );
  };

  if (fs.existsSync(themesRoot)) {
    fs.watch(themesRoot, { recursive: true }, (_event, filename) => {
      if (!filename || !filename.endsWith(".md")) return;
      const parts = filename.split(path.sep);
      if (parts.length !== 2) return;
      const [theme, file] = parts;
      if (theme.startsWith("_") || file !== `${theme}.md`) return;
      const src = path.join(themesRoot, theme, file);
      if (!fs.existsSync(src)) return;
      schedule(`theme:${theme}`, () => {
        fs.mkdirSync(destThemes, { recursive: true });
        if (copyIfChanged(src, path.join(destThemes, file))) {
          console.log(`[${stamp()}] Synced theme -> Kernel/Themes/${file}`);
        }
      });
    });
  }

  if (fs.existsSync(fontsRoot)) {
    fs.watch(fontsRoot, { recursive: true }, (_event, filename) => {
      if (!filename || !filename.endsWith("README.md")) return;
      const parts = filename.split(path.sep);
      if (parts.length !== 2 || parts[1] !== "README.md") return;
      const font = parts[0];
      const src = path.join(fontsRoot, font, "README.md");
      if (!fs.existsSync(src)) return;
      schedule(`font:${font}`, () => {
        fs.mkdirSync(destFonts, { recursive: true });
        if (copyIfChanged(src, path.join(destFonts, `${font}.md`))) {
          console.log(`[${stamp()}] Synced font -> Kernel/Fonts/${font}.md`);
        }
      });
    });
  }

  console.log(
    `Watching private/themes & private/fonts -> ${path.join(vaultDir, "Kernel")} (Ctrl+C to stop)...`,
  );
}
