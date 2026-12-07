"use strict";

const obsidian_1 = require("obsidian");
const { KNOWN_TOKENS, FONT_TOKENS } = require("../../constants");
const { compileThemeNoteToObsidianCss } = require("@stnd/utils/theme-markdown");
const { mapWebSelectorsToObsidian } = require("@stnd/utils/selector-map");
// Curated theme token blocks ({ name: "[data-stnd-theme=…]{…}" }), bundled into
// main.js by build.js. Only the active theme's block is injected at runtime, so
// the style engine never parses unused [data-stnd-theme] blocks.
const THEMES = require("../../themes.generated.js");
const FONTS = require("../../fonts.generated.js");
const THEME_CACHE_MARKER = "/* stnd-theme-v2 */";

const FONTS_CSS = typeof FONTS === "string" ? FONTS : FONTS?.css || "";
const BUNDLED_FONT_PACKAGES = new Set(
  Array.isArray(FONTS?.packages) ? FONTS.packages : [],
);
const BUNDLED_FONT_FILES =
  (FONTS && typeof FONTS === "object" && FONTS.files) || {};
const REMOTE_FONTS_ORIGINS = ["https://standard.garden", "https://stnd.build"];

const NORMALIZED_THEMES = Object.fromEntries(
  Object.entries(THEMES).map(([k, v]) => [
    k,
    v.replace(/\[data-theme="/g, 'body.stnd-adapter[data-stnd-theme="'),
  ]),
);

// Helper to bundle and load common PrismJS languages since Obsidian bundles a bare-minimum Prism instance
function loadCommonPrismLanguages(Prism) {
  const oldPrism = window.Prism;
  window.Prism = Prism;
  try {
    if (!Prism.languages.css) {
      require("prismjs/components/prism-css");
    }
    if (!Prism.languages.typescript) {
      require("prismjs/components/prism-typescript");
    }
    if (!Prism.languages.json) {
      require("prismjs/components/prism-json");
    }
    if (!Prism.languages.yaml) {
      require("prismjs/components/prism-yaml");
    }
    if (!Prism.languages.bash) {
      require("prismjs/components/prism-bash");
    }
  } catch (e) {
    console.error("[Standard] Failed to load bundled Prism languages:", e);
  } finally {
    if (oldPrism) window.Prism = oldPrism;
  }
}

const { applyLeafThemes, syncPopoutWindow } = require("./scope-utils");

class DesignSystemFeature {
  constructor(app, plugin) {
    this.app = app;
    this.plugin = plugin;

    this.appliedClasses = new Set();
    this.appliedSnippetViewClasses = new Set();
    this.hasAppliedStartupSnapshot = false;
    this.stndFrontmatterElement = null;
    this.stndThemeElement = null;
    this.lastAppliedCustomCss = "";
    this.lastAppliedThemeSnippetCss = "";
    this.lastAppliedThemePath = "";
    this.lastAppliedThemeMtime = 0;
    this.frontmatterUpdateTimeout = null;
    this.snapshotSaveTimeout = null;
    this.workspaceReadyTimeout = null;
    this._popoutDocs = new Set();
    this.vaultFontsTimeout = null;
    this.startupRetryCount = 0;
    this.themeCache = {};
    this.vaultFontsCss = "";
    this.fontFilesSignature = "";
    this.fontFileCache = {};
    this.isScanningVaultFonts = false;
    this.isHydratingBundledFonts = false;
    this.resolvedBundledFontsCss = null;
    this.themeNoteIndex = null;
    this.fontNoteIndex = null;
    this.resizeTimer = null;
    if (typeof window !== "undefined" && this.plugin?.registerDomEvent) {
      this.plugin.registerDomEvent(
        window,
        "resize",
        () => {
          document.documentElement.classList.add("is-resizing");
          clearTimeout(this.resizeTimer);
          this.resizeTimer = setTimeout(() => {
            document.documentElement.classList.remove("is-resizing");
          }, 120);
        },
        { passive: true },
      );
    }
  }

  getPluginDir() {
    return (
      this.plugin.manifest?.dir ||
      `${this.app.vault.configDir}/plugins/${this.plugin.manifest.id}`
    );
  }

  async ensureBundledFontBinaries() {
    if (this.isHydratingBundledFonts) return;
    const entries = Object.entries(BUNDLED_FONT_FILES);
    if (entries.length === 0) return;

    this.isHydratingBundledFonts = true;
    try {
      const fontDir = `${this.getPluginDir()}/fonts`;
      const adapter = this.app.vault.adapter;
      if (!(await adapter.exists(fontDir))) {
        await adapter.mkdir(fontDir);
      }

      const missingByPkg = new Map();
      for (const [fileName, info] of entries) {
        if (!(await adapter.exists(`${fontDir}/${fileName}`))) {
          if (!missingByPkg.has(info.pkg)) missingByPkg.set(info.pkg, []);
          missingByPkg.get(info.pkg).push([fileName, info]);
        }
      }

      if (missingByPkg.size === 0) return;

      // 1. Try hydrating from vault `packages/fonts/<pkg>/README.md` notes first (Mac & Mobile with Utopie)
      const mdFiles = this.app.vault.getMarkdownFiles();
      const codeBlockRegex = /```css\b.*?\n([\s\S]*?)```/gi;
      let hydratedCount = 0;

      for (const [pkg, pkgEntries] of missingByPkg.entries()) {
        const readmeNote = mdFiles.find((f) => {
          const norm = f.path.replace(/\\/g, "/");
          return (
            norm === `packages/fonts/${pkg}/README.md` ||
            norm.endsWith(`/packages/fonts/${pkg}/README.md`)
          );
        });

        if (readmeNote) {
          try {
            const content = await this.app.vault.cachedRead(readmeNote);
            const rawCss = [...content.matchAll(codeBlockRegex)]
              .map((m) => m[1].trim())
              .filter(Boolean)
              .join("\n\n");
            if (rawCss) {
              await this.offloadFonts(rawCss);
              hydratedCount += pkgEntries.length;
            }
          } catch (e) {
            console.warn(
              `[Standard] Failed to hydrate bundled font package "${pkg}" from vault:`,
              e,
            );
          }
        }
      }

      // 2. For any still-missing files (new external user without Utopie in vault), fetch once from Standard edge & cache locally
      for (const [, pkgEntries] of missingByPkg.entries()) {
        for (const [fileName, info] of pkgEntries) {
          const targetPath = `${fontDir}/${fileName}`;
          if (await adapter.exists(targetPath) || !info.remoteAsset) continue;
          const encodedAsset = encodeURIComponent(info.remoteAsset);
          for (const origin of REMOTE_FONTS_ORIGINS) {
            try {
              const url = `${origin}/_astro/${encodedAsset}`;
              const response = await obsidian_1.requestUrl({
                url,
                method: "GET",
              });
              if (
                response?.arrayBuffer &&
                response.arrayBuffer.byteLength > 0
              ) {
                await adapter.writeBinary(targetPath, response.arrayBuffer);
                hydratedCount++;
                break;
              }
            } catch (e) {
              // Try next origin
            }
          }
        }
      }

      if (hydratedCount > 0) {
        this.resolvedBundledFontsCss = null;
        this.ensureFontsElement();
      }
    } finally {
      this.isHydratingBundledFonts = false;
    }
  }

  decodeBase64ToArrayBuffer(base64) {
    if (typeof obsidian_1.base64ToArrayBuffer === "function") {
      return obsidian_1.base64ToArrayBuffer(base64);
    }
    if (typeof Buffer !== "undefined") {
      const binary = Buffer.from(base64, "base64");
      return binary.buffer.slice(
        binary.byteOffset,
        binary.byteOffset + binary.byteLength,
      );
    }
    const raw = window.atob(base64);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) {
      bytes[i] = raw.charCodeAt(i);
    }
    return bytes.buffer;
  }

  resolveFontPlaceholders(css) {
    if (!css || !css.includes("STND_FONT_URL:")) return css || "";
    const fontDir = `${this.getPluginDir()}/fonts`;
    const adapter = this.app.vault.adapter;
    return css.replace(/STND_FONT_URL:([^")]+)/g, (match, fileName) => {
      return adapter.getResourcePath(`${fontDir}/${fileName}`);
    });
  }

  hashString(str) {
    let h1 = 0xdeadbeef ^ str.length;
    let h2 = 0x41c6ce57 ^ str.length;
    for (let i = 0, ch; i < str.length; i++) {
      ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 =
      Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
      Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 =
      Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
      Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }

  async offloadFonts(css) {
    if (!css || !css.includes(";base64,")) return css || "";

    const fontRegex = /url\(\s*['"]?data:([^"')]+)['"]?\s*\)/gi;
    const matches = [...css.matchAll(fontRegex)];
    if (matches.length === 0) return css;

    const fontDir = `${this.getPluginDir()}/fonts`;
    const adapter = this.app.vault.adapter;
    try {
      if (!(await adapter.exists(fontDir))) {
        await adapter.mkdir(fontDir);
      }
    } catch (e) {
      console.warn("[Standard] Could not create fonts cache directory:", e);
      return css;
    }

    const replacements = new Map();
    let count = 0;

    for (const m of matches) {
      const fullMatch = m[0];
      if (replacements.has(fullMatch)) continue;

      const dataUri = m[1];
      if (!dataUri.includes(";base64,")) continue;

      const [mimePart, rawBase64] = dataUri.split(";base64,");
      if (!rawBase64) continue;

      const base64 = rawBase64.replace(/\s+/g, "");
      const mime = (mimePart || "").toLowerCase();
      let ext = "woff2";
      if (mime.includes("ttf") || mime.includes("truetype")) ext = "ttf";
      else if (mime.includes("otf") || mime.includes("opentype")) ext = "otf";
      else if (mime.includes("woff") && !mime.includes("woff2")) ext = "woff";

      const hash = this.hashString(base64);
      const fileName = `font-${hash}.${ext}`;
      const filePath = `${fontDir}/${fileName}`;

      try {
        if (!(await adapter.exists(filePath))) {
          const arrayBuffer = this.decodeBase64ToArrayBuffer(base64);
          await adapter.writeBinary(filePath, arrayBuffer);
          count++;
          if (count % 5 === 0) {
            await new Promise((r) => setTimeout(r, 10));
          }
        }
        replacements.set(fullMatch, `url("STND_FONT_URL:${fileName}")`);
      } catch (e) {
        console.error("[Standard] Failed to offload base64 font:", e);
      }
    }

    let finalCss = css;
    for (const [target, replacement] of replacements.entries()) {
      finalCss = finalCss.split(target).join(replacement);
    }
    return finalCss;
  }

  isBundledFontNote(filePath) {
    const normalized = String(filePath || "").replace(/\\/g, "/");
    const match = normalized.match(/(?:^|\/)packages\/fonts\/([^/]+)\//);
    if (!match) return false;
    return BUNDLED_FONT_PACKAGES.has(match[1]);
  }

  isBundledThemeNote(filePath) {
    const normalized = String(filePath || "").replace(/\\/g, "/");
    return (
      normalized.includes("/packages/themes/") ||
      normalized.startsWith("packages/themes/")
    );
  }

  buildFontNoteIndex() {
    const map = new Map();
    const files = this.app.vault.getMarkdownFiles();
    for (const file of files) {
      const cache = this.app.metadataCache.getFileCache(file);
      const fm = cache?.frontmatter;
      const isFontType = fm && String(fm.type || "").trim().toLowerCase() === "font";
      const isFontPath = file.path.toLowerCase().includes("/fonts/") && !this.isBundledFontNote(file.path);
      if (!isFontType && !isFontPath) continue;

      const keys = new Set();
      if (fm?.font) keys.add(String(fm.font).trim());
      if (fm?.family) keys.add(String(fm.family).trim());
      if (fm?.name) keys.add(String(fm.name).trim());
      if (fm?.title) keys.add(String(fm.title).trim());
      if (Array.isArray(fm?.aliases)) {
        fm.aliases.forEach((a) => a && keys.add(String(a).trim()));
      }

      const h1 = cache?.headings?.find((h) => h.level === 1)?.heading;
      if (h1) keys.add(h1.trim());

      if (file.basename && file.basename !== "README") {
        keys.add(file.basename.trim());
      }
      if (file.parent?.name) {
        keys.add(file.parent.name.trim());
      }

      for (const k of keys) {
        const id = k.toLowerCase();
        const slug = id.replace(/[\s_]+/g, "-");
        const compact = id.replace(/[\s_-]+/g, "");
        if (id && !map.has(id)) map.set(id, file);
        if (slug && !map.has(slug)) map.set(slug, file);
        if (compact && !map.has(compact)) map.set(compact, file);
      }
    }
    if (map.size > 0) {
      this.fontNoteIndex = map;
    }
    return map;
  }

  invalidateFontNoteIndex() {
    this.fontNoteIndex = null;
  }

  findFontNote(fontName) {
    if (!fontName) return null;
    const clean = String(fontName).trim().replace(/^['"]|['"]$/g, "");
    const target = clean.toLowerCase();
    const slug = target.replace(/[\s_]+/g, "-");
    const compact = target.replace(/[\s_-]+/g, "");

    const index = this.fontNoteIndex || this.buildFontNoteIndex();
    const indexed = index.get(target) || index.get(slug) || index.get(compact);
    if (indexed) return indexed;

    const linked = this.app.metadataCache.getFirstLinkpathDest(clean, "");
    if (linked && this.isFontNote(linked)) return linked;

    // Fast path-based fallback for cold mobile startup (before metadataCache is warm)
    const files = this.app.vault.getMarkdownFiles();
    for (const f of files) {
      const p = f.path.toLowerCase();
      if (
        p.includes(`/${target}/`) ||
        p.includes(`/${slug}/`) ||
        p.includes(`/${compact}/`) ||
        f.basename.toLowerCase() === target ||
        (f.parent && f.parent.name.toLowerCase() === target)
      ) {
        return f;
      }
    }

    return null;
  }

  async registerFontBinary(family, arrayBuffer, descriptors = {}) {
    try {
      if (typeof FontFace !== "undefined" && typeof document.fonts !== "undefined") {
        const ff = new FontFace(family, arrayBuffer, descriptors);
        await ff.load();
        document.fonts.add(ff);
        return true;
      }
    } catch (e) {
      console.warn(`[Standard] Native FontFace load error for "${family}":`, e);
    }
    return false;
  }

  async hydrateFontNote(note, fontName) {
    if (!note) return false;
    const fontDir = `${this.getPluginDir()}/fonts`;
    const adapter = this.app.vault.adapter;
    try {
      const content = await this.app.vault.read(note);
      const codeBlockRegex = /```css\b.*?\n([\s\S]*?)```/gi;
      const rawCss = [...content.matchAll(codeBlockRegex)]
        .map((m) => m[1].trim())
        .filter(Boolean)
        .join("\n\n");
      if (!rawCss) return false;

      // Extract each @font-face block to load into native FontFaceSet (bulletproof on iOS mobile)
      const rawBlocks = rawCss.split("@font-face");
      for (const block of rawBlocks) {
        const openIdx = block.indexOf("{");
        const closeIdx = block.indexOf("}", openIdx);
        if (openIdx === -1 || closeIdx === -1) continue;
        const body = block.slice(openIdx + 1, closeIdx);

        const familyMatch = body.match(/font-family:\s*['"]?([^'";]+)['"]?/i);
        const weightMatch = body.match(/font-weight:\s*([^;]+);/i);
        const styleMatch = body.match(/font-style:\s*([^;]+);/i);

        const dataIdx = body.indexOf("data:");
        if (familyMatch && dataIdx !== -1) {
          const dataSlice = body.slice(dataIdx);
          const endQuote = dataSlice.search(/['"\)]/);
          const dataUri = endQuote !== -1 ? dataSlice.slice(0, endQuote) : dataSlice;
          if (dataUri.includes(";base64,")) {
            const [, rawBase64] = dataUri.split(";base64,");
            const base64 = (rawBase64 || "").replace(/\s+/g, "");
            if (base64) {
              const family = familyMatch[1].trim();
              const ab = this.decodeBase64ToArrayBuffer(base64);
              const descriptors = {};
              if (weightMatch) descriptors.weight = weightMatch[1].trim();
              if (styleMatch) descriptors.style = styleMatch[1].trim();

              await this.registerFontBinary(family, ab, descriptors);
            }
          }
        }
      }

      // Also offload to disk for CSS fallback
      const processedCss = await this.offloadFonts(rawCss);
      const stamp = `${note.stat?.mtime || 0}:${note.stat?.size || 0}`;
      this.fontFileCache[note.path] = { stamp, css: processedCss };
      if (!this.vaultFontsCss.includes(processedCss)) {
        this.vaultFontsCss = [this.vaultFontsCss, processedCss].filter(Boolean).join("\n\n");
      }
      this.ensureFontsElement();
      await this.saveFontCacheToFile();
      return true;
    } catch (e) {
      console.warn(`[Standard] Failed to hydrate font note "${fontName}":`, e);
      return false;
    }
  }

  async ensureThemeFonts(theme, css) {
    if (!theme) return;
    const fontNames = new Set();
    const fontVarRegex =
      /--(?:font-text|font-header|font-monospace|font-interface)\s*:\s*([^;]+);/g;
    const matches = [...(css || "").matchAll(fontVarRegex)];
    for (const m of matches) {
      const raw = m[1].trim();
      const parts = raw
        .split(",")
        .map((p) => p.trim().replace(/^['"]|['"]$/g, ""));
      for (const p of parts) {
        if (
          p &&
          !p.startsWith("var(") &&
          !p.startsWith("-apple-") &&
          !["sans-serif", "serif", "monospace", "system-ui"].includes(p)
        ) {
          fontNames.add(p);
        }
      }
    }

    if (fontNames.size === 0) return;

    for (const fontName of fontNames) {
      const isLoaded =
        typeof document.fonts !== "undefined" &&
        document.fonts.check(`16px "${fontName}"`);
      if (isLoaded) continue;

      const note = this.findFontNote(fontName);
      if (note) {
        await this.hydrateFontNote(note, fontName);
      }
    }
  }

  isFontNote(file) {
    if (!file || file.extension !== "md") return false;
    if (file.path.includes("node_modules") || file.path.startsWith(".")) return false;
    if (this.isBundledFontNote(file.path)) return false;
    const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
    if (fm && String(fm.type || "").trim().toLowerCase() === "font") return true;
    const p = file.path.toLowerCase();
    if (p.includes("/fonts/") && (file.name === "README.md" || p.endsWith(".md"))) {
      return true;
    }
    return false;
  }

  isThemeNote(file) {
    if (!file || file.extension !== "md") return false;
    if (file.path.includes("node_modules") || file.path.startsWith(".")) return false;
    const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
    if (!fm) return false;
    return String(fm.type || "").trim().toLowerCase() === "theme";
  }

  buildThemeNoteIndex() {
    const map = new Map();
    const files = this.app.vault.getMarkdownFiles();
    for (const file of files) {
      const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
      if (!fm || String(fm.type || "").trim().toLowerCase() !== "theme")
        continue;
      const rawId =
        fm.theme != null && String(fm.theme).trim()
          ? String(fm.theme).trim()
          : fm.id != null && String(fm.id).trim()
            ? String(fm.id).trim()
            : file.basename.trim();
      const id = rawId.toLowerCase();
      if (!id) continue;

      const existing = map.get(id);
      if (!existing || this.isBundledThemeNote(existing.path)) {
        map.set(id, file);
      }
    }
    this.themeNoteIndex = map;
    return map;
  }

  invalidateThemeNoteIndex() {
    this.themeNoteIndex = null;
    this.fontNoteIndex = null;
    this.resizeTimer = null;
    if (typeof window !== "undefined" && this.plugin?.registerDomEvent) {
      this.plugin.registerDomEvent(
        window,
        "resize",
        () => {
          document.documentElement.classList.add("is-resizing");
          clearTimeout(this.resizeTimer);
          this.resizeTimer = setTimeout(() => {
            document.documentElement.classList.remove("is-resizing");
          }, 120);
        },
        { passive: true },
      );
    }
  }

  findThemeNote(themeName) {
    if (!themeName) return null;
    const target = String(themeName).trim().toLowerCase();
    const index = this.themeNoteIndex || this.buildThemeNoteIndex();
    const indexed = index.get(target);
    if (indexed) return indexed;

    const linked = this.app.metadataCache.getFirstLinkpathDest(themeName, "");
    if (linked && this.isThemeNote(linked)) {
      return linked;
    }
    return null;
  }

  getAvailableThemes() {
    const map = new Map();

    for (const key of Object.keys(THEMES)) {
      const id = key.trim().toLowerCase();
      map.set(id, {
        id,
        name: id.charAt(0).toUpperCase() + id.slice(1),
        source: "standard",
      });
    }

    const index = this.themeNoteIndex || this.buildThemeNoteIndex();
    for (const [id, file] of index.entries()) {
      if (!map.has(id)) {
        map.set(id, {
          id,
          name: id.charAt(0).toUpperCase() + id.slice(1),
          source: "vault",
          path: file.path,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => a.id.localeCompare(b.id));
  }

  /**
   * Resolve the effective theme for a note: theme notes (`type: theme`) preview
   * themselves; otherwise explicit frontmatter `theme:` wins; notes with custom
   * design tokens and no explicit `theme:` start from un-themed Layer 0.
   */
  resolveTheme(frontmatter, activeFile = null) {
    if (
      frontmatter &&
      String(frontmatter.type || "").trim().toLowerCase() === "theme"
    ) {
      const selfId =
        frontmatter.theme != null && String(frontmatter.theme).trim()
          ? String(frontmatter.theme).trim()
          : frontmatter.id != null && String(frontmatter.id).trim()
            ? String(frontmatter.id).trim()
            : activeFile?.basename || this.app.workspace.getActiveFile()?.basename || "";
      return String(selfId).trim().toLowerCase();
    }
    const explicit =
      frontmatter && frontmatter.theme != null
        ? String(frontmatter.theme).trim().toLowerCase()
        : "";
    if (explicit === "default" || explicit === "standard") return "";
    if (explicit) return explicit;
    const hasCustomTokens =
      frontmatter && Object.keys(frontmatter).some((key) => KNOWN_TOKENS.has(key));
    if (hasCustomTokens) return "";
    return this.plugin.settings.defaultTheme
      ? String(this.plugin.settings.defaultTheme).trim().toLowerCase()
      : "";
  }

  getCurrentThemeInfo() {
    const activeFile = this.app.workspace.getActiveFile();
    const frontmatter = activeFile
      ? this.app.metadataCache.getFileCache(activeFile)?.frontmatter ?? null
      : null;
    const theme = this.resolveTheme(frontmatter, activeFile);
    const themeNote = theme ? this.findThemeNote(theme) : null;
    return { activeFile, themeNote };
  }

  shouldRefreshForChangedFile(file) {
    if (!file) return true;
    const { activeFile, themeNote } = this.getCurrentThemeInfo();
    if (activeFile && file.path === activeFile.path) return true;
    if (themeNote && file.path === themeNote.path) return true;
    if (this.isThemeNote(file)) return true;
    return false;
  }

  scheduleVaultFontsRescan(delay = 250) {
    if (this.vaultFontsTimeout) clearTimeout(this.vaultFontsTimeout);
    this.vaultFontsTimeout = setTimeout(() => {
      this.scanVaultFonts();
    }, delay);
  }

  async load() {
    await Promise.all([
      this.loadThemeCacheFromFile(),
      this.loadFontCacheFromFile(),
    ]);
    this.ensureThemeElement();
    this.ensureFontsElement();

    // ─── Syntax highlighting post-processor ──────────────────────────────────
    this.plugin.registerMarkdownPostProcessor(async (el) => {
      const codes = el.querySelectorAll(
        'pre > code[class*="language-"]:not(.is-highlighted)',
      );
      if (!codes.length) return;
      let Prism;
      try {
        Prism = await obsidian_1.loadPrism();
      } catch (e) {
        return;
      }
      if (!Prism || typeof Prism.highlight !== "function") return;
      loadCommonPrismLanguages(Prism);
      codes.forEach((code) => {
        if (code.querySelector(".token")) {
          code.classList.add("is-highlighted");
          return;
        }
        const match = code.className.match(/language-(\S+)/);
        if (!match) return;
        const grammar = Prism.languages[match[1]];
        if (grammar) {
          try {
            code.innerHTML = Prism.highlight(code.textContent, grammar, match[1]);
            code.classList.add("is-highlighted");
          } catch (e) {
          }
        }
      });
    });

    this.plugin.registerEvent(
      this.app.workspace.on("active-leaf-change", () => {
        this.updateBodyClasses();
        this.updateModeClasses();
      }),
    );
    this.plugin.registerEvent(
      this.app.metadataCache.on("changed", (file) => {
        if (this.isThemeNote(file)) {
          this.invalidateThemeNoteIndex();
        }
        if (this.isFontNote(file) || (file && this.fontFileCache[file.path])) {
          this.invalidateFontNoteIndex();
          this.scheduleVaultFontsRescan();
        }
        if (!this.shouldRefreshForChangedFile(file)) return;
        clearTimeout(this.frontmatterUpdateTimeout);
        this.frontmatterUpdateTimeout = setTimeout(() => {
          this.updateBodyClasses(true);
        }, 50);
      }),
    );
    this.plugin.registerEvent(
      this.app.vault.on("delete", (file) => {
        this.invalidateThemeNoteIndex();
        this.invalidateFontNoteIndex();
        if (file && this.fontFileCache[file.path]) {
          this.scheduleVaultFontsRescan();
        }
      }),
    );
    this.plugin.registerEvent(
      this.app.vault.on("rename", (file, oldPath) => {
        this.invalidateThemeNoteIndex();
        this.invalidateFontNoteIndex();
        if (
          this.isFontNote(file) ||
          (oldPath && this.fontFileCache[oldPath])
        ) {
          this.scheduleVaultFontsRescan();
        }
      }),
    );
    this.plugin.registerEvent(
      this.app.workspace.on("layout-change", () => {
        if (this._modeClassesTimeout) clearTimeout(this._modeClassesTimeout);
        this._modeClassesTimeout = setTimeout(() => {
          this.updateModeClasses();
          this.syncScopedThemes();
        }, 200);
      }),
    );
    this.plugin.registerEvent(
      this.app.workspace.on("window-open", (_win, windowObj) => {
        const popoutDoc = windowObj?.document;
        if (!popoutDoc) return;
        this._popoutDocs.add(popoutDoc);
        windowObj.addEventListener?.("unload", () => this._popoutDocs.delete(popoutDoc), { once: true });
        this.syncScopedThemes();
      }),
    );
    this.updateModeClasses();

    if (this.app?.workspace?.onLayoutReady) {
      this.app.workspace.onLayoutReady(() => {
        this.onWorkspaceReady();
      });
    } else {
      this.app.workspace.on("layout-ready", () => {
        this.onWorkspaceReady();
      });
    }
  }

  async unload() {
    if (this._modeClassesTimeout) clearTimeout(this._modeClassesTimeout);
    if (this.frontmatterUpdateTimeout)
      clearTimeout(this.frontmatterUpdateTimeout);
    if (this.workspaceReadyTimeout) clearTimeout(this.workspaceReadyTimeout);
    if (this.vaultFontsTimeout) clearTimeout(this.vaultFontsTimeout);
    if (this.snapshotSaveTimeout) clearTimeout(this.snapshotSaveTimeout);
    document.body.removeAttribute("data-stnd-theme");
    if (this.stndThemeElement) {
      this.stndThemeElement.remove();
    }
    this.cleanup();
    this.clearModeClasses();
  }

  onWorkspaceReady() {
    this.workspaceReadyTimeout = setTimeout(() => {
      this.updateBodyClasses();
      this.applyStartupSnapshotSynchronously();
      this.ensureBundledFontBinaries();
      this.scanVaultFonts();
    }, 50);

    // Mobile catch-up: metadataCache on iOS finishes indexing after 1-2 seconds
    setTimeout(() => {
      this.invalidateFontNoteIndex();
      this.invalidateThemeNoteIndex();
      this.scanVaultFonts();
      const { themeNote } = this.getCurrentThemeInfo();
      if (themeNote) {
        const themeId = (themeNote.basename || "").toLowerCase();
        this.ensureThemeFonts(themeId, this.lastAppliedThemeSnippetCss);
      }
    }, 2000);
  }

  // Single <style> for the entire theme: curated token block + theme note CSS.
  // Always re-appended to end of <head> so it sits before #stnd-frontmatter
  // in the cascade (frontmatter is the per-note escape hatch → last).
  ensureThemeElement() {
    let el = document.getElementById("stnd-theme");
    if (!el) {
      el = document.createElement("style");
      el.id = "stnd-theme";
      document.head.appendChild(el);
    }
    this.stndThemeElement = el;
  }

  ensureFontsElement() {
    let el = document.getElementById("stnd-fonts");
    if (!el) {
      el = document.createElement("style");
      el.id = "stnd-fonts";
      document.head.appendChild(el);
    }

    try {
      if (this.resolvedBundledFontsCss == null) {
        this.resolvedBundledFontsCss = this.resolveFontPlaceholders(FONTS_CSS);
      }
      const resolvedVaultFonts = this.resolveFontPlaceholders(
        this.vaultFontsCss,
      );
      const resolvedCss = [this.resolvedBundledFontsCss, resolvedVaultFonts]
        .filter(Boolean)
        .join("\n\n");

      if (el.textContent !== resolvedCss) {
        el.textContent = resolvedCss;
      }
    } catch (e) {
      console.warn("[Standard] Failed to load generated fonts:", e);
    }
  }

  async loadFontCacheFromFile() {
    const path = `${this.getPluginDir()}/cache-fonts.json`;
    try {
      if (await this.app.vault.adapter.exists(path)) {
        const json = await this.app.vault.adapter.read(path);
        const data = JSON.parse(json) || {};
        this.vaultFontsCss = data.vaultFontsCss || "";
        this.fontFilesSignature = data.fontFilesSignature || "";
        this.fontFileCache = data.fontFileCache || {};
      }
    } catch (e) {
      console.warn("[Standard] Failed to load font cache:", e);
    }
  }

  async saveFontCacheToFile() {
    const path = `${this.getPluginDir()}/cache-fonts.json`;
    try {
      await this.app.vault.adapter.write(
        path,
        JSON.stringify(
          {
            vaultFontsCss: this.vaultFontsCss,
            fontFilesSignature: this.fontFilesSignature,
            fontFileCache: this.fontFileCache,
          },
          null,
          2,
        ),
      );
    } catch (e) {
      console.warn("[Standard] Failed to save font cache:", e);
    }
  }

  async scanVaultFonts() {
    if (this.isScanningVaultFonts) return;
    this.isScanningVaultFonts = true;

    try {
      const files = this.app.vault
        .getMarkdownFiles()
        .filter((f) => this.isFontNote(f))
        .sort((a, b) => a.path.localeCompare(b.path));

      const signature = files
        .map((f) => `${f.path}:${f.stat?.mtime || 0}:${f.stat?.size || 0}`)
        .join("|");

      const fontDir = `${this.getPluginDir()}/fonts`;
      const adapter = this.app.vault.adapter;
      let allCachedFilesOnDisk = true;
      if (this.vaultFontsCss) {
        const refFiles = [
          ...this.vaultFontsCss.matchAll(/STND_FONT_URL:([^")]+)/g),
        ].map((x) => x[1]);
        if (refFiles.length > 0) {
          for (const rf of refFiles.slice(0, 5)) {
            if (!(await adapter.exists(`${fontDir}/${rf}`))) {
              allCachedFilesOnDisk = false;
              break;
            }
          }
        }
      }

      if (
        signature === this.fontFilesSignature &&
        allCachedFilesOnDisk &&
        (files.length === 0 ||
          (this.vaultFontsCss && !this.vaultFontsCss.includes(";base64,")))
      ) {
        return;
      }

      const nextFileCache = {};
      const cssBlocks = [];
      let cacheModified = signature !== this.fontFilesSignature;
      let newlyOffloadedNotes = 0;
      const codeBlockRegex = /```css\b.*?\n([\s\S]*?)```/gi;

      for (const file of files) {
        const stamp = `${file.stat?.mtime || 0}:${file.stat?.size || 0}`;
        const cachedEntry = this.fontFileCache[file.path];

        if (
          cachedEntry &&
          cachedEntry.stamp === stamp &&
          cachedEntry.css != null &&
          !cachedEntry.css.includes(";base64,")
        ) {
          const refFiles = [
            ...cachedEntry.css.matchAll(/STND_FONT_URL:([^")]+)/g),
          ].map((x) => x[1]);
          const allExist =
            refFiles.length > 0
              ? (
                  await Promise.all(
                    refFiles.map((rf) => adapter.exists(`${fontDir}/${rf}`)),
                  )
                ).every(Boolean)
              : true;
          if (allExist) {
            nextFileCache[file.path] = cachedEntry;
            if (cachedEntry.css) cssBlocks.push(cachedEntry.css);
            continue;
          }
        }

        try {
          const content = await this.app.vault.cachedRead(file);
          const rawCss = [...content.matchAll(codeBlockRegex)]
            .map((m) => m[1].trim())
            .filter(Boolean)
            .join("\n\n");

          const processedCss = rawCss ? await this.offloadFonts(rawCss) : "";
          nextFileCache[file.path] = { stamp, css: processedCss };
          if (processedCss) cssBlocks.push(processedCss);
          cacheModified = true;
          newlyOffloadedNotes++;

          if (newlyOffloadedNotes % 5 === 0) {
            this.vaultFontsCss = cssBlocks.join("\n\n");
            this.ensureFontsElement();
          }
        } catch (e) {
          console.warn(
            `[Standard] Failed to process font note "${file.path}":`,
            e,
          );
        }
      }

      this.fontFileCache = nextFileCache;
      this.fontFilesSignature = signature;
      this.vaultFontsCss = cssBlocks.join("\n\n");
      this.ensureFontsElement();

      if (cacheModified) {
        await this.saveFontCacheToFile();
      }
    } finally {
      this.isScanningVaultFonts = false;
    }
  }

  async clearCachesAndRebuild() {
    this.themeCache = {};
    this.lastAppliedThemeSnippetCss = "";
    this.lastAppliedThemePath = "";
    this.lastAppliedThemeMtime = 0;
    this.vaultFontsCss = "";
    this.fontFilesSignature = "";
    this.fontFileCache = {};
    this._lastBodyClassesKey = "";
    this.invalidateThemeNoteIndex();

    await Promise.all([
      this.saveThemeCacheToFile(),
      this.saveFontCacheToFile(),
    ]);
    await this.ensureBundledFontBinaries();
    await this.scanVaultFonts();
    await this.updateBodyClasses(true);
  }

  // Build the combined CSS: curated token block first, or full compiled theme
  // note CSS when a vault theme note (or live-edited bundled theme) is active.
  // Only touches textContent (never moves the element) to avoid style recalc flicker.
  applyThemeCss(theme, snippetCss) {
    if (!this.stndThemeElement) return;
    const resolvedSnippet = this.resolveFontPlaceholders(snippetCss);
    const isFullVaultTheme =
      Boolean(resolvedSnippet) &&
      resolvedSnippet.startsWith(THEME_CACHE_MARKER) &&
      Boolean(this.lastAppliedThemePath || (theme && this.themeCache[theme]));
    const tokenBlock = !isFullVaultTheme && theme ? NORMALIZED_THEMES[theme] || "" : "";
    const combined = [tokenBlock, resolvedSnippet].filter(Boolean).join("\n\n");
    if (this.stndThemeElement.textContent !== combined) {
      this.stndThemeElement.textContent = combined;
    }
  }

  async loadThemeCacheFromFile() {
    const path = `${this.getPluginDir()}/cache-themes.json`;
    try {
      if (await this.app.vault.adapter.exists(path)) {
        const json = await this.app.vault.adapter.read(path);
        this.themeCache = JSON.parse(json) || {};
      }
    } catch (e) {
      console.warn("[Standard] Failed to load theme cache:", e);
    }
  }

  async saveThemeCacheToFile() {
    const path = `${this.getPluginDir()}/cache-themes.json`;
    try {
      await this.app.vault.adapter.write(
        path,
        JSON.stringify(this.themeCache, null, 2),
      );
    } catch (e) {
      console.warn("[Standard] Failed to save theme cache:", e);
    }
  }

  createStyleElements() {
    // Create both elements in the correct cascade order (theme before frontmatter).
    // Once created, they are never moved — only their textContent changes.
    this.ensureThemeElement();

    let element = document.getElementById("stnd-frontmatter");
    if (!element) {
      element = document.createElement("style");
      element.id = "stnd-frontmatter";
      // Insert AFTER #stnd-theme so frontmatter always wins the cascade
      if (this.stndThemeElement && this.stndThemeElement.nextSibling) {
        document.head.insertBefore(element, this.stndThemeElement.nextSibling);
      } else {
        document.head.appendChild(element);
      }
    }
    this.stndFrontmatterElement = element;
  }

  cleanup() {
    clearTimeout(this.resizeTimer);
    document.documentElement.classList.remove("is-resizing");
    this.clearAllClasses();
    this.clearSnippetViewClasses();
    this.clearFrontmatterProperties();
    this.clearThemeSnippet();
    const fontsEl = document.getElementById("stnd-fonts");
    if (fontsEl) fontsEl.remove();
  }

  saveStartupSnapshot(classes, frontmatter) {
    clearTimeout(this.snapshotSaveTimeout);
    this.snapshotSaveTimeout = setTimeout(async () => {
      const theme =
        frontmatter && frontmatter.theme != null
          ? String(frontmatter.theme).trim()
          : "";

      const nextClasses = Array.from(classes).map((c) => c.replace("cssclass-", ""));
      const prev = this.plugin.settings?.startupSnapshot;
      if (
        prev &&
        prev.theme === theme &&
        prev.customCss === (this.lastAppliedCustomCss || "") &&
        Array.isArray(prev.cssClasses) &&
        prev.cssClasses.length === nextClasses.length &&
        prev.cssClasses.every((c, i) => c === nextClasses[i])
      ) {
        return;
      }

      this.plugin.settings.startupSnapshot = {
        cssClasses: nextClasses,
        theme: theme,
        customCss: this.lastAppliedCustomCss,
      };
      await this.plugin.saveSettings();
    }, 1000);
  }

  getStructuralClasses() {
    // Les bons réglages par défaut du Standard Design System imposés nativement
    return [
      "stnd-callouts",
      "stnd-better-highlights",
      "stnd-code-tweaks",
      "stnd-subdued-links",
      "stnd-clean-frontmatter",
      "stnd-text-trim",
      "stnd-base-tweaks",
      "stnd-clean-transclusions",
    ];
  }

  async updateBodyClasses(force = false, frontmatterOverride = null) {
    const activeFile = this.app.workspace.getActiveFile();
    const enabled = !!this.plugin.settings.enableDesignSystem;
    const defaultTheme = String(this.plugin.settings.defaultTheme || "")
      .trim()
      .toLowerCase();
    const activeKey = activeFile
      ? `${activeFile.path}:${activeFile.stat?.mtime || 0}:${enabled}:${defaultTheme}`
      : `__none__:${enabled}:${defaultTheme}`;
    if (!force && activeKey === this._lastBodyClassesKey) {
      return;
    }
    this._lastBodyClassesKey = activeKey;

    const newClasses = new Set();
    let frontmatter = null;

    if (this.plugin.settings.enableDesignSystem) {
      newClasses.add("stnd-adapter");
      this.getStructuralClasses().forEach(cls => newClasses.add(cls));
    }

    if (activeFile) {
      frontmatter =
        frontmatterOverride ??
        this.app.metadataCache.getFileCache(activeFile)?.frontmatter ??
        null;

      if (frontmatter) {
        const cssclasses = frontmatter.cssclasses || frontmatter.cssClasses;
        if (cssclasses) {
          const list = Array.isArray(cssclasses) ? cssclasses : [cssclasses];
          list.forEach((cls) => {
            if (typeof cls === "string" && cls.trim().length > 0) {
              newClasses.add("cssclass-" + cls.trim().replace(/\s+/g, "-"));
            }
          });
        }

        const publishKey =
          (this.plugin.settings.keyPrefix || "") +
          this.plugin.settings.publishKey;
        const pub = frontmatter[publishKey];
        const isPublished =
          pub === true ||
          pub === "true" ||
          pub === "public" ||
          pub === "unlisted" ||
          pub === "private";

        if (isPublished) {
          newClasses.add("stnd-note-published");

          const vis = String(frontmatter.visibility || pub || "")
            .toLowerCase()
            .trim();

          if (vis === "public") {
            newClasses.add("stnd-note-public");
          } else if (vis === "unlisted") {
            newClasses.add("stnd-note-unlisted");
          } else if (vis === "private") {
            newClasses.add("stnd-note-private");
          }
        }
      }
    }

    const bodyClassList = document.body.classList;

    this.appliedClasses.forEach((cls) => {
      if (!newClasses.has(cls)) {
        bodyClassList.remove(cls);
      }
    });

    newClasses.forEach((cls) => {
      if (!this.appliedClasses.has(cls)) {
        try {
          bodyClassList.add(cls);
        } catch (e) {
          if (e instanceof DOMException) {
            new obsidian_1.Notice(
              `Stnd: Invalid CSS class found: "${cls}". Check your frontmatter for classes with spaces or special characters.`,
            );
          } else {
            throw e;
          }
        }
      }
    });

    this.appliedClasses = newClasses;

    if (this.plugin.settings.enableDesignSystem) {
      if (!activeFile) {
        // No active file (empty workspace) — still apply defaultTheme so workspace matches
        await this.applyTheme(null);
      } else if (frontmatter) {
        this.applyFrontmatter(frontmatter);
        await this.applyTheme(frontmatter);
      } else {
        // File is active but frontmatter not resolved yet — apply theme with
        // empty string so curated tokens still load if data-stnd-theme is set
        await this.applyTheme(null);
      }
    } else {
      this.clearFrontmatterProperties();
      this.clearThemeSnippet();
      document.body.removeAttribute("data-stnd-theme");
      this.applyThemeCss(null, "");
    }

    this.saveStartupSnapshot(newClasses, frontmatter);
    this.syncScopedThemes();
  }

  syncScopedThemes() {
    const enabled = Boolean(this.plugin.settings?.enableDesignSystem);
    applyLeafThemes(
      this.app?.workspace,
      this.app?.metadataCache,
      (fm, file) => this.resolveTheme(fm, file),
      enabled,
    );
    const structural = this.getStructuralClasses ? this.getStructuralClasses() : [];
    for (const popoutDoc of this._popoutDocs) {
      syncPopoutWindow(popoutDoc, document, enabled, structural);
    }
  }

  // theme: frontmatter → data-stnd-theme on body + combined CSS injection.
  async applyTheme(frontmatter) {
    const activeFile = this.app.workspace.getActiveFile();
    const theme = this.resolveTheme(frontmatter, activeFile);

    if (theme) {
      document.body.setAttribute("data-stnd-theme", theme);
    } else {
      document.body.removeAttribute("data-stnd-theme");
    }

    if (!theme) {
      this.clearThemeSnippet();
      this.applyThemeCss(null, "");
      return;
    }

    const themeNote = this.findThemeNote(theme);
    const isBundled = Boolean(themeNote && this.isBundledThemeNote(themeNote.path));
    const isLiveBundledEdit = Boolean(
      themeNote && activeFile && activeFile.path === themeNote.path,
    );

    // Zero-latency cache injection (only for non-bundled / vault themes)
    const rawCachedCss = !isLiveBundledEdit && !isBundled ? this.themeCache[theme] : "";
    let cachedCss = "";
    if (rawCachedCss && rawCachedCss.startsWith(THEME_CACHE_MARKER)) {
      cachedCss = rawCachedCss;
      this.lastAppliedThemeSnippetCss = cachedCss;
      this.applyThemeCss(theme, cachedCss);
    } else {
      if (this.themeCache[theme] && !String(this.themeCache[theme]).startsWith(THEME_CACHE_MARKER)) {
        delete this.themeCache[theme];
      }
      if (this.lastAppliedThemeSnippetCss) {
        this.clearThemeSnippet();
      }
      // Still apply curated tokens immediately (bundled, no I/O)
      this.applyThemeCss(theme, "");
    }

    if (!themeNote || (THEMES[theme] && isBundled && !isLiveBundledEdit)) {
      if (!cachedCss) this.clearThemeSnippet();
      return;
    }

    if (
      this.lastAppliedThemePath === themeNote.path &&
      this.lastAppliedThemeMtime === themeNote.stat.mtime
    ) {
      if (this.lastAppliedThemeSnippetCss) {
        await this.ensureThemeFonts(theme, this.lastAppliedThemeSnippetCss);
      }
      return;
    }

    try {
      const content = await this.app.vault.read(themeNote);
      const themeFm =
        this.app.metadataCache.getFileCache(themeNote)?.frontmatter ?? undefined;
      const compiled = compileThemeNoteToObsidianCss(content, {
        themeId: theme,
        frontmatter: themeFm,
        mapSelectors: mapWebSelectorsToObsidian,
      });
      let allCss = compiled ? `${THEME_CACHE_MARKER}\n${compiled}` : "";

      allCss = await this.offloadFonts(allCss);

      await this.ensureThemeFonts(theme, allCss);

      if (allCss !== this.lastAppliedThemeSnippetCss) {
        this.lastAppliedThemeSnippetCss = allCss;
        this.lastAppliedThemePath = themeNote.path;
        this.lastAppliedThemeMtime = themeNote.stat.mtime;

        this.applyThemeCss(theme, allCss);

        if (!isBundled) {
          this.themeCache[theme] = allCss;
          const cachedThemes = Object.keys(this.themeCache);
          if (cachedThemes.length > 20) {
            delete this.themeCache[cachedThemes[0]];
          }
          await this.saveThemeCacheToFile();
        }
      } else {
        this.lastAppliedThemePath = themeNote.path;
        this.lastAppliedThemeMtime = themeNote.stat.mtime;
      }
    } catch (e) {
      console.error(
        `Standard: Error loading theme note "${themeNote.path}":`,
        e,
      );
      if (!cachedCss) this.clearThemeSnippet();
    }
  }

  clearThemeSnippet() {
    this.lastAppliedThemeSnippetCss = "";
    this.lastAppliedThemePath = "";
    this.lastAppliedThemeMtime = 0;
  }

  clearAllClasses() {
    this.appliedClasses.forEach((className) => {
      document.body.classList.remove(className);
    });
    this.appliedClasses.clear();
  }

  clearSnippetViewClasses() {
    if (
      !this.appliedSnippetViewClasses ||
      this.appliedSnippetViewClasses.size === 0
    )
      return;
    const activeLeaf = document.querySelector(
      ".mod-root .workspace-leaf.mod-active .workspace-leaf-content",
    );
    if (!activeLeaf) {
      this.appliedSnippetViewClasses.clear();
      return;
    }
    const viewEls = activeLeaf.querySelectorAll(
      ".markdown-source-view, .markdown-preview-view",
    );
    this.appliedSnippetViewClasses.forEach((cls) => {
      viewEls.forEach((el) => el.classList.remove(cls));
    });
    this.appliedSnippetViewClasses.clear();
  }

  addClassToViews(className) {
    const activeLeaf = document.querySelector(
      ".mod-root .workspace-leaf.mod-active .workspace-leaf-content",
    );
    if (!activeLeaf) return;
    const viewEls = activeLeaf.querySelectorAll(
      ".markdown-source-view, .markdown-preview-view",
    );
    viewEls.forEach((el) => el.classList.add(className));
    this.appliedSnippetViewClasses.add(className);
  }

  applyStartupSnapshotSynchronously() {
    if (this.hasAppliedStartupSnapshot) return;

    const snap = this.plugin.settings?.startupSnapshot;
    if (!snap) {
      this.hasAppliedStartupSnapshot = true;
      return;
    }

    if (Array.isArray(snap.cssClasses)) {
      snap.cssClasses.forEach((cls) => {
        if (typeof cls === "string" && cls.trim().length > 0) {
          const className = "cssclass-" + cls.trim();
          document.body.classList.add(className);
          this.appliedClasses.add(className);
        }
      });
    }

    if (this.plugin.settings.enableDesignSystem) {
      document.body.classList.add("stnd-adapter");
      this.appliedClasses.add("stnd-adapter");
      
      this.getStructuralClasses().forEach(cls => {
        document.body.classList.add(cls);
        this.appliedClasses.add(cls);
      });
    }

    if (this.plugin.settings.enableDesignSystem) {
      const theme = snap.theme || this.plugin.settings.defaultTheme || "";
      if (theme) {
        document.body.setAttribute("data-stnd-theme", theme);
      }
      this.createStyleElements();
      this.ensureFontsElement();

      // Inject the combined theme (curated tokens + cached snippet) into #stnd-theme
      const rawSnapCss = (theme && this.themeCache[theme]) || "";
      const snippetCss = rawSnapCss.startsWith(THEME_CACHE_MARKER) ? rawSnapCss : "";
      if (snippetCss) {
        this.ensureThemeFonts(theme, snippetCss);
      }
      this.applyThemeCss(theme, snippetCss);
      this.lastAppliedThemeSnippetCss = snippetCss;

      if (snap.customCss && this.stndFrontmatterElement) {
        this.stndFrontmatterElement.textContent = snap.customCss;
        this.lastAppliedCustomCss = snap.customCss;
      }
    } else {
      this.createStyleElements();
    }

    this.hasAppliedStartupSnapshot = true;
  }

  clearModeViewClasses() {
    const activeLeaf = document.querySelector(
      ".mod-root .workspace-leaf.mod-active .workspace-leaf-content",
    );
    if (!activeLeaf) return;
    const viewEls = activeLeaf.querySelectorAll(
      ".markdown-source-view, .markdown-preview-view",
    );
    const modeClasses = [
      "stnd-reading",
      "stnd-editing",
      "stnd-source",
      "stnd-canvas",
      "stnd-empty",
      "stnd-base",
      "stnd-webviewer",
      "stnd-note",
    ];
    modeClasses.forEach((className) => {
      viewEls.forEach((el) => el.classList.remove(className));
      if (this.appliedSnippetViewClasses) {
        this.appliedSnippetViewClasses.delete(className);
      }
    });
  }

  applyFrontmatter(frontmatter) {
    if (
      frontmatter &&
      String(frontmatter.type || "").trim().toLowerCase() === "theme"
    ) {
      this.clearFrontmatterProperties();
      return;
    }
    const stndProps = {};
    const fontProperties = new Set();

    for (const [key, value] of Object.entries(frontmatter)) {
      if (KNOWN_TOKENS.has(key)) {
        const cssVarName = "--" + key;
        stndProps[cssVarName] = value;
        if (FONT_TOKENS.has(key)) {
          const fontNames = String(value)
            .split(",")
            .map((font) => font.trim().replace(/['"]/g, ""));
          fontNames.forEach((font) => fontProperties.add(font));
        }
      }
    }

    if (Object.keys(stndProps).length > 0) {
      if (
        !this.stndFrontmatterElement ||
        !document.getElementById("stnd-frontmatter")
      ) {
        this.stndFrontmatterElement = document.createElement("style");
        this.stndFrontmatterElement.id = "stnd-frontmatter";
        // Insert after #stnd-theme so frontmatter wins the cascade
        const themeEl = document.getElementById("stnd-theme");
        if (themeEl && themeEl.nextSibling) {
          document.head.insertBefore(this.stndFrontmatterElement, themeEl.nextSibling);
        } else {
          document.head.appendChild(this.stndFrontmatterElement);
        }
      }
      let stndFrontmatterElement = this.stndFrontmatterElement;
      const googleFontsImports = Array.from(fontProperties)
        .map((font) => {
          const fontUrl = font.replace(/\s+/g, "+");
          return `@import url('https://fonts.googleapis.com/css2?family=${fontUrl}&display=swap');`;
        })
        .join("\n");
      const cssVars = Object.entries(stndProps)
        .map(([prop, value]) => {
          const key = prop.slice(2);
          const shouldQuote =
            FONT_TOKENS.has(key) &&
            typeof value === "string" &&
            value.includes(" ") &&
            !value.startsWith("'") &&
            !value.startsWith('"');
          const formattedValue = shouldQuote ? "'" + value + "'" : value;
          return `  ${prop}: ${formattedValue} !important;`;
        })
        .join("\n");
      const newCssContent = [googleFontsImports, `html body {\n${cssVars}\n}`]
        .filter(Boolean)
        .join("\n\n");

      if (newCssContent === this.lastAppliedCustomCss) {
        return;
      }

      stndFrontmatterElement.textContent = newCssContent;
      this.lastAppliedCustomCss = newCssContent;
    } else {
      this.clearFrontmatterProperties();
    }
  }

  clearFrontmatterProperties() {
    if (this.stndFrontmatterElement && (this.stndFrontmatterElement.textContent !== "" || this.lastAppliedCustomCss !== "")) {
      this.stndFrontmatterElement.textContent = "";
      this.lastAppliedCustomCss = "";
    }
  }

  updateModeClasses() {
    const body = document.body;
    const leafContentEl = document.querySelector(
      ".mod-root .workspace-leaf.mod-active .workspace-leaf-content",
    );
    if (!leafContentEl) return;

    const dataType = leafContentEl.getAttribute("data-type");
    const dataMode = leafContentEl.getAttribute("data-mode");
    const sourceView = leafContentEl.querySelector(".markdown-source-view");
    const isLivePreview = sourceView
      ? sourceView.classList.contains("is-live-preview")
      : false;
    const modeSignature = `${dataType}|${dataMode}|${isLivePreview}`;
    if (
      leafContentEl === this._lastModeLeafEl &&
      modeSignature === this._lastModeSignature
    ) {
      return;
    }
    this._lastModeLeafEl = leafContentEl;
    this._lastModeSignature = modeSignature;

    this.clearModeClasses();
    this.clearModeViewClasses();

    let newMode = null;
    switch (dataType) {
      case "markdown":
        body.classList.add("stnd-note");
        this.addClassToViews("stnd-note");
        if (dataMode === "preview") {
          newMode = "reading";
          body.classList.add("stnd-reading");
          this.addClassToViews("stnd-reading");
        } else if (dataMode === "source") {
          newMode = "editing";
          body.classList.add("stnd-editing");
          this.addClassToViews("stnd-editing");
          if (sourceView && !isLivePreview) {
            body.classList.add("stnd-source");
            this.addClassToViews("stnd-source");
          }
        }
        break;
      case "canvas":
        newMode = "canvas";
        body.classList.add("stnd-canvas");
        this.addClassToViews("stnd-canvas");
        break;
      case "empty":
        newMode = "empty";
        body.classList.add("stnd-empty");
        this.addClassToViews("stnd-empty");
        break;
      case "webviewer":
        newMode = "webviewer";
        body.classList.add("stnd-webviewer");
        this.addClassToViews("stnd-webviewer");
        break;
      case "bases":
        newMode = "base";
        body.classList.add("stnd-base");
        this.addClassToViews("stnd-base");
        break;
    }
  }

  clearModeClasses() {
    const modeClasses = [
      "stnd-reading",
      "stnd-editing",
      "stnd-source",
      "stnd-canvas",
      "stnd-empty",
      "stnd-base",
      "stnd-webviewer",
      "stnd-note",
    ];
    modeClasses.forEach((className) => {
      document.body.classList.remove(className);
      this.appliedClasses.delete(className);
    });
  }
}

module.exports = { DesignSystemFeature };
