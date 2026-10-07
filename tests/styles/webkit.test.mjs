/**
 * The macOS theme, in the engine Reveal runs in.
 *
 * packages/themes/macos/macos-dynamic.scss binds the theme's roles to WebKit's
 * `-apple-system-*` colour keywords. Chrome cannot tell whether WebKit accepts them: a
 * keyword it rejects makes the whole block dead code, silently, and the theme just keeps
 * rendering its palette. That is exactly what happened once (three keywords were
 * rejected, the @supports guard was false, the docs said "100 % dynamic"). So this loads
 * the compiled theme in a real WKWebView and checks that
 *
 *   1. every keyword the file uses is accepted, and the @supports guard matches;
 *   2. the roles it binds resolve to what AppKit itself returns (system-colors.json,
 *      produced by packages/themes/macos/_scripts/dump-system-colors.swift);
 *   3. forced modes, nested containers, .theme-* and .inverse agree with the system.
 *
 * macOS only (needs swiftc and WebKit); skips elsewhere.
 *
 *     node --test tests/styles/webkit.test.mjs
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { buildCss, ROOT } from "./lib/tools.mjs";

const SCSS = path.join(ROOT, "packages/themes/macos/macos-dynamic.scss");
const SYSTEM = JSON.parse(fs.readFileSync(path.join(ROOT, "packages/themes/macos/system-colors.json"), "utf8"));

// The roles macos-dynamic.scss binds straight to a keyword, and the NSColor each one is.
const BOUND = {
  "--color-background": "windowBackgroundColor",
  "--color-foreground": "labelColor",
  "--color-muted": "secondaryLabelColor",
  "--color-subtle": "tertiaryLabelColor",
  "--color-placeholder": "placeholderTextColor",
  "--color-border": "separatorColor",
  "--color-selected": "unemphasizedSelectedContentBackgroundColor",
};
const TOKENS = [
  ...Object.keys(BOUND), "--color-surface-sunken", "--color-surface-raised", "--color-surface-overlay", "--color-stage",
  "--color-fill", "--color-hover", "--color-active", "--color-accent", "--color-ring", "--color-link", "--color-red", "--color-cyan",
];

function compileProbe() {
  // In a folder of its own: WebKit makes a cache folder named after the executable in $TMPDIR.
  const dir = path.join(os.tmpdir(), "stnd-webkit");
  fs.mkdirSync(dir, { recursive: true });
  const out = path.join(dir, "probe");
  const src = path.join(ROOT, "tests/styles/webkit/probe.swift");
  if (!fs.existsSync(out) || fs.statSync(out).mtimeMs < fs.statSync(src).mtimeMs) {
    execFileSync("swiftc", [src, "-o", out], { stdio: "pipe" });
  }
  return out;
}

const parse = (c) => {
  const m = c.match(/rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)/);
  return m ? { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] } : null;
};

test("webkit: the macOS dynamic theme is accepted, applied, and agrees with AppKit", async (t) => {
  if (process.platform !== "darwin") return t.skip("macOS only");
  let probe;
  try {
    probe = compileProbe();
  } catch {
    return t.skip("swiftc is not available");
  }

  const code = fs.readFileSync(SCSS, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const keywords = [...new Set(code.match(/-apple-system-[a-z-]+/g))];
  const guard = code.match(/@supports \(color: (-apple-system-[a-z-]+)\)/)?.[1];
  assert.ok(guard, "macos-dynamic.scss needs an @supports (color: -apple-system-…) guard");
  assert.ok(keywords.length > 5, "no -apple-system keywords found in macos-dynamic.scss");

  const { standard, themes } = buildCss();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "stnd-webkit-"));
  fs.writeFileSync(path.join(dir, "standard.css"), standard);
  fs.writeFileSync(path.join(dir, "macos.css"), themes.macos);

  const problems = [];
  for (const appearance of ["light", "dark"]) {
    const raw = execFileSync(probe, [
      path.join(dir, "standard.css"), path.join(dir, "macos.css"), appearance,
      JSON.stringify([...new Set([...keywords, guard])]), JSON.stringify(TOKENS),
    ], { encoding: "utf8", timeout: 60000 });
    const { supports, contexts } = JSON.parse(raw);

    // 1. accepted, and the guard matches
    for (const k of keywords) if (!supports[k]) problems.push(`[${appearance}] WebKit rejects ${k}`);
    if (!supports[guard]) problems.push(`[${appearance}] the @supports guard (${guard}) does not match, so the whole block is dead code`);

    // 2. the bound roles are AppKit's values
    for (const [token, nsColor] of Object.entries(BOUND)) {
      const want = SYSTEM.colors[nsColor][appearance];
      const got = parse(contexts.system[token] ?? "");
      if (!got || Math.abs(got.r - want.r) > 2 || Math.abs(got.g - want.g) > 2 || Math.abs(got.b - want.b) > 2 || Math.abs(got.a - want.a) > 0.01) {
        problems.push(`[${appearance}] ${token} is ${contexts.system[token]}, AppKit's ${nsColor} is ${want.r} ${want.g} ${want.b} / ${want.a} (macOS ${SYSTEM.macOS}); if macOS changed, regenerate system-colors.json`);
      }
    }

    // 3. every way of asking for a scheme shows that scheme
    const other = appearance === "light" ? "dark" : "light";
    const same = (a, b) => TOKENS.filter((tk) => a[tk] !== b[tk]);
    const checks = [
      [`forced-${appearance}`, contexts.system], [`system · nested [data-theme]`, contexts.system],
      [`system · .theme-${appearance}`, contexts.system], [`forced-${other} · .inverse`, contexts.system],
    ];
    for (const [name, expected] of checks) {
      const diff = same(contexts[name], expected);
      if (diff.length) problems.push(`[${appearance}] ${name} should show the ${appearance} scheme; differs on ${diff.slice(0, 4).join(", ")}`);
    }
    const dark = same(contexts[`forced-${other}`], contexts[`system · .theme-${other}`]);
    if (dark.length) problems.push(`[${appearance}] forced-${other} and .theme-${other} disagree on ${dark.slice(0, 4).join(", ")}`);
  }
  assert.deepEqual(problems, [], `\n${problems.join("\n")}`);
});
