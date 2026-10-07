/**
 * Everything that cannot act looks the same: dimmed to `--opacity-disabled`, never twice.
 *
 * A disabled control, an `aria-disabled` element, a `<fieldset disabled>` zone and an `[inert]`
 * zone all dim to the one token; a control inside a disabled zone is not dimmed a second time.
 * Checked in a real browser, on the computed style, for every kind of form control.
 *
 *     node --test tests/styles/disabled.test.mjs
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCss, launchBrowser, pageHtml } from "./lib/tools.mjs";

const CONTROLS = [
  `<button id="c0" disabled>b</button>`,
  `<input id="c1" type="text" disabled>`,
  `<input id="c2" type="checkbox" disabled>`,
  `<input id="c3" type="radio" disabled>`,
  `<input id="c4" type="checkbox" role="switch" disabled>`,
  `<input id="c5" type="range" disabled>`,
  `<input id="c6" type="color" disabled>`,
  `<select id="c7" disabled><option>a</option></select>`,
  `<textarea id="c8" disabled></textarea>`,
];

test("disabled: every control dims to one token, and a disabled zone dims once", async (t) => {
  const browser = await launchBrowser();
  if (!browser) {
    if (process.env.CI) assert.fail("no Chrome or Chromium available in CI");
    return t.skip("no Chrome or Chromium available");
  }
  try {
    const { standard } = buildCss();
    const page = await browser.newPage();
    await page.setContent(pageHtml(standard, "", "default"));
    const out = await page.evaluate((controls) => {
      const host = document.createElement("div");
      host.innerHTML = [
        ...controls,
        `<span id="aria" aria-disabled="true">x</span>`,
        `<fieldset id="zone" disabled><label>l</label><input id="inside" type="text"><button id="insideb">b</button></fieldset>`,
        `<div id="inert" inert><input id="inertin" type="text"></div>`,
        `<input id="enabled" type="text">`,
      ].join("");
      document.body.append(host);
      const token = getComputedStyle(document.documentElement).getPropertyValue("--opacity-disabled").trim();
      const op = (id) => getComputedStyle(document.getElementById(id)).opacity;
      return {
        token,
        controls: controls.map((_, i) => op(`c${i}`)),
        aria: op("aria"),
        zone: op("zone"),
        inside: op("inside"),
        insideb: op("insideb"),
        inert: op("inert"),
        inertin: op("inertin"),
        enabled: op("enabled"),
      };
    }, CONTROLS);

    assert.equal(out.token, "0.4", "the token exists");
    out.controls.forEach((o, i) => assert.equal(o, "0.4", `control ${i} dims to the token (got ${o})`));
    assert.equal(out.aria, "0.4", "aria-disabled dims");
    assert.equal(out.zone, "0.4", "a disabled fieldset dims as a whole");
    assert.equal(out.inside, "1", "a control in a disabled fieldset is not dimmed twice");
    assert.equal(out.insideb, "1", "nor a button");
    assert.equal(out.inert, "0.4", "an inert zone dims as a whole");
    assert.equal(out.inertin, "1", "and not twice");
    assert.equal(out.enabled, "1", "an enabled control is untouched");
    await page.close();
  } finally {
    await browser.close();
  }
});
