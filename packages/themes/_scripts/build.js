import fs from "fs";
import os from "os";
import path from "path";
import yaml from "js-yaml";
import { oklchToRgb, hslToRgb, toHex } from "./utils/color.js";
import { fileURLToPath } from "url";
import {
  parseThemeMarkdown,
  formatTokenCssValue,
} from "../../utils/theme-markdown.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const themesBaseDir = path.resolve(__dirname, "..");
const atelierThemesDir = path.resolve(themesBaseDir, "../../atelier/themes");
const adaptersDir = path.join(__dirname, "adapters");

function syncThemeToVaultIfAtelier(themeDir, mdFile) {
  const rel = path.relative(atelierThemesDir, themeDir);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) return;
  const vaultDir = process.env.VAULT_PATH || path.join(os.homedir(), "Documents", "Atelier");
  if (!fs.existsSync(vaultDir)) return;
  const destDir = path.join(vaultDir, "Kernel", "Themes");
  fs.mkdirSync(destDir, { recursive: true });
  const srcPath = path.join(themeDir, mdFile);
  const destPath = path.join(destDir, mdFile);
  if (writeIfChanged(destPath, fs.readFileSync(srcPath, "utf8"))) {
    console.log(`  - Synced to vault: ${destPath}`);
  }
}

if (!fs.existsSync(themesBaseDir)) {
  console.error(`Themes directory not found: ${themesBaseDir}`);
  process.exit(1);
}
if (!fs.existsSync(adaptersDir)) {
  console.error(`Adapters directory not found: ${adaptersDir}`);
  process.exit(1);
}

const adapters = [];
const adapterFiles = fs.readdirSync(adaptersDir).filter((f) => f.endsWith(".js"));
for (const f of adapterFiles) {
  const mod = await import(path.join("file://", adaptersDir, f));
  adapters.push({
    name: path.basename(f, ".js"),
    module: mod,
  });
}

function writeIfChanged(filePath, content) {
  if (fs.existsSync(filePath) && fs.readFileSync(filePath, "utf8") === content) {
    return false;
  }
  fs.writeFileSync(filePath, content, "utf8");
  return true;
}

// Helper to parse CSS color values to hex
function parseColorValue(value, tokens, scheme) {
  if (!value) return "#000000";
  const cleaned = String(value).replace(/\s*!important\s*$/i, "").trim();

  if (cleaned.startsWith("var(--")) {
    const match = cleaned.match(/var\(--(.*?)\)/);
    const varName = match?.[1];
    if (!varName) return "#000000";
    let resolvedValue;
    if (varName.startsWith("color-")) {
      const colorName = varName.replace("color-", "");
      resolvedValue = tokens[`color-${scheme}-${colorName}`];
    }
    if (!resolvedValue) resolvedValue = tokens[varName];
    return parseColorValue(resolvedValue, tokens, scheme);
  }

  if (cleaned.startsWith("oklch(")) {
    const match = cleaned.match(/oklch\(\s*([\d.]+%?)\s+([\d.]+)\s+([\d.]+)/);
    if (match) {
      const L = match[1].endsWith("%") ? parseFloat(match[1]) / 100 : parseFloat(match[1]);
      const C = parseFloat(match[2]);
      const h = parseFloat(match[3]);
      return toHex(oklchToRgb(L, C, h));
    }
  }

  if (cleaned.startsWith("hsl")) {
    const match = cleaned.match(/hsla?\(\s*([\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%/);
    if (match) {
      return toHex(hslToRgb(parseFloat(match[1]), parseFloat(match[2]), parseFloat(match[3])));
    }
  }

  const unquoted = cleaned.replace(/["']/g, "");
  if (unquoted.toLowerCase() === "white") return "#ffffff";
  if (unquoted.toLowerCase() === "black") return "#000000";
  return unquoted;
}

function indentCssLines(css, indent = "  ") {
  return css
    .split("\n")
    .map((line) => (line.trim() ? `${indent}${line}` : ""))
    .join("\n");
}

async function processTheme(themeDir, mdFile) {
  const mdPath = path.join(themeDir, mdFile);
  let rawMarkdown;
  try {
    rawMarkdown = fs.readFileSync(mdPath, "utf8");
  } catch (e) {
    console.error(`Failed to read theme markdown ${mdPath}:`, e.message);
    return false;
  }

  let parsed;
  try {
    parsed = parseThemeMarkdown(rawMarkdown, {
      parseYaml: (s) => yaml.load(s),
      fallbackId: path.basename(themeDir),
    });
  } catch (e) {
    console.error(`Failed to parse theme ${mdPath}:`, e.message);
    return false;
  }

  if (String(parsed.meta?.type || "").trim().toLowerCase() !== "theme") {
    return false;
  }

  const dirName = path.basename(themeDir);
  const themeBaseName = parsed.id || dirName;
  const displayName = parsed.label || (themeBaseName.charAt(0).toUpperCase() + themeBaseName.slice(1));
  const tokens = parsed.tokens;

  // 1. Generate <dirName>.scss completely from <dirName>.md
  const scssChunks = [`// AUTO-GENERATED from ${mdFile} — do not edit directly.`];
  if (parsed.scssImports.length > 0) {
    scssChunks.push('@use "sass:meta";');
  }

  const tokenEntries = Object.entries(tokens);
  if (tokenEntries.length > 0) {
    const decls = tokenEntries
      .map(([k, v]) => `  --${k}: ${formatTokenCssValue(k, v)};`)
      .join("\n");
    scssChunks.push(`${parsed.selector} {\n${decls}\n}`);
  }

  for (const imp of parsed.scssImports) {
    scssChunks.push(`@include meta.load-css(${JSON.stringify(imp)});`);
  }

  if (parsed.css) {
    scssChunks.push(`${parsed.selector} {\n${indentCssLines(parsed.css)}\n}`);
  }

  if (parsed.globalCss) {
    scssChunks.push(parsed.globalCss);
  }

  const scssPath = path.join(themeDir, `${dirName}.scss`);
  writeIfChanged(scssPath, scssChunks.join("\n\n") + "\n");

  const genScssPath = path.join(themeDir, "_tokens.generated.scss");
  if (fs.existsSync(genScssPath)) {
    try {
      fs.unlinkSync(genScssPath);
    } catch {}
  }

  // 2. Generate index.module.js completely from <dirName>.md
  const normalizedFonts = parsed.fonts.map((f) =>
    String(f).replace(/^(@[^/]+\/)(.+)$/, (_, scope, pkg) => `${scope}${pkg.trim().toLowerCase().replace(/\s+/g, "-")}`),
  );
  const description = parsed.description || `Registers the ${displayName} theme.`;
  const moduleContent =
    `// AUTO-GENERATED from ${mdFile} — do not edit directly.\n` +
    `export default {\n` +
    `  id: ${JSON.stringify(`theme-${themeBaseName}`)},\n` +
    `  name: ${JSON.stringify(`Stnd :: Theme :: ${displayName}`)},\n` +
    `  description: ${JSON.stringify(description)},\n` +
    `  meta: { type: "theme", themeId: ${JSON.stringify(themeBaseName)}, label: ${JSON.stringify(displayName)} },\n` +
    `  styles: [${JSON.stringify(`./${dirName}.scss`)}],\n` +
    `  dependencies: ${JSON.stringify(normalizedFonts, null, 2).replace(/\n/g, "\n  ")},\n` +
    `};\n`;

  writeIfChanged(path.join(themeDir, "index.module.js"), moduleContent);

  console.log(`\nProcessing Theme: ${displayName} (${themeBaseName})`);

  // 3. Build normalized config for non-web adapters
  const rawConfig = {
    meta: {
      id: themeBaseName,
      label: displayName,
      selector: parsed.selector,
      fonts: parsed.fonts,
    },
    tokens,
  };

  const config = {
    appearance: "opaque",
    common: { opacity: 1, transparent: "#00000000" },
    light: { colors: {} },
    dark: { colors: {} },
    rawConfig,
  };

  const schemeColor = (name, scheme) =>
    tokens[`color-${scheme}-${name}`] ?? tokens[`color-${name}`];

  for (const scheme of ["light", "dark"]) {
    config[scheme].colors = {
      background: parseColorValue(schemeColor("background", scheme), tokens, scheme),
      foreground: parseColorValue(schemeColor("foreground", scheme), tokens, scheme),
      accent: parseColorValue(schemeColor("accent", scheme), tokens, scheme),
      red: parseColorValue(schemeColor("red", scheme), tokens, scheme),
      orange: parseColorValue(schemeColor("orange", scheme), tokens, scheme),
      yellow: parseColorValue(schemeColor("yellow", scheme), tokens, scheme),
      green: parseColorValue(schemeColor("green", scheme), tokens, scheme),
      cyan: parseColorValue(schemeColor("cyan", scheme), tokens, scheme),
      blue: parseColorValue(schemeColor("blue", scheme), tokens, scheme),
      magenta: parseColorValue(schemeColor("purple", scheme) ?? schemeColor("pink", scheme), tokens, scheme),
    };
  }

  for (const adapter of adapters) {
    console.log(`  - Running adapter: ${adapter.name}`);
    const adapterOutputDir = path.join(themeDir, "generated", adapter.name);
    if (!fs.existsSync(adapterOutputDir)) {
      fs.mkdirSync(adapterOutputDir, { recursive: true });
    }

    if (adapter.module.build) {
      try {
        adapter.module.build(config, {
          displayName,
          sourceDir: themeDir,
          outputDir: adapterOutputDir,
          destinations: [],
        });
      } catch (e) {
        console.error(`    Error in adapter ${adapter.name}:`, e.message);
      }
    } else {
      console.warn(`    Adapter ${adapter.name} does not export a build function.`);
    }
  }

  syncThemeToVaultIfAtelier(themeDir, mdFile);

  return true;
}

async function main() {
  const specifiedTheme = process.argv[2];
  const roots = [themesBaseDir, atelierThemesDir].filter((d) => fs.existsSync(d));

  if (specifiedTheme) {
    const themeDir = roots
      .map((r) => path.join(r, specifiedTheme))
      .find(
        (d) =>
          fs.existsSync(d) &&
          fs.statSync(d).isDirectory() &&
          fs.existsSync(path.join(d, `${specifiedTheme}.md`)),
      );
    if (!themeDir) {
      console.error(`Theme markdown not found for: ${specifiedTheme}`);
      process.exit(1);
    }
    await processTheme(themeDir, `${specifiedTheme}.md`);
  } else {
    let themesFound = 0;

    for (const root of roots) {
      const items = fs.readdirSync(root).sort();
      for (const item of items) {
        if (item.startsWith("_") || item === "node_modules" || item === ".turbo") continue;
        const itemPath = path.join(root, item);
        if (fs.statSync(itemPath).isDirectory()) {
          const mdFile = `${item}.md`;
          if (fs.existsSync(path.join(itemPath, mdFile))) {
            const built = await processTheme(itemPath, mdFile);
            if (built) themesFound++;
          }
        }
      }
    }

    if (themesFound === 0) {
      console.log("No themes found to build.");
    }
  }
}

main();
