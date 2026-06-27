import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { parse, stringify } from "yaml";

const THEMES_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
const VAULT_THEMES_DIR = "/Users/francisfontaine/Documents/Atelier/Kernel/Themes";

// Get list of themes in packages/themes
const packageThemes = new Set(
  readdirSync(THEMES_DIR).filter(d => 
    existsSync(join(THEMES_DIR, d, "tokens.yaml"))
  )
);

// Read all theme files from the vault
const vaultFiles = readdirSync(VAULT_THEMES_DIR).filter(f => f.endsWith(".md"));

let syncedCount = 0;

for (const file of vaultFiles) {
  const themeName = file.replace(/\.md$/, "");
  
  // Find matching package theme (case-insensitive check)
  let matchedTheme = null;
  for (const pkgTheme of packageThemes) {
    if (pkgTheme.toLowerCase() === themeName.toLowerCase()) {
      matchedTheme = pkgTheme;
      break;
    }
  }
  
  if (!matchedTheme) {
    console.log(`- Vault theme '${themeName}' has no matching package theme, skipping.`);
    continue;
  }
  
  console.log(`* Synchronizing '${matchedTheme}' from vault to package...`);
  
  const vaultPath = join(VAULT_THEMES_DIR, file);
  const markdown = readFileSync(vaultPath, "utf8");
  
  // 1. Extract CSS code block
  const cssMatch = markdown.match(/```css\s*([\s\S]*?)```/);
  if (!cssMatch) {
    console.warn(`  Warning: No CSS code block found in ${file}.`);
    continue;
  }
  
  const cssContent = cssMatch[1].trim();
  
  // 2. Extract inner part of body.stnd-color { ... }
  const firstBrace = cssContent.indexOf("{");
  const lastBrace = cssContent.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1) {
    console.warn(`  Warning: Invalid CSS structure in ${file}.`);
    continue;
  }
  const innerContent = cssContent.substring(firstBrace + 1, lastBrace).trim();
  
  // 3. Separate variables (tokens) from custom CSS
  const lines = innerContent.split("\n");
  const tokens = {};
  const customCssLines = [];
  let parsingTokens = true;

  for (let line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      if (!parsingTokens) customCssLines.push(line);
      continue;
    }
    
    // Skip any @use statements
    if (trimmed.startsWith("@use ")) {
      continue;
    }
    
    if (parsingTokens) {
      const varMatch = trimmed.match(/^--([a-zA-Z0-9_-]+)\s*:\s*([\s\S]+?);$/);
      if (varMatch) {
        const key = varMatch[1].trim();
        const val = varMatch[2].trim();
        tokens[key] = val;
      } else {
        // Not a CSS variable, switch to custom CSS
        parsingTokens = false;
        customCssLines.push(line);
      }
    } else {
      customCssLines.push(line);
    }
  }
  
  // 4. Update tokens.yaml
  const tokensPath = join(THEMES_DIR, matchedTheme, "tokens.yaml");
  const doc = parse(readFileSync(tokensPath, "utf8"));
  doc.tokens = {
    ...doc.tokens,
    ...tokens
  };
  
  writeFileSync(tokensPath, stringify(doc), "utf8");
  console.log(`  ✓ Updated tokens.yaml`);
  
  // 5. Update SCSS file
  const scssPath = join(THEMES_DIR, matchedTheme, `${matchedTheme}.scss`);
  const customCss = customCssLines.join("\n").trim();
  
  // Un-indent custom CSS by 4 spaces
  const unindentedCss = customCss
    .split("\n")
    .map(line => line.startsWith("    ") ? line.substring(4) : line)
    .join("\n")
    .trim();
    
  const scssOut = [
    `// ${matchedTheme} theme — token VALUES live in tokens.yaml (single source of truth).`,
    `// This file keeps only web-only structural CSS.`,
    `@use "./tokens.generated";`,
    ``,
    `:root[data-theme="${matchedTheme}"],`,
    `[data-theme="${matchedTheme}"] {`,
    unindentedCss ? unindentedCss : "",
    `}`,
    ``
  ].join("\n");
  
  writeFileSync(scssPath, scssOut, "utf8");
  console.log(`  ✓ Updated ${matchedTheme}.scss`);
  
  syncedCount++;
}

console.log(`\nSuccessfully synchronized ${syncedCount} theme(s) from vault to packages.`);
