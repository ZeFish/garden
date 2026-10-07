/**
 * Consistency: a scheme is a scheme wherever it comes from.
 *
 * The roles are light-dark() pairs and `color-scheme` picks the side, so a forced mode
 * ([data-color-mode]), a nested [data-theme] container, .theme-dark / .theme-light and
 * .inverse must resolve every role to exactly what the system does in that scheme.
 * Before this architecture they disagreed for 19 themes; one theme-level override in a
 * forced-mode selector is enough to bring that back, and nothing in the yaml shows it.
 *
 * Needs a browser (Chrome or Chromium); skips without one.
 *
 *     node --test tests/styles/consistency.test.mjs
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCss, tokenNames, isRole, launchBrowser, pageHtml, setTheme, readContexts } from "./lib/tools.mjs";

test("consistency: forced modes, nested containers, .theme-* and .inverse agree with the system", async (t) => {
  const browser = await launchBrowser();
  if (!browser) {
    // A guard that skips itself in CI guards nothing.
    if (process.env.CI) assert.fail("no Chrome or Chromium available in CI");
    return t.skip("no Chrome or Chromium available");
  }
  try {
    const { standard, themes } = buildCss();
    const tokens = tokenNames(standard, ...Object.values(themes)).filter(isRole);
    const failures = [];

    const expectations = [
      // [system scheme, context, scheme it must show]
      ["dark", "forced-light", "light"], ["light", "forced-dark", "dark"],
      ["light", "system · nested [data-theme]", "light"], ["dark", "system · nested [data-theme]", "dark"],
      ["light", "system · .theme-dark", "dark"], ["dark", "system · .theme-light", "light"],
      ["light", "system · .inverse", "dark"], ["dark", "system · .inverse", "light"],
      ["light", "forced-dark · .inverse", "light"],
    ];

    const page = await browser.newPage();
    await page.setContent(pageHtml(standard, "", "default"));

    const check = async ([theme, css]) => {
      await setTheme(page, css);
      const seen = {};
      for (const systemScheme of ["light", "dark"]) {
        await page.emulateMedia({ colorScheme: systemScheme });
        const want = ["system", ...expectations.filter(([sys]) => sys === systemScheme).map(([, context]) => context)];
        seen[systemScheme] = await readContexts(page, { tokens, theme, want });
      }

      // What each scheme looks like when the system itself asks for it.
      const reference = { light: seen.light.system, dark: seen.dark.system };
      for (const [systemScheme, context, shows] of expectations) {
        const got = seen[systemScheme][context];
        if (!got) continue;
        const wrong = tokens.filter((tk) => got[tk] !== reference[shows][tk]);
        if (wrong.length) failures.push(`${theme}: [${context}] under a ${systemScheme} system should show ${shows}, ${wrong.length} roles differ (${wrong.slice(0, 4).join(", ")})`);
      }
    };

    for (const entry of Object.entries(themes)) await check(entry);
    await page.close();
    failures.sort();
    assert.deepEqual(failures, [], `\n${failures.join("\n")}`);
  } finally {
    await browser.close();
  }
});
