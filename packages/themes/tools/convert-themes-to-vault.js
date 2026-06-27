import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

const THEMES_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
const VAULT_THEMES_DIR = "/Users/francisfontaine/Documents/Atelier/Kernel/Themes";

// Get list of existing vault themes (lowercase file basenames)
const existingVaultThemes = new Set(
  readdirSync(VAULT_THEMES_DIR)
    .filter(f => f.endsWith(".md"))
    .map(f => f.replace(/\.md$/, "").toLowerCase())
);

// Get list of themes in packages/themes
const packageThemes = readdirSync(THEMES_DIR).filter(d => 
  existsSync(join(THEMES_DIR, d, "tokens.yaml"))
);

let convertedCount = 0;

for (const theme of packageThemes) {
  const themeLower = theme.toLowerCase();
  
  // Skip if already in vault
  if (existingVaultThemes.has(themeLower)) {
    console.log(`- Theme '${theme}' already exists in vault, skipping.`);
    continue;
  }
  
  console.log(`* Converting theme '${theme}'...`);
  
  // 1. Read tokens.yaml
  const tokensPath = join(THEMES_DIR, theme, "tokens.yaml");
  const doc = parse(readFileSync(tokensPath, "utf8"));
  const tokens = doc.tokens || {};
  
  // 2. Read scss/css overrides
  const scssPath = join(THEMES_DIR, theme, `${theme}.scss`);
  let customCss = "";
  if (existsSync(scssPath)) {
    const scssContent = readFileSync(scssPath, "utf8");
    
    // Strip the outer :root[data-theme="..."], [data-theme="..."] { ... } wrapper
    const firstBraceIdx = scssContent.indexOf("{");
    const lastBraceIdx = scssContent.lastIndexOf("}");
    if (firstBraceIdx !== -1 && lastBraceIdx !== -1) {
      customCss = scssContent.substring(firstBraceIdx + 1, lastBraceIdx).trim();
    } else {
      customCss = scssContent.trim();
    }

    // Strip any @use statements
    customCss = customCss.replace(/@use\s+['"][^'"]+['"]\s*;?/g, "").trim();
  }
  
  // 3. Format tokens as CSS declarations
  const decls = Object.entries(tokens)
    .map(([k, v]) => `    --${k}: ${v};`)
    .join("\n");
    
  // 4. Combine into final markdown file content
  const label = doc.meta?.label || theme;
  const now = new Date().toISOString().slice(0, 16).replace("T", " "); // YYYY-MM-DD HH:mm
  
  const content = `---
aliases: []
created: ${now}
modified: ${now}
cssclasses: []
maturity: sprout
mode: read
publish: false
tags:
  - design
theme: ${themeLower}
type: theme
visibility: private
snippet: false
---

![[Sample content]]

\`\`\`css
body.stnd-color {
    /* ─── Design Tokens ──────────────────────────────────────── */
${decls}
`;

  // Append custom CSS rules if any
  let finalContent = content;
  if (customCss) {
    finalContent += `\n    /* ─── Custom rules for ${label} ───────────────────────────── */\n`;
    // Indent the custom CSS for neatness inside body.stnd-color block
    const indentedCss = customCss
      .split("\n")
      .map(line => line ? "    " + line : line)
      .join("\n");
    finalContent += indentedCss + "\n";
  }
  
  finalContent += `}\n\`\`\`\n`;
  
  // 5. Write to vault
  const destPath = join(VAULT_THEMES_DIR, `${themeLower}.md`);
  writeFileSync(destPath, finalContent, "utf8");
  console.log(`✓ Converted and wrote ${themeLower}.md to vault.`);
  convertedCount++;
}

console.log(`\nDone! Converted ${convertedCount} new theme(s).`);
