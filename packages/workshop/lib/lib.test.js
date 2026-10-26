import { test } from "vitest";
import assert from "node:assert/strict";
import { EDITABLE_TOKENS, RESET_TOKENS, COLOR_TOKENS, seedTokens } from "./tokens.js";
import { scaleWrites, breakpointName } from "./scale.js";
import { PRESETS } from "./presets.js";
import { listThemes, listFonts, fontValue } from "./catalog.js";
import { googleFontUrl } from "./google-fonts.js";
import { HUES, ALL_ROLES, roleToken, roleFallback, roleLabel, hueRole, isHueRole } from "./roles.js";
import { searchDocs, docsSearchUrl } from "./docs-search.js";
import { readSession, updateSession, clearSession, wasPanelOpen, readPrefs, updatePrefs } from "./store.js";

import { vi, beforeEach, afterEach } from "vitest";

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});
afterEach(() => vi.restoreAllMocks());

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
  sessionStorage.setItem("stnd:workshop", "{not json");
  assert.deepEqual(readSession(), {});
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  assert.deepEqual(readSession(), {});
  assert.doesNotThrow(() => updateSession({ a: 1 }));
});

test("store: prefs persist separately", () => {
  updatePrefs({ tab: "typography" });
  assert.deepEqual(readPrefs(), { tab: "typography" });
});

test("google-fonts: a URL only for families that are neither system nor installed", () => {
  assert.equal(googleFontUrl("sans-serif"), null);
  assert.equal(googleFontUrl("Source Serif 4", ["Source Serif 4"]), null);
  assert.equal(googleFontUrl(""), null);
  assert.equal(
    googleFontUrl('"Playfair Display"'),
    "https://fonts.googleapis.com/css2?family=Playfair%20Display:wght@100..900&display=swap",
  );
});

test("roles: three seeds and ten hues, each with a token per scheme", () => {
  assert.equal(HUES.length, 10);
  assert.equal(ALL_ROLES.length, 13);
  assert.equal(roleToken("bg", "dark"), "--color-dark-background");
  assert.equal(roleToken("accent", "light"), "--color-light-accent");
  assert.equal(roleToken(hueRole("red"), "light"), "--color-light-red");
  assert.equal(roleToken(hueRole("blue"), "dark"), "--color-dark-blue");
  assert.equal(roleFallback(hueRole("green")), "--color-green");
  assert.equal(roleFallback("fg"), "--color-foreground");
  assert.equal(roleLabel(hueRole("magenta")), "Magenta");
  assert.equal(roleLabel("bg"), "Background");
  assert.ok(isHueRole("hue:pink") && !isHueRole("bg"));
});

test("docs-search: queries the manual API and trims the result shape", async () => {
  const calls = [];
  const fetcher = async (url) => {
    calls.push(url);
    return { ok: true, json: async () => ({ results: [{ title: "A", url: "u", chapter: "C", score: 9 }] }) };
  };
  assert.deepEqual(await searchDocs("  hooks ", { fetcher }), [{ title: "A", description: "", url: "u", chapter: "C" }]);
  assert.equal(calls[0], "https://stnd.build/api/search?q=hooks&limit=8");
  assert.deepEqual(await searchDocs("", { fetcher }), []);
  assert.equal(calls.length, 1);
  await assert.rejects(searchDocs("x", { fetcher: async () => ({ ok: false, status: 500 }) }), /500/);
  assert.equal(docsSearchUrl("a b"), "https://stnd.build/search?q=a%20b");
});
