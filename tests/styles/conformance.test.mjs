/**
 * Style & Design Token Conformance Test Suite.
 *
 * Implements automated conformance checks for the design token architecture
 * defined in packages/styles/README.md, roles §8 and packages/styles/AUDIT-COLORS.md:
 *
 * 1. Monotonic Surface Ladder: sunken, background, surface, surface-overlay.
 * 2. Stage Neutrality & Inset: chroma ≈ 0 and L(stage) <= L(background).
 * 3. Text Contrast (WCAG): foreground >= 7:1 (AAA) on active backgrounds.
 * 4. Border Subtlety: foreground at ~10% opacity, matching macOS separator.
 * 5. No Scheme Leaks: consumers never read var(--color-light-*) / var(--color-dark-*).
 * 6. Dead Token Guards: removed tokens are completely absent from consumers.
 * 7. Deprecated Surface Classes: numeric classes (bg-surface-dark-2, etc.) are eliminated.
 *
 * Run with:
 *     pnpm test:styles
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

import {
  parseHex,
  rgbToOklch,
  oklchToRgb,
  hslToRgb,
  srgbToLinear,
} from "../../packages/themes/_scripts/utils/color.js";
import { parseThemeMarkdown } from "../../packages/utils/theme-markdown.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "../..");

const req = createRequire(path.join(ROOT, "packages/themes/package.json"));
const yaml = req("js-yaml");

const THEMES_DIR = path.join(ROOT, "packages/themes");

// ── Color parsing & evaluation helpers ──────────────────────────────────────

function parseColorToRgb(str, tokens = {}, scheme = "light") {
  if (!str) return null;
  str = String(str).trim();

  // Handle var(--name)
  if (str.startsWith("var(")) {
    const m = str.match(/var\(--([^,\)]+)/);
    if (!m) return null;
    const name = m[1];
    let resolved = tokens[name];
    if (!resolved && name.startsWith("color-")) {
      const stripped = name.replace("color-", "");
      resolved = tokens[`color-${scheme}-${stripped}`];
    }
    return parseColorToRgb(resolved, tokens, scheme);
  }

  // Hex (#rgb, #rrggbb, #rrggbbaa)
  if (str.startsWith("#")) {
    return parseHex(str);
  }

  // oklch(L C h) or oklch(L% C h)
  if (str.startsWith("oklch(")) {
    const m = str.match(/oklch\(\s*([\d\.]+%?)\s+([\d\.]+)\s+([\d\.]+)/);
    if (m) {
      const L = m[1].endsWith("%") ? parseFloat(m[1]) / 100 : parseFloat(m[1]);
      const C = parseFloat(m[2]);
      const h = parseFloat(m[3]);
      return oklchToRgb(L, C, h);
    }
  }

  // hsl / hsla
  if (str.startsWith("hsl")) {
    const m = str.match(/hsla?\(\s*([\d\.]+)\s*,\s*([\d\.]+)%\s*,\s*([\d\.]+)%/);
    if (m) {
      return hslToRgb(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]));
    }
  }

  // Named white/black fallbacks
  if (str === "white") return { r: 255, g: 255, b: 255 };
  if (str === "black") return { r: 0, g: 0, b: 0 };

  return null;
}

function parseColorToOklch(str, tokens = {}, scheme = "light") {
  if (!str) return null;
  str = String(str).trim();

  if (str.startsWith("oklch(")) {
    const m = str.match(/oklch\(\s*([\d\.]+%?)\s+([\d\.]+)\s+([\d\.]+)/);
    if (m) {
      const L = m[1].endsWith("%") ? parseFloat(m[1]) / 100 : parseFloat(m[1]);
      const C = parseFloat(m[2]);
      const h = parseFloat(m[3]);
      return { L, C, h };
    }
  }

  const rgb = parseColorToRgb(str, tokens, scheme);
  if (!rgb) return null;
  return rgbToOklch(rgb.r, rgb.g, rgb.b);
}

function relativeLuminance(rgb) {
  const r = srgbToLinear(rgb.r);
  const g = srgbToLinear(rgb.g);
  const b = srgbToLinear(rgb.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(rgb1, rgb2) {
  const l1 = relativeLuminance(rgb1);
  const l2 = relativeLuminance(rgb2);
  const brighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (brighter + 0.05) / (darker + 0.05);
}

function loadAllThemes() {
  const dirs = fs
    .readdirSync(THEMES_DIR)
    .filter((d) => fs.existsSync(path.join(THEMES_DIR, d, `${d}.md`)));

  return dirs.map((name) => {
    const mdPath = path.join(THEMES_DIR, name, `${name}.md`);
    const raw = fs.readFileSync(mdPath, "utf8");
    const parsed = parseThemeMarkdown(raw, {
      fallbackId: name,
      parseYaml: (src) => yaml.load(src),
    });
    return {
      name,
      mdPath,
      meta: parsed.meta || {},
      parsed,
      tokens: parsed.tokens || {},
    };
  });
}

/** Recursively scan files matching extensions while respecting ignore patterns. */
function scanFiles(
  dir,
  exts = [],
  skip = ["node_modules", "dist", ".astro", ".git", ".turbo", ".svelte-kit", "build", "generated", "target", "coverage"],
) {
  const results = [];
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const ent of entries) {
      if (skip.includes(ent.name)) continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        results.push(...scanFiles(full, exts, skip));
      } else if (exts.some((e) => ent.name.endsWith(e))) {
        results.push(full);
      }
    }
  } catch (err) {
    // Return empty if permission denied in strict sandboxes
  }
  return results;
}

// ── 1. Theme Markdown Schema & Integrity ──────────────────────────────────────

test("conformance: all themes have valid <name>.md and essential seed tokens", () => {
  const themes = loadAllThemes();
  assert.ok(themes.length >= 12, `Expected at least 12 Core themes with <name>.md, found ${themes.length}`);

  for (const { name, meta, tokens } of themes) {
    assert.equal(meta.type, "theme", `Theme '${name}' must specify type: theme`);
    assert.ok(meta.theme || meta.id, `Theme '${name}' must specify theme identifier`);
    assert.ok(tokens && Object.keys(tokens).length > 0, `Theme '${name}' must have root tokens`);

    const hasLightBg = tokens["color-background"] || tokens["color-light-background"];
    const hasDarkBg = tokens["color-background"] || tokens["color-dark-background"];
    assert.ok(hasLightBg, `Theme '${name}' missing light background seed`);
    assert.ok(hasDarkBg, `Theme '${name}' missing dark background seed`);
  }
});

// ── 2. Monotonic Surface Ladder ──────────────────────────────────────────────

test("conformance: surface ladder is monotonic (sunken <= background <= surface <= overlay)", () => {
  const themes = loadAllThemes();

  for (const { name, tokens } of themes) {
    for (const scheme of ["light", "dark"]) {
      const bgStr =
        tokens["color-background"] ||
        tokens[`color-${scheme}-background`] ||
        (scheme === "light" ? "#ffffff" : "#111111");
      const bgOklch = parseColorToOklch(bgStr, tokens, scheme);
      assert.ok(bgOklch, `Could not parse background for theme ${name} [${scheme}]`);

      // Surface formulas from _standard-02-color.scss:
      // sunken:  max(0, l - 0.03)
      // surface: min(1, l + 0.03) (or role override, e.g. international)
      // overlay: min(1, l + 0.06)
      const sunkenL = Math.max(0, bgOklch.L - 0.03);

      const surfaceStr = tokens["color-surface"];
      const surfaceOklch = surfaceStr
        ? parseColorToOklch(surfaceStr, tokens, scheme)
        : { L: Math.min(1, bgOklch.L + 0.03) };

      const overlayStr = tokens["color-surface-overlay"];
      const overlayOklch = overlayStr
        ? parseColorToOklch(overlayStr, tokens, scheme)
        : { L: Math.min(1, bgOklch.L + 0.06) };

      // 1. Sunken must never be lighter than ground
      assert.ok(
        sunkenL <= bgOklch.L + 0.001,
        `Theme ${name} [${scheme}]: sunken (${sunkenL.toFixed(3)}) > bg (${bgOklch.L.toFixed(3)})`,
      );

      // 2. Surface and overlay must be at or above ground
      assert.ok(
        surfaceOklch.L >= bgOklch.L - 0.001,
        `Theme ${name} [${scheme}]: surface (${surfaceOklch.L.toFixed(3)}) < bg (${bgOklch.L.toFixed(3)})`,
      );
      assert.ok(
        overlayOklch.L >= surfaceOklch.L - 0.001,
        `Theme ${name} [${scheme}]: overlay (${overlayOklch.L.toFixed(3)}) < surface (${surfaceOklch.L.toFixed(3)})`,
      );

      // 3. In dark schemes, ladder must have positive steps >= 0.02 L unless clamped at 0
      if (scheme === "dark" && bgOklch.L > 0.05) {
        assert.ok(
          bgOklch.L - sunkenL >= 0.02,
          `Theme ${name} [dark]: step between sunken and bg is too small (< 0.02)`,
        );
        if (!surfaceStr) {
          assert.ok(
            surfaceOklch.L - bgOklch.L >= 0.02,
            `Theme ${name} [dark]: step between bg and surface is too small (< 0.02)`,
          );
        }
      }
    }
  }
});

// ── 3. Stage Role Neutrality & Inset ─────────────────────────────────────────

test("conformance: stage role has chroma ≈ 0 and L(stage) <= L(background)", () => {
  const themes = loadAllThemes();

  for (const { name, tokens } of themes) {
    for (const scheme of ["light", "dark"]) {
      const bgStr =
        tokens["color-background"] ||
        tokens[`color-${scheme}-background`] ||
        (scheme === "light" ? "#ffffff" : "#111111");
      const bgOklch = parseColorToOklch(bgStr, tokens, scheme);

      // Stage formula from _standard-02-color.scss:
      // oklch(from var(--color-background) max(0, calc(l - 0.09)) 0 h)
      // or theme override var(--color-light-stage) / var(--color-dark-stage)
      const stageStr = tokens[`color-${scheme}-stage`] || tokens["color-stage"];
      let stageOklch;
      if (stageStr) {
        stageOklch = parseColorToOklch(stageStr, tokens, scheme);
      } else {
        stageOklch = {
          L: Math.max(0, bgOklch.L - 0.09),
          C: 0,
          h: bgOklch.h,
        };
      }

      // Neutral check: chroma <= 0.005
      assert.ok(
        stageOklch.C <= 0.005,
        `Theme ${name} [${scheme}]: stage is not neutral (chroma = ${stageOklch.C})`,
      );

      // Lightness check: L(stage) <= L(background)
      assert.ok(
        stageOklch.L <= bgOklch.L + 0.001,
        `Theme ${name} [${scheme}]: stage L (${stageOklch.L.toFixed(3)}) > bg L (${bgOklch.L.toFixed(3)})`,
      );
    }
  }
});

// ── 4. Text Contrast (WCAG AAA >= 7:1) ────────────────────────────────────────

test("conformance: foreground text contrast exceeds 7:1 on background across all themes", () => {
  const themes = loadAllThemes();

  for (const { name, tokens } of themes) {
    for (const scheme of ["light", "dark"]) {
      const bgStr =
        tokens["color-background"] ||
        tokens[`color-${scheme}-background`] ||
        (scheme === "light" ? "#ffffff" : "#111111");
      const fgStr =
        tokens["color-foreground"] ||
        tokens[`color-${scheme}-foreground`] ||
        (scheme === "light" ? "#262626" : "#ebebeb");

      const bgRgb = parseColorToRgb(bgStr, tokens, scheme);
      const fgRgb = parseColorToRgb(fgStr, tokens, scheme);
      assert.ok(bgRgb, `Cannot resolve bg RGB for ${name} [${scheme}]`);
      assert.ok(fgRgb, `Cannot resolve fg RGB for ${name} [${scheme}]`);

      const ratio = contrastRatio(bgRgb, fgRgb);
      assert.ok(
        ratio >= 7.0,
        `Theme ${name} [${scheme}] fails WCAG AAA: contrast ratio ${ratio.toFixed(2)} < 7.0`,
      );
    }
  }
});

// ── 5. No Scheme Token Leaks in Consumers ─────────────────────────────────────

test("conformance: no consumer component reads var(--color-light-*) or var(--color-dark-*)", () => {
  const candidateDirs = [
    path.join(ROOT, "apps"),
    path.join(ROOT, "packages"),
  ];

  const exts = [".svelte", ".astro", ".vue", ".css", ".scss", ".ts", ".tsx", ".js", ".jsx"];
  const allFiles = candidateDirs.flatMap((d) => scanFiles(d, exts));

  const leaks = [];
  const schemePattern = /var\(--color-(light|dark)-[a-zA-Z0-9_-]+\)/g;

  for (const file of allFiles) {
    const rel = path.relative(ROOT, file);

    // Skip packages/styles, packages/themes, and atelier/themes (where scheme tokens are defined)
    if (rel.startsWith("packages/styles/") || rel.startsWith("packages/themes/") || rel.startsWith("atelier/themes/")) continue;
    // Skip test files, design system adapters, and build generators
    if (rel.includes("test") || rel.includes(".spec.")) continue;
    if (rel.includes(".generated.") || rel.includes("themes.generated.js")) continue;
    if (rel.includes("obsidian-standard-garden/src/features/design-system/styles.css")) continue;
    if (rel.includes("generate-garden-themes.mjs") || rel.includes("generate_theme_lut.py")) continue;

    const content = fs.readFileSync(file, "utf8");
    const lines = content.split("\n");
    lines.forEach((line, idx) => {
      // Strip comments
      const code = line.replace(/\/\/.*$/, "").replace(/\/\*.*?\*\//g, "");
      const matches = code.match(schemePattern);
      if (matches) {
        leaks.push(`${rel}:${idx + 1} -> ${matches.join(", ")}`);
      }
    });
  }

  assert.deepEqual(
    leaks,
    [],
    `Found consumer files referencing scheme-internal tokens (README roles §8 check 7):\n` +
      leaks.join("\n"),
  );
});

// ── 6. Dead Tokens Guard ─────────────────────────────────────────────────────

test("conformance: removed tokens are completely absent from consumers and framework", () => {
  const DEAD_PATTERNS = [
    "--shadow-ring-highlight",
    "--color-darker",
    "--color-photo-frame",
    "--color-light-accent-analogous",
    "--color-dark-accent-analogous",
    "--color-light-accent-complementary",
    "--color-dark-accent-complementary",
    "--color-light-on-accent",
    "--color-dark-on-accent",
    "--font-ratio",
    "--font-ratio-mobile",
    "--font-density",
    "--font-line-width",
    "--corner",
  ];

  const candidateDirs = [
    path.join(ROOT, "apps"),
    path.join(ROOT, "packages"),
  ];

  const exts = [".svelte", ".astro", ".css", ".scss", ".ts", ".tsx", ".js", ".jsx"];
  const allFiles = candidateDirs.flatMap((d) => scanFiles(d, exts));

  const violations = [];

  for (const file of allFiles) {
    const rel = path.relative(ROOT, file);
    if (rel.includes("test") || rel.includes(".spec.")) continue;

    const content = fs.readFileSync(file, "utf8");
    for (const pattern of DEAD_PATTERNS) {
      if (content.includes(pattern)) {
        violations.push(`${rel} contains dead token '${pattern}'`);
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Found dead tokens in code:\n` + violations.join("\n"),
  );
});

// ── 7. Deprecated Surface Utility Classes Guard ──────────────────────────────

test("conformance: deprecated numeric surface utilities are not used in consumers", () => {
  const DEPRECATED_CLASSES = [
    "bg-surface-dark-1",
    "bg-surface-dark-2",
    "bg-surface-dark-3",
    "bg-surface-light-1",
    "bg-surface-light-2",
    "bg-surface-light-3",
  ];

  const candidateDirs = [
    path.join(ROOT, "apps"),
    path.join(ROOT, "packages"),
  ];

  const exts = [".svelte", ".astro", ".html"];
  const allFiles = candidateDirs.flatMap((d) => scanFiles(d, exts));

  const violations = [];

  for (const file of allFiles) {
    const rel = path.relative(ROOT, file);
    if (rel.startsWith("packages/styles/")) continue;
    if (rel.includes("test") || rel.includes(".spec.")) continue;

    const content = fs.readFileSync(file, "utf8");
    for (const cls of DEPRECATED_CLASSES) {
      const regex = new RegExp(`\\b${cls}\\b`);
      if (regex.test(content)) {
        violations.push(`${rel} contains deprecated class '${cls}'`);
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Found deprecated numeric surface classes in consumers (use bg-surface-sunken / bg-surface-raised / bg-surface-overlay / bg-stage):\n` +
      violations.join("\n"),
  );
});

// ── 8. One attribute for a forced mode ───────────────────────

test("conformance: [data-color-mode] is the only forced-mode attribute (no data-theme-mode)", () => {
  // data-theme-mode was an alias of data-color-mode that nothing sets any more. A rule
  // keyed on it is dead, and one keyed on both lets a forced mode differ from the system.
  const offenders = [];
  for (const dir of ["packages", "apps"]) {
    for (const file of scanFiles(path.join(ROOT, dir), [".scss", ".css", ".svelte", ".astro", ".js", ".ts"])) {
      if (file.includes(`${path.sep}tests${path.sep}`)) continue;
      if (fs.readFileSync(file, "utf8").includes("data-theme-mode")) offenders.push(path.relative(ROOT, file));
    }
  }
  assert.deepEqual(offenders, [], `data-theme-mode is still used in:\n${offenders.join("\n")}`);
});
