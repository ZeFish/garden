/**
 * Elevation is a surface and its shadow; two levels may share a colour, never both.
 *
 * A colour cannot go lighter than white. Light grounds sit at 0.97 and above in 24 of the 28
 * themes, so `raised` and `overlay` are often the same white. That is how Atlassian and macOS
 * do it too (macOS never lightens a surface): the shadow carries the elevation.
 * So the rule is not "each level has its own colour", it is "no two neighbouring levels look
 * the same": ground -> raised -> overlay must differ in colour OR in shadow, in both schemes.
 *
 * A theme can be flat on purpose (calm has no shadows at all); it is named below. Naming it,
 * rather than detecting it, means a theme that loses its shadows by accident still fails.
 *
 *     node --test tests/styles/elevation.test.mjs
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCss, launchBrowser, pageHtml, setTheme } from "./lib/tools.mjs";

const FLAT_BY_DESIGN = new Set(["calm"]);

test("elevation: neighbouring levels never share both their colour and their shadow", async (t) => {
  const browser = await launchBrowser();
  if (!browser) {
    if (process.env.CI) assert.fail("no Chrome or Chromium available in CI");
    return t.skip("no Chrome or Chromium available");
  }
  try {
    const { standard, themes } = buildCss();
    const page = await browser.newPage();
    await page.setContent(pageHtml(standard, "", "default"));
    const problems = [];

    for (const [theme, css] of Object.entries(themes)) {
      if (FLAT_BY_DESIGN.has(theme)) continue;
      await setTheme(page, css);
      for (const scheme of ["light", "dark"]) {
        await page.emulateMedia({ colorScheme: scheme });
        const l = await page.evaluate((theme) => {
          const root = document.documentElement;
          root.setAttribute("data-theme", theme);
          root.removeAttribute("data-color-mode");
          const el = document.getElementById("root-probe");
          const colour = (t) => { el.style.cssText = `background-color:var(${t});display:block;width:1px;height:1px`; return getComputedStyle(el).backgroundColor; };
          const shadow = (t) => { el.style.cssText = `box-shadow:var(${t});display:block;width:1px;height:1px`; return getComputedStyle(el).boxShadow; };
          return {
            ground: [colour("--color-background"), "none"],
            raised: [colour("--color-surface-raised"), shadow("--shadow-raised")],
            overlay: [colour("--color-surface-overlay"), shadow("--shadow-overlay")],
          };
        }, theme);
        for (const [below, above] of [["ground", "raised"], ["raised", "overlay"]]) {
          if (l[below][0] === l[above][0] && l[below][1] === l[above][1]) {
            problems.push(`${theme} (${scheme}): ${above} looks the same as ${below}: same colour ${l[above][0]} and same shadow`);
          }
        }
      }
    }
    await page.close();
    assert.deepEqual(problems, [], `\n${problems.join("\n")}`);
  } finally {
    await browser.close();
  }
});
