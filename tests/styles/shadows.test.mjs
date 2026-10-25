/**
 * The framework's own shadow tokens are valid box-shadows.
 *
 * A custom property holds any text, so a malformed shadow is not an error: the declaration
 * that uses it is silently invalid at computed-value time, and the whole box-shadow of that
 * element disappears (a pane loses its elevation and its outline together). Nothing in the
 * source shows it. This paints each token and checks a shadow comes out.
 *
 * Judged without a theme: a theme may choose to be flat (calm does), the framework may not
 * ship a broken default. `--shadow-color`, `--shadow-depth` and `--shadow-xl-tone` are
 * ingredients, not shadows.
 *
 *     node --test tests/styles/shadows.test.mjs
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCss, tokenNames, launchBrowser, pageHtml } from "./lib/tools.mjs";

const INGREDIENTS = new Set(["--shadow-color", "--shadow-depth", "--shadow-xl-tone"]);

test("shadows: every shadow token the framework defines resolves to a shadow", async (t) => {
  const browser = await launchBrowser();
  if (!browser) {
    if (process.env.CI) assert.fail("no Chrome or Chromium available in CI");
    return t.skip("no Chrome or Chromium available");
  }
  try {
    const { standard } = buildCss();
    const tokens = tokenNames(standard).filter((tk) => /^--(shadow|panel-edge)/.test(tk) && !INGREDIENTS.has(tk));
    const page = await browser.newPage();
    await page.setContent(pageHtml(standard, "", "default"));
    const broken = await page.evaluate((tokens) => {
      const el = document.getElementById("root-probe");
      return tokens.filter((tk) => {
        el.className = tk.startsWith("--panel") ? "panel" : "";
        el.style.cssText = `box-shadow:var(${tk});display:block;width:1px;height:1px`;
        const res = getComputedStyle(el).boxShadow === "none";
        el.className = "";
        return res;
      });
    }, tokens);
    await page.close();
    assert.ok(tokens.length > 8, `expected the shadow scale, found ${tokens.length} tokens`);
    assert.deepEqual(broken, [], `these resolve to no shadow, so they are not valid box-shadow values: ${broken.join(", ")}`);
  } finally {
    await browser.close();
  }
});
