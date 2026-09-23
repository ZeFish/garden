import { describe, it, expect } from "vitest";
import { generateAvatarSvg, generateAvatarData, getAvatarPalette, VARIANTS } from "./avatar.js";

describe("Procedural Avatar Engine (@stnd/art)", () => {
  it("produces deterministic output for the same seed", () => {
    const svg1 = generateAvatarSvg({ seed: "alice" });
    const svg2 = generateAvatarSvg({ seed: "alice" });
    expect(svg1).toBe(svg2);
  });

  it("produces different output for different seeds", () => {
    const svgAlice = generateAvatarSvg({ seed: "alice" });
    const svgBob = generateAvatarSvg({ seed: "bob" });
    expect(svgAlice).not.toBe(svgBob);
  });

  it("supports all procedural variants without throwing", () => {
    for (const variant of VARIANTS) {
      const data = generateAvatarData({ seed: "francis", variant });
      expect(data.variant).toBe(variant);
      expect(data.svg).toContain("<svg");
      expect(data.svg).toContain("</svg>");
    }
  });

  it("includes monogram overlay when showInitials is true", () => {
    const svgWithInitials = generateAvatarSvg({
      seed: "francis",
      initials: "FF",
      showInitials: true,
    });
    expect(svgWithInitials).toContain("avatar-monogram");
    expect(svgWithInitials).toContain("FF");
  });

  it("omits monogram overlay when showInitials is false", () => {
    const svgWithoutInitials = generateAvatarSvg({
      seed: "francis",
      initials: "FF",
      showInitials: false,
    });
    expect(svgWithoutInitials).not.toContain("avatar-monogram");
  });

  it("derives valid OKLCH palettes", () => {
    const palette = getAvatarPalette("garden-tester");
    expect(palette.bg).toContain("oklch(");
    expect(palette.colors.length).toBe(4);
    for (const c of palette.colors) {
      expect(c).toContain("oklch(");
    }
  });
});
