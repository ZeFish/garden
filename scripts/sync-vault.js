#!/usr/bin/env node
/**
 * scripts/sync-vault.js
 *
 * Runs the generation processes for fonts and themes to ensure the latest versions,
 * then copies the resulting Obsidian .md notes into the linked Atelier vault.
 */
import { execSync } from 'node:child_process';
import { homedir } from "node:os";
import { copyFileSync, existsSync, mkdirSync, readdirSync, lstatSync } from 'node:fs';
import { join, resolve } from 'node:path';

const PROJECT_ROOT = resolve(process.cwd());
const VAULT_FONTS_DIR = join(homedir(), "Documents/Atelier/Kernel/Fonts");
// const VAULT_THEMES_DIR = join(PROJECT_ROOT, "apps/portfolio/vault/Kernel/Themes");

console.log("=== 1. Running Generation Scripts ===\n");

console.log("Generating Fonts...");
execSync("node packages/fonts/tools/build-font-notes.mjs", { stdio: "inherit" });

console.log("\nGenerating Theme Tokens...");
execSync("node packages/themes/tools/build-tokens.mjs", { stdio: "inherit" });

console.log("\n=== 2. Syncing to Vault ===\n");

// Sync Fonts
if (!existsSync(VAULT_FONTS_DIR)) {
  mkdirSync(VAULT_FONTS_DIR, { recursive: true });
}

const fontsDir = join(PROJECT_ROOT, "packages/fonts");
const fontPackages = readdirSync(fontsDir).filter(d =>
  lstatSync(join(fontsDir, d)).isDirectory() && d !== "node_modules" && d !== "tools"
);

let syncedFonts = 0;
for (const pkg of fontPackages) {
  const pkgDir = join(fontsDir, pkg);
  const files = readdirSync(pkgDir).filter(f => f.endsWith('.md') && f !== 'README.md' && f !== 'CHANGELOG.md');

  for (const file of files) {
    const src = join(pkgDir, file);
    const dest = join(VAULT_FONTS_DIR, file);
    copyFileSync(src, dest);
    syncedFonts++;
  }
}

console.log(`✓ Synced ${syncedFonts} font notes to apps/portfolio/vault/Kernel/Fonts`);

// Note on Themes
console.log(`\n(Note: Theme markdown generation is not yet implemented in build-tokens.mjs.
Once added, this script can easily be extended to sync them to Kernel/Themes.)`);

console.log("\nVault sync complete!");
