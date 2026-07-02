import fs from 'fs';
import path from 'path';

export function build(config, options) {
    const rawTokens = config.rawConfig.tokens || {};
    const meta = config.rawConfig.meta || {};
    
    // The directory name of the theme is the ID used for the SCSS file
    const themeFolder = path.basename(options.sourceDir);
    const themeName = (meta.id || themeFolder).toLowerCase();
    const label = meta.label || options.displayName;
    const now = new Date().toISOString().slice(0, 16).replace("T", " ");

    // 1. Read scss/css overrides
    const scssPath = path.join(options.sourceDir, `${themeFolder}.scss`);
    let customCss = "";
    if (fs.existsSync(scssPath)) {
        const scssContent = fs.readFileSync(scssPath, "utf8");
        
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

    // 2. Format tokens as CSS declarations
    const decls = Object.entries(rawTokens)
        .map(([k, v]) => `    --${k}: ${v};`)
        .join("\n");
        
    // 3. Combine into final markdown file content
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
theme: ${themeName}
type: theme
visibility: private
snippet: false
---

![[Sample content]]

\`\`\`css
[data-theme="${themeName}"] {
    /* ─── Design Tokens ──────────────────────────────────────── */
${decls}
`;

    let finalContent = content;
    if (customCss) {
        finalContent += `\n    /* ─── Custom rules for ${label} ───────────────────────────── */\n`;
        const indentedCss = customCss
            .split("\n")
            .map(line => line ? "    " + line : line)
            .join("\n");
        finalContent += indentedCss + "\n";
    }
    
    finalContent += `}\n\`\`\`\n`;
    
    // 4. Write to generated directory
    const outputDir = options.outputDir || process.cwd();
    const destPath = path.join(outputDir, `${themeName}.md`);
    fs.writeFileSync(destPath, finalContent, "utf8");
    console.log(`    [Obsidian] Generated: ${destPath}`);
}
