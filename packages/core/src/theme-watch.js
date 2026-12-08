/**
 * Vite dev plugin that watches canonical `<theme>.md` (`type: theme`) files
 * discovered from loaded Standard module stylesheets and recompiles them on save.
 *
 * - Zero framework bleed: discovers theme folders solely from loaded module styles.
 * - Uses `@stnd/themes/_scripts/build.js` when present and matching the theme
 *   (regenerating `.scss`, `index.module.js`, target configs, and local vault sync).
 * - Falls back to pure-JS compilation via `@stnd/utils/theme-markdown` for
 *   app-local `modules/<theme>/<theme>.md` files outside the monorepo theme package.
 */
import * as fs from "fs";
import * as path from "path";
import { execFile } from "child_process";
import { promisify } from "util";
import {
  parseThemeMarkdown,
  formatTokenCssValue,
} from "@stnd/utils/theme-markdown";

const execFileAsync = promisify(execFile);

function indentCssLines(css, indent = "  ") {
  return css
    .split("\n")
    .map((line) => (line.trim() ? `${indent}${line}` : ""))
    .join("\n");
}

function writeIfChanged(filePath, content) {
  if (fs.existsSync(filePath) && fs.readFileSync(filePath, "utf8") === content) {
    return false;
  }
  fs.writeFileSync(filePath, content, "utf8");
  return true;
}

/**
 * Find canonical `<name>.md` (`type: theme`) siblings for loaded `.scss` style paths.
 *
 * @param {string[]} styles
 * @returns {Array<{ name: string, mdPath: string, scssPath: string }>}
 */
export function discoverThemeMarkdownEntries(styles = []) {
  const seen = new Set();
  const entries = [];

  for (const stylePath of styles) {
    if (typeof stylePath !== "string" || !stylePath.endsWith(".scss")) continue;
    if (!path.isAbsolute(stylePath)) continue;

    const dir = path.dirname(stylePath);
    const name = path.basename(stylePath, ".scss");
    const mdPath = path.resolve(dir, `${name}.md`);
    if (seen.has(mdPath) || !fs.existsSync(mdPath)) continue;

    try {
      const raw = fs.readFileSync(mdPath, "utf8");
      const parsed = parseThemeMarkdown(raw, { fallbackId: name });
      if (String(parsed.meta?.type || "").trim().toLowerCase() !== "theme") {
        continue;
      }
      seen.add(mdPath);
      entries.push({ name, mdPath, scssPath: path.resolve(stylePath) });
    } catch {
      // Skip unreadable or non-theme markdown files.
    }
  }

  return entries;
}

/**
 * Pure-JS fallback compiler for standalone `<name>.md` -> `<name>.scss`.
 *
 * @param {string} mdPath
 * @param {string} scssPath
 * @returns {boolean} true if scssPath was written
 */
export function compileThemeMarkdownToScss(mdPath, scssPath) {
  const mdFile = path.basename(mdPath);
  const name = path.basename(mdPath, ".md");
  const raw = fs.readFileSync(mdPath, "utf8");
  const parsed = parseThemeMarkdown(raw, { fallbackId: name });

  const chunks = [`// AUTO-GENERATED from ${mdFile} — do not edit directly.`];
  if (parsed.scssImports.length > 0) {
    chunks.push('@use "sass:meta";');
  }

  const tokenEntries = Object.entries(parsed.tokens);
  if (tokenEntries.length > 0) {
    const decls = tokenEntries
      .map(([k, v]) => `  --${k}: ${formatTokenCssValue(k, v)};`)
      .join("\n");
    chunks.push(`${parsed.selector} {\n${decls}\n}`);
  }

  for (const imp of parsed.scssImports) {
    chunks.push(`@include meta.load-css(${JSON.stringify(imp)});`);
  }

  if (parsed.css) {
    chunks.push(`${parsed.selector} {\n${indentCssLines(parsed.css)}\n}`);
  }

  if (parsed.globalCss) {
    chunks.push(parsed.globalCss);
  }

  return writeIfChanged(scssPath, chunks.join("\n\n") + "\n");
}

/**
 * Returns true if `<name>.md` is newer than `<name>.scss` (or `.scss` is missing).
 *
 * @param {{ mdPath: string, scssPath: string }} entry
 */
export function isThemeScssStale(entry) {
  if (!fs.existsSync(entry.scssPath)) return true;
  try {
    return fs.statSync(entry.mdPath).mtimeMs > fs.statSync(entry.scssPath).mtimeMs;
  } catch {
    return false;
  }
}

/**
 * Rebuilds a single theme entry using `@stnd/themes/_scripts/build.js` if available
 * for that theme, falling back to pure-JS SCSS compilation for app-local themes.
 */
export async function rebuildThemeEntry(entry, { themesPkgDir, log } = {}) {
  const buildScript = themesPkgDir
    ? path.join(themesPkgDir, "_scripts", "build.js")
    : null;

  if (buildScript && fs.existsSync(buildScript)) {
    const themeRootDir = path.dirname(path.dirname(entry.mdPath));
    try {
      await execFileAsync(
        process.execPath,
        [buildScript, "--dir", themeRootDir, entry.name],
        { cwd: themesPkgDir },
      );
      log?.info?.(`[Themes] Rebuilt ${entry.name}.md`);
      return;
    } catch {
      // Theme may be app-local (outside @stnd/themes roots); fall through to pure JS.
    }
  }

  try {
    compileThemeMarkdownToScss(entry.mdPath, entry.scssPath);
    log?.info?.(`[Themes] Rebuilt ${entry.name}.md`);
  } catch (err) {
    log?.warn?.(`[Themes] Failed to rebuild ${entry.name}.md: ${err.message}`);
  }
}

/**
 * Vite dev plugin watching all loaded `<theme>.md` files.
 *
 * @param {{ styles?: string[], themesPkgDir?: string, log?: { info?: Function, warn?: Function, debug?: Function } }} options
 */
export function createThemeMarkdownWatchPlugin({
  styles = [],
  themesPkgDir,
  log,
} = {}) {
  return {
    name: "stnd-theme-markdown-watch",
    apply: "serve",
    configureServer(server) {
      const entries = discoverThemeMarkdownEntries(styles);
      if (entries.length === 0) return;

      const byMdPath = new Map(entries.map((e) => [e.mdPath, e]));
      const timers = new Map();

      for (const entry of entries) {
        server.watcher.add(entry.mdPath);
        if (isThemeScssStale(entry)) {
          void rebuildThemeEntry(entry, { themesPkgDir, log });
        }
      }

      log?.debug?.(
        `[Themes] Watching ${entries.length} canonical <theme>.md file(s)`,
      );

      server.watcher.on("change", (changedPath) => {
        const resolved = path.resolve(changedPath);
        const entry = byMdPath.get(resolved);
        if (!entry) return;

        clearTimeout(timers.get(resolved));
        timers.set(
          resolved,
          setTimeout(() => {
            timers.delete(resolved);
            void rebuildThemeEntry(entry, { themesPkgDir, log });
          }, 120),
        );
      });
    },
  };
}
