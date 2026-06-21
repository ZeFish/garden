#!/usr/bin/env node
// theme-consolidate.mjs — the worklist tool for the theme-sync chantier.
//
// A theme can live in TWO places that drift:
//   • packages/themes/<id>/tokens.yaml   — canonical web tokens (→ _tokens.generated.scss)
//   • <vault>/Kernel/Themes/<Name>.md    — the Obsidian snippet (```css block applied on top)
//
// Consolidation is per-theme and manual ("la partie longue"). This tool makes
// each theme's reconciliation tractable: it lists every token that drifts, is
// web-only, or vault-only — and for vault-only tokens flags whether the name is
// canonical, an alias/typo of a canonical token, or unknown (Obsidian-only).
// It also runs a FONT COMPATIBILITY pass: every font family referenced in either
// side is checked against the actual @font-face registries (web .css + vault .md),
// so families that resolve to nothing (e.g. "Söhne Mono") surface immediately.
//
//   node packages/themes/tools/theme-consolidate.mjs            # all overlap themes
//   node packages/themes/tools/theme-consolidate.mjs paper      # one theme, verbose
//
import { readFileSync, readdirSync, existsSync, lstatSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

const THEMES_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
const REPO_ROOT = join(THEMES_DIR, "..", "..");
const VAULT_THEMES = join(homedir(), "Documents/Atelier/Kernel/Themes");
const WEB_FONTS = join(REPO_ROOT, "packages/fonts");
const VAULT_FONTS = join(homedir(), "Documents/Atelier/Kernel/Fonts");

// Canonical token names the web plugin actually reads (mirror of
// apps/stnd-obsidian/src/constants.js KNOWN_TOKENS). Anything not here is
// ignored by the web engine — so vault-only names outside this set are dead
// weight unless they map to a canonical token via ALIASES.
const KNOWN_TOKENS = new Set([
  "color-light-background","color-light-foreground","color-light-accent",
  "color-light-red","color-light-orange","color-light-yellow","color-light-green",
  "color-light-cyan","color-light-blue","color-light-purple","color-light-pink",
  "color-light-bold","color-light-italic",
  "color-dark-background","color-dark-foreground","color-dark-accent",
  "color-dark-red","color-dark-orange","color-dark-yellow","color-dark-green",
  "color-dark-cyan","color-dark-blue","color-dark-purple","color-dark-pink",
  "color-dark-bold","color-dark-italic",
  "font-header-weight","font-header-letter-spacing","font-header-line-height",
  "font-header-style","font-header-feature","font-header-variation",
  "font-weight","font-weight-bold","font-feature","font-variation",
  "font-monospace-feature","font-monospace-variation",
  "font-interface-feature","font-interface-variation",
  "optical-ratio","font-density",
  "color-header","color-bold","color-italic","color-accent",
  "line-width","margin","margin-block",
  "font-header","font-text","font-interface","font-monospace",
]);

// Vault token names that are really mis-named / typo'd canonical tokens.
// During consolidation these get RENAMED to the canonical key. Suggestions —
// confirm before applying.
const ALIASES = {
  "font-ratio": "optical-ratio",
  "font-line-width": "line-width",
  "bold-weight": "font-weight-bold",
  "marge-block": "margin-block",
  "font-mono-feature": "font-monospace-feature",
  "font-mono-variation": "font-monospace-variation",
  "font-header-letter-soacing": "font-header-letter-spacing", // typo
};

const GENERIC_FONTS = new Set([
  "sans-serif","serif","monospace","system-ui","ui-monospace","ui-serif",
  "ui-sans-serif","cursive","fantasy","emoji","math","inherit","initial","unset",
]);

// ── registries ───────────────────────────────────────────────────────────────
function declaredFamilies(dir, ext) {
  const fams = new Set();
  if (!existsSync(dir)) return fams;
  const walk = (d) => {
    for (const e of readdirSync(d)) {
      const p = join(d, e);
      if (lstatSync(p).isDirectory()) {
        if (e !== "node_modules") walk(p);
      } else if (e.endsWith(ext)) {
        for (const m of readFileSync(p, "utf8").matchAll(/font-family:\s*["']([^"']+)["']/g)) {
          fams.add(m[1].trim());
        }
      }
    }
  };
  walk(dir);
  return fams;
}
const WEB_FAMS = declaredFamilies(WEB_FONTS, ".css");
const VAULT_FAMS = declaredFamilies(VAULT_FONTS, ".md");
const lc = (s) => s.toLowerCase(); // CSS family matching is ASCII case-insensitive (but umlaut-sensitive)
const WEB_FAMS_LC = new Set([...WEB_FAMS].map(lc));
const VAULT_FAMS_LC = new Set([...VAULT_FAMS].map(lc));

// ── token extraction ───────────────────────────────────────────────────────
function webTokens(theme) {
  const p = join(THEMES_DIR, theme, "tokens.yaml");
  if (!existsSync(p)) return null;
  return parse(readFileSync(p, "utf8")).tokens || {};
}
function vaultNotePath(theme) {
  if (!existsSync(VAULT_THEMES)) return null;
  const want = lc(theme);
  for (const f of readdirSync(VAULT_THEMES)) {
    if (f.endsWith(".md") && lc(f.replace(/\.md$/, "")) === want) return join(VAULT_THEMES, f);
  }
  return null;
}
function vaultTokens(path) {
  const txt = readFileSync(path, "utf8");
  const css = [...txt.matchAll(/```css\b[^\n]*\n([\s\S]*?)```/gi)].map((m) => m[1]).join("\n");
  const out = {};
  for (const m of css.matchAll(/--([\w-]+):\s*([^;]+);/g)) {
    const k = m[1];
    const v = m[2].replace(/\s*!important\s*$/, "").replace(/\s+/g, " ").trim();
    if (!(k in out)) out[k] = v; // first (top-level) decl wins over nested overrides
  }
  return out;
}

// ── font compatibility ───────────────────────────────────────────────────────
function familiesIn(value) {
  // a font token value → list of concrete family names (drop generics + var())
  if (/^var\(/.test(value)) return [];
  return value
    .split(",")
    .map((s) => s.trim().replace(/^["']|["']$/g, ""))
    .filter((s) => s && !GENERIC_FONTS.has(lc(s)) && !s.startsWith("var("));
}
function fontReport(webTok, vaultTok) {
  const fontKeys = [...KNOWN_TOKENS].filter((k) => /^font-(header|text|interface|monospace)$/.test(k));
  const seen = new Map(); // family -> {web, vault, sources:Set}
  const collect = (tok, src) => {
    if (!tok) return;
    for (const k of Object.keys(tok)) {
      if (!/^font-(header|text|interface|monospace)$/.test(k)) continue;
      for (const fam of familiesIn(String(tok[k]))) {
        const cur = seen.get(fam) || { fam, web: WEB_FAMS_LC.has(lc(fam)), vault: VAULT_FAMS_LC.has(lc(fam)), src: new Set() };
        cur.src.add(src);
        seen.set(fam, cur);
      }
    }
  };
  collect(webTok, "web");
  collect(vaultTok, "vault");
  return [...seen.values()];
}

// ── classify a vault-only token ──────────────────────────────────────────────
function classify(key) {
  if (KNOWN_TOKENS.has(key)) return { tag: "canonical", note: "web reads this" };
  if (ALIASES[key]) return { tag: "alias", note: `→ rename to ${ALIASES[key]}` };
  return { tag: "obsidian-only", note: "not in web token set" };
}

// ── report ───────────────────────────────────────────────────────────────────
function reportTheme(theme, verbose) {
  const web = webTokens(theme);
  const notePath = vaultNotePath(theme);
  if (!web || !notePath) return null;
  const vault = vaultTokens(notePath);

  const wk = new Set(Object.keys(web)), vk = new Set(Object.keys(vault));
  const drift = [...wk].filter((k) => vk.has(k) && web[k] !== vault[k]);
  const webOnly = [...wk].filter((k) => !vk.has(k));
  const vaultOnly = [...vk].filter((k) => !wk.has(k));
  const fonts = fontReport(web, vault);
  const badFonts = fonts.filter((f) => !f.web || !f.vault);

  const aliasCount = vaultOnly.filter((k) => ALIASES[k]).length;
  const obsidianCount = vaultOnly.filter((k) => !KNOWN_TOKENS.has(k) && !ALIASES[k]).length;

  console.log(
    `\n${"━".repeat(74)}\n${theme}` +
      `   drift:${drift.length}  web-only:${webOnly.length}  vault-only:${vaultOnly.length}` +
      ` (alias:${aliasCount} obsidian:${obsidianCount})  font-issues:${badFonts.length}`,
  );

  if (!verbose) return { theme, drift: drift.length, badFonts: badFonts.length };

  if (drift.length) {
    console.log(`\n  ── value drift (token in both, differs) ──`);
    for (const k of drift) console.log(`  ~ ${k}\n      web:   ${web[k]}\n      vault: ${vault[k]}`);
  }
  if (vaultOnly.length) {
    console.log(`\n  ── vault-only tokens ──`);
    for (const k of vaultOnly.sort()) {
      const c = classify(k);
      const mark = c.tag === "canonical" ? "✓" : c.tag === "alias" ? "→" : "·";
      console.log(`  ${mark} ${k.padEnd(28)} [${c.tag}] ${c.note}   = ${vault[k]}`);
    }
  }
  if (webOnly.length) {
    console.log(`\n  ── web-only tokens (absent from vault snippet) ──`);
    for (const k of webOnly.sort()) console.log(`  · ${k.padEnd(28)} = ${web[k]}`);
  }
  console.log(`\n  ── font compatibility ──`);
  for (const f of fonts.sort((a, b) => a.fam.localeCompare(b.fam))) {
    const w = f.web ? "web✓" : "web✗", v = f.vault ? "vault✓" : "vault✗";
    const flag = f.web && f.vault ? "  " : "⚠ ";
    console.log(`  ${flag}${f.fam.padEnd(34)} ${w}  ${v}   (${[...f.src].join("+")})`);
  }
  return { theme, drift: drift.length, badFonts: badFonts.length };
}

// ── main ───────────────────────────────────────────────────────────────────
const args = process.argv.slice(2);
const overlap = readdirSync(THEMES_DIR)
  .filter((d) => existsSync(join(THEMES_DIR, d, "tokens.yaml")) && vaultNotePath(d))
  .sort();
const targets = args.length ? args : overlap;
const verbose = args.length > 0;

console.log(`Web @font-face families: ${WEB_FAMS.size} · Vault font notes: ${VAULT_FAMS.size}`);
console.log(`Overlap themes (tokens.yaml + vault snippet): ${overlap.length} — ${overlap.join(", ")}`);

const summary = [];
for (const t of targets) {
  const r = reportTheme(t, verbose);
  if (r) summary.push(r);
  else console.warn(`· ${t}: missing tokens.yaml or vault snippet, skipped`);
}
if (!verbose) {
  console.log(`\n${summary.length} theme(s). Run with a theme name for the full worklist.`);
}
