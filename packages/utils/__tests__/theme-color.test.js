import { describe, it, expect } from "vitest";
import {
  normalizeHex,
  lookupThemeColor,
  resolveThemeColor,
} from "../theme-color.js";

describe("theme-color", () => {
  it("normalizes 3-digit and 6-digit hex strings", () => {
    expect(normalizeHex("#abc")).toBe("#aabbcc");
    expect(normalizeHex("#123456")).toBe("#123456");
    expect(normalizeHex("not-a-hex")).toBeNull();
  });

  it("resolves oklch (decimal and percentage), hsl, keywords, and var() indirection", () => {
    const tokens = {
      "color-light-background": "oklch(98% 0.01 90)",
      "color-light-foreground": "oklch(0.2 0.01 90)",
      "color-light-accent": "var(--color-blue)",
      "color-light-blue": "hsl(210, 80%, 50%)",
      "color-dark-background": "black",
      "color-dark-foreground": "white",
    };

    expect(resolveThemeColor(tokens["color-light-background"], tokens, "light")).toMatch(/^#[0-9a-f]{6}$/);
    expect(resolveThemeColor(tokens["color-light-foreground"], tokens, "light")).toMatch(/^#[0-9a-f]{6}$/);
    expect(resolveThemeColor("var(--color-accent)", tokens, "light")).toMatch(/^#[0-9a-f]{6}$/);
    expect(resolveThemeColor("var(--color-dark-background)", tokens, "dark")).toBe("#000000");
    expect(resolveThemeColor("var(--color-dark-foreground)", tokens, "dark")).toBe("#ffffff");
  });

  it("resolves color-mix() and magenta aliases", () => {
    const tokens = {
      "color-light-background": "#ffffff",
      "color-light-foreground": "#000000",
      "color-light-purple": "#8800ff",
    };
    expect(
      resolveThemeColor(
        "color-mix(in srgb, var(--color-light-background) 50%, var(--color-light-foreground))",
        tokens,
        "light",
      ),
    ).toBe("#808080");
    expect(lookupThemeColor(tokens, "magenta", "dark")).toBe("#8800ff");
  });
});
