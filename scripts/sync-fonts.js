const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const fontsPackageDir = path.join(__dirname, "../packages/fonts");
const vaultFontsDir = path.join(__dirname, "../vault/Atelier/Kernel/Fonts");

function toTitleCase(str) {
  return str
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

// 1. Normalize directories and generate missing files
const dirs = fs
  .readdirSync(fontsPackageDir, { withFileTypes: true })
  .filter(
    (d) => d.isDirectory() && d.name !== "node_modules" && d.name !== "tools",
  )
  .map((d) => d.name);

for (const dir of dirs) {
  const fullPath = path.join(fontsPackageDir, dir);
  const fontsDir = path.join(fullPath, "fonts");

  if (!fs.existsSync(fontsDir)) {
    fs.mkdirSync(fontsDir);
  }

  // Move raw fonts to /fonts
  const items = fs.readdirSync(fullPath);
  for (const item of items) {
    if (
      item.endsWith(".ttf") ||
      item.endsWith(".otf") ||
      item.endsWith(".woff2")
    ) {
      fs.renameSync(path.join(fullPath, item), path.join(fontsDir, item));
    }
  }

  // Convert to woff2
  const rawFonts = fs
    .readdirSync(fontsDir)
    .filter((f) => f.endsWith(".ttf") || f.endsWith(".otf"));
  for (const rawFont of rawFonts) {
    const rawPath = path.join(fontsDir, rawFont);
    const baseName = path.parse(rawFont).name;
    const woff2Path = path.join(fontsDir, `${baseName}.woff2`);
    if (!fs.existsSync(woff2Path)) {
      console.log(`Compressing ${rawFont} to woff2...`);
      try {
        execSync(`woff2_compress "${rawPath}"`);
      } catch (e) {
        console.error(`Failed to compress ${rawFont}`);
      }
    }
  }

  const woff2Files = fs
    .readdirSync(fontsDir)
    .filter((f) => f.endsWith(".woff2"));
  const familyName = toTitleCase(dir);

  // Generate .css if missing
  const cssPath = path.join(fullPath, `${dir}.css`);
  if (!fs.existsSync(cssPath) && woff2Files.length > 0) {
    let cssBlocks = `/* ${familyName} Font Family */\n`;
    for (const file of woff2Files) {
      cssBlocks += `
@font-face {
  font-family: "${familyName}";
  src: url("./fonts/${file}") format("woff2");
  font-weight: 400; /* Auto-generated, please adjust */
  font-style: normal;
  font-display: swap;
}
`;
    }
    fs.writeFileSync(cssPath, cssBlocks);
    console.log(`Generated ${dir}.css`);
  }

  // Generate index.module.js if missing
  const modPath = path.join(fullPath, "index.module.js");
  if (!fs.existsSync(modPath)) {
    const modContent = `export default {
  id: "font-${dir}",
  name: "Stnd :: Font :: ${familyName}",
  description: "Registers ${familyName} font family.",
  meta: { type: "font", label: "${familyName}" },
  styles: ["./${dir}.css"],
};
`;
    fs.writeFileSync(modPath, modContent);
    console.log(`Generated index.module.js for ${dir}`);
  }

  // Generate or Update .md file with base64
  const mdFiles = fs
    .readdirSync(fullPath)
    .filter((f) => f.endsWith(".md") && f !== "README.md");
  const mdName = mdFiles.length > 0 ? mdFiles[0] : `${familyName}.md`;
  const mdPath = path.join(fullPath, mdName);

  let mdContent = fs.existsSync(mdPath)
    ? fs.readFileSync(mdPath, "utf8")
    : `---
aliases: []
created: ${new Date().toISOString().split("T")[0]} 12:00
modified: ${new Date().toISOString().split("T")[0]} 12:00
cssclasses: []
publish: false
snippet: true
tags:
  - design
type: font
visibility: private
---

# ${familyName}

Registers ${familyName} font family.
`;

  if (woff2Files.length > 0) {
    let base64CssBlocks = "";
    for (const file of woff2Files) {
      const buffer = fs.readFileSync(path.join(fontsDir, file));
      const base64 = buffer.toString("base64");
      // Read the weight/style from the generated .css file if possible, but keep it simple for now
      let weight = 400;
      let style = "normal";
      if (
        file.toLowerCase().includes("italic") ||
        file.toLowerCase().includes("obl")
      )
        style = "italic";
      if (file.toLowerCase().includes("bold")) weight = 700;
      else if (file.toLowerCase().includes("light")) weight = 300;
      else if (file.toLowerCase().includes("demi")) weight = 600;
      else if (
        file.toLowerCase().includes("heavy") ||
        file.toLowerCase().includes("black")
      )
        weight = 900;

      base64CssBlocks += `
  @font-face {
    font-family: "${familyName}";
    src: url("data:font/woff2;base64,${base64}");
    font-weight: ${weight};
    font-style: ${style};
    font-display: swap;
  }
  `;
    }

    if (!mdContent.includes("```css")) {
      mdContent += `\n\`\`\`css${base64CssBlocks}\`\`\`\n`;
    } else {
      mdContent = mdContent.replace(
        /```css[\s\S]*?```/,
        "```css" + base64CssBlocks + "```",
      );
    }

    // Ensure legacy 'stnd: true' is migrated to 'snippet: true'
    mdContent = mdContent.replace(/stnd:\s*true/g, "snippet: true");

    fs.writeFileSync(mdPath, mdContent);
  }
}

// 2. Sync to Vault
console.log("\\nSyncing Markdown files to vault...");
if (!fs.existsSync(vaultFontsDir)) {
  fs.mkdirSync(vaultFontsDir, { recursive: true });
}

let syncCount = 0;
for (const dir of dirs) {
  const fullPath = path.join(fontsPackageDir, dir);
  const mdFiles = fs
    .readdirSync(fullPath)
    .filter((f) => f.endsWith(".md") && f !== "README.md");

  for (const mdFile of mdFiles) {
    const srcPath = path.join(fullPath, mdFile);
    const destPath = path.join(vaultFontsDir, mdFile);
    fs.copyFileSync(srcPath, destPath);
    syncCount++;
  }
}

console.log(
  `Successfully synced ${syncCount} font notes to the vault as the single source of truth.`,
);
