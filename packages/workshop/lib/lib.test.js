import test from "node:test";
import assert from "node:assert/strict";
import { EDITABLE_TOKENS, RESET_TOKENS, COLOR_TOKENS, seedTokens } from "./tokens.js";
import { scaleWrites, breakpointName } from "./scale.js";
import { PRESETS } from "./presets.js";
import { listThemes, listFonts, fontValue } from "./catalog.js";
import { readSession, updateSession, clearSession, wasPanelOpen, readPrefs, updatePrefs } from "./store.js";

/** A Storage stand-in. */
function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => void data.set(k, String(v)),
    removeItem: (k) => void data.delete(k),
  };
}

test("tokens: every reset token is either editable or a known alias, with no duplicates", () => {
  assert.equal(new Set(RESET_TOKENS).size, RESET_TOKENS.length);
  assert.ok(EDITABLE_TOKENS.every((t) => RESET_TOKENS.includes(t)));
  assert.ok(RESET_TOKENS.includes("--font-size"));
  assert.ok(COLOR_TOKENS.every((t) => t.startsWith("--color-")));
});

test("tokens: seedTokens follows the scheme", () => {
  assert.deepEqual(seedTokens("dark"), {
    bg: "--color-dark-background",
    fg: "--color-dark-foreground",
    accent: "--color-dark-accent",
  });
  assert.equal(seedTokens("light").bg, "--color-light-background");
  assert.equal(seedTokens("anything").bg, "--color-light-background");
});

test("scale: each control writes the tokens it owns", () => {
  assert.deepEqual(scaleWrites.fontSize(1.1), [["--font-text-size", "1.1rem"]]);
  assert.deepEqual(scaleWrites.lineHeight(1.5), [["--density", "1.5"], ["--line-height", "1.5"]]);
  assert.deepEqual(scaleWrites.ratio(1.25), [["--ratio", "1.25"], ["--optical-ratio", "1.25"]]);
  assert.deepEqual(scaleWrites.pageGap(2), [["--page-padding", "calc(var(--space) * 2)"]]);
  assert.deepEqual(scaleWrites.radius(0.5), [["--radius", "calc(var(--space) * 0.5)"]]);
  assert.deepEqual(scaleWrites.rhythm(2), [["--rhythm-block-scale", "2"]]);
});

test("scale: breakpoint names", () => {
  assert.deepEqual([320, 700, 900, 1100, 1600].map(breakpointName), ["Mobile", "Small", "Medium", "Large", "X-Large"]);
});

test("presets: OKLCH only — no hex literal anywhere", () => {
  for (const list of Object.values(PRESETS)) {
    assert.equal(list.length, 7);
    for (const { label, value } of list) {
      assert.ok(label);
      assert.match(value, /^oklch\(/, `${label} should be oklch, got ${value}`);
    }
  }
});

test("catalog: themes and fonts from module metadata", () => {
  const modules = [
    { meta: { type: "theme", themeId: "b", label: "Beta" } },
    { meta: { type: "theme", themeId: "a", label: "Alpha" } },
    { meta: { type: "font", families: ["Zilla", "Inter"] } },
    { meta: { type: "font", label: "Inter" } },
    { meta: { type: "other" } },
  ];
  assert.deepEqual(listThemes(modules).map((t) => t.value), ["", "default", "a", "b"]);
  assert.deepEqual(listFonts(modules), ["Inter", "Zilla"]);
});

test("catalog: fontValue quotes only names with spaces", () => {
  assert.equal(fontValue(' "Source Serif 4" '), '"Source Serif 4"');
  assert.equal(fontValue("Inter"), "Inter");
  assert.equal(fontValue(null), "");
});

test("store: the session is one merged, namespaced record", () => {
  globalThis.sessionStorage = memoryStorage();
  assert.deepEqual(readSession(), {});
  updateSession({ pinned: true, panel: "open" });
  updateSession({ scheme: "dark" });
  assert.deepEqual(readSession(), { pinned: true, panel: "open", scheme: "dark" });
  assert.equal(wasPanelOpen(), true);
  updateSession({ panel: undefined });
  assert.equal(wasPanelOpen(), false);
  clearSession();
  assert.deepEqual(readSession(), {});
});

test("store: corrupt or blocked storage reads as empty and never throws", () => {
  globalThis.sessionStorage = memoryStorage({ "stnd:workshop": "{not json" });
  assert.deepEqual(readSession(), {});
  globalThis.sessionStorage = {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("blocked");
    },
    removeItem: () => {},
  };
  assert.deepEqual(readSession(), {});
  assert.doesNotThrow(() => updateSession({ a: 1 }));
});

test("store: prefs persist separately", () => {
  globalThis.localStorage = memoryStorage();
  updatePrefs({ tab: "typography" });
  assert.deepEqual(readPrefs(), { tab: "typography" });
});
