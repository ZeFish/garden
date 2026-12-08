import fs from "fs";
import path from "path";
import * as yaml from "js-yaml";
import { fileURLToPath } from "url";
import {
  parseThemeMarkdown,
  formatTokenCssValue,
} from "../../utils/theme-markdown.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const themesBaseDir = path.resolve(__dirname, "..");

function writeIfChanged(filePath, nextContent) {
  if (fs.existsSync(filePath)) {
    const prev = fs.readFileSync(filePath, "utf8");
    if (prev === nextContent) return false;
  }
  fs.writeFileSync(filePath, nextContent, "utf8");
  return true;
}

function indentCssLines(css, indent = "  ") {
  return css
    .split("\n")
    .map((line) => (line.trim() ? `${indent}${line}` : ""))
    .join("\n");
}

function processTheme(themeDir, mdFile) {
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
  const displayName =
    parsed.label || themeBaseName.charAt(0).toUpperCase() + themeBaseName.slice(1);
  const tokens = parsed.tokens;

  // 1. Generate <dirName>.scss from <dirName>.md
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
  const scssChanged = writeIfChanged(scssPath, scssChunks.join("\n\n") + "\n");

  const genScssPath = path.join(themeDir, "_tokens.generated.scss");
  if (fs.existsSync(genScssPath)) {
    try {
      fs.unlinkSync(genScssPath);
    } catch {}
  }

  // 2. Generate index.module.js from <dirName>.md
  const normalizedFonts = parsed.fonts.map((f) =>
    String(f).replace(
      /^(@[^/]+\/)(.+)$/,
      (_, scope, pkg) => `${scope}${pkg.trim().toLowerCase().replace(/\s+/g, "-")}`,
    ),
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

  const modChanged = writeIfChanged(path.join(themeDir, "index.module.js"), moduleContent);
  if (scssChanged || modChanged) {
    console.log(`Built theme: ${displayName} (${themeBaseName})`);
  }

  return true;
}

function parseCliArgs(argv) {
  let rootDir = themesBaseDir;
  let specifiedTheme = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--dir" && argv[i + 1]) {
      rootDir = path.resolve(process.cwd(), argv[++i]);
    } else if (!specifiedTheme) {
      specifiedTheme = argv[i];
    }
  }
  return { rootDir, specifiedTheme };
}

function main() {
  const { rootDir, specifiedTheme } = parseCliArgs(process.argv.slice(2));
  if (!fs.existsSync(rootDir)) {
    console.error(`Themes directory not found: ${rootDir}`);
    process.exit(1);
  }

  if (specifiedTheme) {
    const themeDir = path.join(rootDir, specifiedTheme);
    const mdFile = `${specifiedTheme}.md`;
    if (
      !fs.existsSync(themeDir) ||
      !fs.statSync(themeDir).isDirectory() ||
      !fs.existsSync(path.join(themeDir, mdFile))
    ) {
      console.error(`Theme markdown not found for: ${specifiedTheme} in ${rootDir}`);
      process.exit(1);
    }
    processTheme(themeDir, mdFile);
  } else {
    let themesFound = 0;
    for (const item of fs.readdirSync(rootDir).sort()) {
      if (item.startsWith("_") || item === "node_modules" || item === ".turbo") continue;
      const itemPath = path.join(rootDir, item);
      if (fs.statSync(itemPath).isDirectory()) {
        const mdFile = `${item}.md`;
        if (fs.existsSync(path.join(itemPath, mdFile))) {
          if (processTheme(itemPath, mdFile)) themesFound++;
        }
      }
    }
    console.log(`Compiled ${themesFound} themes in ${path.relative(process.cwd(), rootDir) || "."}.`);
  }
}

main();
