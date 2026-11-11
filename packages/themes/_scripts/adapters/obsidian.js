import fs from 'fs';
import path from 'path';
import { mapWebSelectorsToObsidian } from '../utils/selector-map.js';

export function build(config, options) {
    const meta = config.rawConfig.meta || {};

    // The directory name of the theme is the ID used for the SCSS file.
    // `meta.id` comes from YAML, where an unquoted `id: 2064` parses as a
    // number — and a number has no `.toLowerCase()`. Coerce before lowering,
    // so a theme named after a year doesn't take the adapter down with it.
    const themeFolder = path.basename(options.sourceDir);
    const themeName = String(meta.id || themeFolder).toLowerCase();
    const label = meta.label || options.displayName;
    const now = new Date().toISOString().slice(0, 16).replace("T", " ");

    // Include all tokens from tokens.yaml so the generated Obsidian note is 100% self-contained
    // for vault-loaded themes (such as @atelier/themes or user-authored type: theme notes).
    const tokens = config.rawConfig.tokens || {};
    const tokenDecls = Object.entries(tokens)
        .map(([k, v]) => `    --${k}: ${v};`)
        .join("\n");

    const scssPath = path.join(options.sourceDir, `${themeFolder}.scss`);
    let customCss = "";
    if (fs.existsSync(scssPath)) {
        let scssContent = fs.readFileSync(scssPath, "utf8");

        // Strip anything inside TOKENS.YAML ADAPTER comments
        scssContent = scssContent.replace(/\/\* TOKENS\.YAML ADAPTER BEGIN \*\/[\s\S]*?\/\* TOKENS\.YAML ADAPTER END \*\//g, "").trim();

        // Strip single-line // comments and @use statements
        scssContent = scssContent.replace(/^\s*\/\/.*$/gm, "").trim();
        scssContent = scssContent.replace(/@use\s+['"][^'"]+['"]\s*;?/g, "").trim();

        if (scssContent) {
            // Rewrite :root[data-theme="..."], [data-theme="..."] to body.stnd-adapter[data-stnd-theme="..."]
            const rootAndAttrRe = new RegExp(
                `:root\\[data-theme=["']?${themeName}["']?\\],\\s*\\[data-theme=["']?${themeName}["']?\\]`,
                "g",
            );
            const singleAttrRe = new RegExp(
                `(?::root)?\\[data-theme=["']?${themeName}["']?\\]`,
                "g",
            );
            customCss = scssContent
                .replace(rootAndAttrRe, `body.stnd-adapter[data-stnd-theme="${themeName}"]`)
                .replace(singleAttrRe, `body.stnd-adapter[data-stnd-theme="${themeName}"]`);

            // Translate standard web selectors to Obsidian dual selectors
            customCss = mapWebSelectorsToObsidian(customCss).trim();
        }
    }

    // Build the self-contained markdown note (tokens + structural CSS + any @font-face).
    const blocks = [];
    if (tokenDecls) {
        blocks.push(
            `body.stnd-adapter[data-stnd-theme="${themeName}"] {\n    /* ─── Design tokens (${label}) ───────────────────────────── */\n${tokenDecls}\n}`,
        );
    }
    if (customCss) {
        blocks.push(customCss);
    }
    const cssBlock = blocks.length ? blocks.join("\n\n") + "\n" : "";

    // Everything below the two timestamp lines. Kept separate so the note can
    // be compared against its previous version without the clock interfering.
    const body = `cssclasses: []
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
${cssBlock}\`\`\`
`;

    // Write to the generated directory.
    //
    // Regenerating has to be idempotent: an unchanged theme must produce a
    // byte-identical file. Otherwise every build marks all 27 notes as
    // modified and a real change drowns in the churn.
    //
    // So the timestamps are treated as data to preserve, not to emit:
    //   · `created` never moves — it is read back from the existing note.
    //   · `modified` only advances when the body actually differs.
    //   · An unchanged body is not rewritten at all.
    const outputDir = options.outputDir || process.cwd();
    const destPath = path.join(outputDir, `${themeName}.md`);

    let created = now;
    if (fs.existsSync(destPath)) {
        const previous = fs.readFileSync(destPath, "utf8");
        const match = previous.match(/^created:\s*(.+)$/m);
        if (match) created = match[1].trim();

        const stripStamps = (text) => text.replace(/^(created|modified):.*$/gm, "");
        const candidate = `---\naliases: []\ncreated: ${created}\nmodified: ${now}\n${body}`;
        if (stripStamps(previous) === stripStamps(candidate)) {
            console.log(`    [Obsidian] Unchanged: ${destPath}`);
            return;
        }
    }

    fs.writeFileSync(destPath, `---\naliases: []\ncreated: ${created}\nmodified: ${now}\n${body}`, "utf8");
    console.log(`    [Obsidian] Generated: ${destPath}`);
}
