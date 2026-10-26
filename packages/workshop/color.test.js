import { test } from "node:test";
import assert from "node:assert/strict";
import {
  clamp,
  srgbToLinear,
  linearToSrgb,
  rgbToOklch,
  oklchToRgb,
  rgbToHex,
  formatOklch,
  parseHexString,
  parseOklchString,
  parseRgbString,
  parseCssColor,
} from "./color.js";

test("clamp constraints", () => {
  assert.equal(clamp(5, 0, 10), 5);
  assert.equal(clamp(-2, 0, 10), 0);
  assert.equal(clamp(15, 0, 10), 10);
});

test("linear and sRGB roundtrip", () => {
  for (const v of [0, 0.25, 0.5, 0.75, 1]) {
    const lin = srgbToLinear(v);
    const srgb = linearToSrgb(lin);
    assert.ok(Math.abs(srgb - v) < 1e-4, `Expected ${v}, got ${srgb}`);
  }
});

test("rgbToOklch and oklchToRgb roundtrip", () => {
  // Test white
  const whiteOklch = rgbToOklch(255, 255, 255);
  assert.ok(Math.abs(whiteOklch.L - 1) < 1e-3);
  assert.ok(whiteOklch.C < 1e-3);

  // Test black
  const blackOklch = rgbToOklch(0, 0, 0);
  assert.ok(Math.abs(blackOklch.L) < 1e-3);
  assert.ok(blackOklch.C < 1e-3);

  // Test hex roundtrip for a typical color (#262626)
  const oklch = rgbToOklch(0x26, 0x26, 0x26);
  const back = oklchToRgb(oklch.L, oklch.C, oklch.h);
  assert.equal(rgbToHex(back), "#262626");
});

test("parseHexString", () => {
  assert.deepEqual(parseHexString("#ffffff"), { r: 255, g: 255, b: 255 });
  assert.deepEqual(parseHexString("#000"), { r: 0, g: 0, b: 0 });
  assert.deepEqual(parseHexString("#262626"), { r: 38, g: 38, b: 38 });
  assert.equal(parseHexString("invalid"), null);
});

test("parseOklchString", () => {
  const parsed = parseOklchString("oklch(0.7721 0.0228 96.4)");
  assert.ok(parsed);
  assert.equal(parsed.L, 0.7721);
  assert.equal(parsed.C, 0.0228);
  assert.equal(parsed.h, 96.4);

  const parsedPct = parseOklchString("oklch(75% 0.02 180deg)");
  assert.ok(parsedPct);
  assert.equal(parsedPct.L, 0.75);
});

test("parseCssColor", () => {
  const oklchColor = parseCssColor("oklch(0.7721 0.0228 96.4)");
  assert.ok(oklchColor);
  assert.equal(oklchColor.L, 0.7721);
  assert.equal(oklchColor.C, 0.0228);
  assert.equal(oklchColor.h, 96.4);
  assert.ok(oklchColor.hex.startsWith("#"));

  const hexColor = parseCssColor("#ffffff");
  assert.equal(hexColor.L, 1);
  assert.equal(hexColor.hex, "#ffffff");

  const blackColor = parseCssColor("#000000");
  assert.equal(blackColor.L, 0);
  assert.equal(blackColor.hex, "#000000");
});
