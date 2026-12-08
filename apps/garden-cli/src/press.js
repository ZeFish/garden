import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { Press } from "@stnd/press";
import { stampPublish } from "@stnd/modules/manual/engine";
import { renderManualPage } from "@stnd/modules/manual/render";
import {
  compileThemeMarkdownToCss,
  compileFrontmatterOverridesToCss,
  renderStandaloneHtml,
  buildStaticSiteFiles,
} from "@stnd/modules/manual/static-html";

const require = createRequire(import.meta.url);

const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  ".obsidian",
  ".astro",
  ".turbo",
  "dist",
]);

const ASSET_EXTS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".avif",
  ".gif",
  ".svg",
  ".pdf",
]);

function printUsage(commandName) {
  console.log(`
Usage:
  ${commandName} <file.md | dir> [options]

Options:
  -o, --out <path>           Output .html file (single note) or directory (default: ./dist)
  -t, --theme <name|path>    Theme name from @stnd/themes or path to a theme .md file
      --title <string>       Site title for directory builds
      --mode <auto|manual|garden>
                             Layout mode for directory builds (default: auto)
      --strict               Require \`publish: true\` frontmatter in directory builds
      --inline               Inline CSS into every HTML file (always on for single file)
      --no-search            Skip generating search-index.json in directory builds
      --config <path>        Path to a manual.json configuration file
`);
}

function parseArgs(args) {
  const opts = {
    input: null,
    out: null,
    theme: null,
    title: null,
    mode: "auto",
    strict: false,
    inline: false,
    search: true,
    config: null,
    help: false,
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "-h" || arg === "--help") {
      opts.help = true;
    } else if (arg === "-o" || arg === "--out") {
      opts.out = args[++i] || null;
    } else if (arg.startsWith("--out=")) {
      opts.out = arg.slice("--out=".length);
    } else if (arg === "-t" || arg === "--theme") {
      opts.theme = args[++i] || null;
    } else if (arg.startsWith("--theme=")) {
      opts.theme = arg.slice("--theme=".length);
    } else if (arg === "--title") {
      opts.title = args[++i] || null;
    } else if (arg.startsWith("--title=")) {
      opts.title = arg.slice("--title=".length);
    } else if (arg === "--mode") {
      opts.mode = args[++i] || "auto";
    } else if (arg.startsWith("--mode=")) {
      opts.mode = arg.slice("--mode=".length);
    } else if (arg === "--strict") {
      opts.strict = true;
    } else if (arg === "--inline") {
      opts.inline = true;
    } else if (arg === "--no-search") {
      opts.search = false;
    } else if (arg === "--config") {
      opts.config = args[++i] || null;
    } else if (arg.startsWith("--config=")) {
      opts.config = arg.slice("--config=".length);
    } else if (!arg.startsWith("-") && !opts.input) {
      opts.input = arg;
    }
  }

  return opts;
}

function loadStandardCss() {
  try {
    const cssPath = require.resolve("@stnd/styles/css");
    return fs.readFileSync(cssPath, "utf8");
  } catch {
    throw new Error(
      "Could not resolve compiled @stnd/styles/css. Run `pnpm --filter @stnd/styles build` first.",
    );
  }
}

function createThemeLoader() {
  const cache = new Map();
  let themesRoot = null;
  try {
    themesRoot = path.resolve(path.dirname(require.resolve("@stnd/themes")), "..");
  } catch {
    themesRoot = null;
  }

  return (themeNameOrPath) => {
    const raw = String(themeNameOrPath || "").trim();
    if (!raw) return "";
    const lower = raw.toLowerCase();
    if (lower === "standard" || lower === "default") return "";
    if (cache.has(raw)) return cache.get(raw);

    let css = "";
    const resolvedFile = path.resolve(raw);
    if (fs.existsSync(resolvedFile) && fs.statSync(resolvedFile).isFile()) {
      const md = fs.readFileSync(resolvedFile, "utf8");
      css = compileThemeMarkdownToCss(md);
    } else {
      const id = lower.replace(/[^a-z0-9-]/g, "");
      const themePath = themesRoot ? path.join(themesRoot, id, `${id}.md`) : null;
      if (themePath && fs.existsSync(themePath)) {
        const md = fs.readFileSync(themePath, "utf8");
        css = compileThemeMarkdownToCss(md, { themeId: id });
      } else {
        if (id !== "garden") {
          console.warn(`[press] Unknown theme "${raw}", falling back to standard.`);
        }
        css = "";
      }
    }
    cache.set(raw, css);
    return css;
  };
}

function walkDirectory(rootDir, outDirAbs) {
  const mdFiles = [];
  const assetFiles = [];

  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (outDirAbs && (full === outDirAbs || full.startsWith(outDirAbs + path.sep))) {
        continue;
      }
      if (entry.isDirectory()) {
        if (
          SKIP_DIRS.has(entry.name) ||
          entry.name.startsWith(".") ||
          entry.name.startsWith("_")
        ) {
          continue;
        }
        walk(full);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (ext === ".md") {
          mdFiles.push(full);
        } else if (ASSET_EXTS.has(ext)) {
          assetFiles.push(full);
        }
      }
    }
  }

  walk(rootDir);
  return { mdFiles, assetFiles };
}

function slugFromRelativePath(relPosix, frontmatter = {}) {
  if (typeof frontmatter.permalink === "string" && frontmatter.permalink.trim()) {
    return frontmatter.permalink.trim().replace(/^\/+|\/+$/g, "");
  }
  const noExt = relPosix.replace(/\.md$/i, "").replace(/\/index$/i, "");
  return noExt || "index";
}

/**
 * Compile a single Markdown file or an entire folder into offline static HTML.
 *
 * @param {string[]} args
 * @param {{ commandName?: string }} [options]
 */
export async function runPress(args = [], { commandName = "stnd press" } = {}) {
  const opts = parseArgs(args);
  if (opts.help || !opts.input) {
    printUsage(commandName);
    if (!opts.input && !opts.help) process.exit(1);
    return;
  }

  const inputAbs = path.resolve(opts.input);
  if (!fs.existsSync(inputAbs)) {
    console.error(`Input not found: ${opts.input}`);
    process.exit(1);
  }

  const startedAt = Date.now();
  const standardCss = loadStandardCss();
  const loadThemeCss = createThemeLoader();
  const stat = fs.statSync(inputAbs);

  // ── Mode 1: Single Markdown file → Standalone HTML ─────────────────────────
  if (stat.isFile()) {
    const raw = fs.readFileSync(inputAbs, "utf8");
    const rendered = await renderManualPage(raw, { stripH1: true });
    const fallbackTitle = path.basename(inputAbs, path.extname(inputAbs));
    const title = opts.title || rendered.title || fallbackTitle;
    const theme = opts.theme || rendered.frontmatter.theme || "standard";
    const themeCss = loadThemeCss(theme);
    const noteCss = compileFrontmatterOverridesToCss(rendered.frontmatter);

    const html = renderStandaloneHtml({
      title,
      description: rendered.description,
      html: rendered.html,
      theme,
      standardCss,
      themeCss,
      noteCss,
      headings: rendered.headings,
      showToc: rendered.headings.length >= 2,
    });

    const outPath = opts.out
      ? path.resolve(opts.out)
      : inputAbs.replace(/\.md$/i, "") + ".html";
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, html, "utf8");

    const kb = (Buffer.byteLength(html, "utf8") / 1024).toFixed(1);
    console.log(
      `Built ${path.relative(process.cwd(), outPath)} (${kb} KB, ${Date.now() - startedAt} ms)`,
    );
    return;
  }

  // ── Mode 2: Directory → Complete offline HTML garden / manual ──────────────
  if (!stat.isDirectory()) {
    console.error(`Unsupported input path: ${opts.input}`);
    process.exit(1);
  }

  const outDirAbs = path.resolve(opts.out || path.join(process.cwd(), "dist"));

  let config = {};
  const configPath = opts.config
    ? path.resolve(opts.config)
    : path.join(inputAbs, "manual.json");
  if (fs.existsSync(configPath) && fs.statSync(configPath).isFile()) {
    config = JSON.parse(fs.readFileSync(configPath, "utf8"));
  }

  const { mdFiles, assetFiles } = walkDirectory(inputAbs, outDirAbs);
  const pages = mdFiles.map((filePath) => {
    const raw = fs.readFileSync(filePath, "utf8");
    const relPosix = path.relative(inputAbs, filePath).split(path.sep).join("/");
    const initial = new Press(raw, { filepath: relPosix });
    const slug = slugFromRelativePath(relPosix, initial.frontmatter);
    return new Press(raw, { filepath: relPosix, slug });
  });
  stampPublish(pages, { requirePublish: opts.strict });

  const defaultTheme = opts.theme || config.theme || "documentation";
  const siteTitle = opts.title || config.title || path.basename(inputAbs);
  const siteFiles = await buildStaticSiteFiles(pages, {
    title: siteTitle,
    description: config.description || "",
    theme: defaultTheme,
    standardCss,
    themeCss: loadThemeCss(defaultTheme),
    resolveThemeCss: loadThemeCss,
    chapters: Array.isArray(config.chapters) ? config.chapters : null,
    mode: opts.mode,
    inlineCss: opts.inline,
    includeSearch: opts.search,
  });

  fs.mkdirSync(outDirAbs, { recursive: true });
  for (const [relFile, content] of siteFiles.entries()) {
    const dest = path.join(outDirAbs, relFile);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, content, "utf8");
  }

  for (const assetAbs of assetFiles) {
    const relAsset = path.relative(inputAbs, assetAbs);
    const dest = path.join(outDirAbs, relAsset);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(assetAbs, dest);
  }

  const pageCount = pages.filter((p) => p.routed !== false).length;
  console.log(
    `Built ${pageCount} page(s) and ${assetFiles.length} asset(s) → ${path.relative(process.cwd(), outDirAbs)} (${Date.now() - startedAt} ms)`,
  );
}
