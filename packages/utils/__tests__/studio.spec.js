import { describe, expect, it } from "vitest";
import { STUDIO, isStudio, siblings } from "../studio.js";

describe("studio", () => {
  it("lists every branch when you are on none of them", () => {
    expect(siblings().map((b) => b.id)).toEqual(["reveal", "garden", "standard"]);
    expect(siblings("https://example.com").length).toBe(3);
  });

  it("leaves out the site you are on, whatever the path or www", () => {
    expect(siblings("https://reveal.photos/manual/").map((b) => b.id)).toEqual(["garden", "standard"]);
    expect(siblings("https://www.standard.garden").map((b) => b.id)).toEqual(["reveal", "standard"]);
  });

  it("recognises the studio's own site", () => {
    expect(isStudio("https://utopie.studio/")).toBe(true);
    expect(isStudio("https://reveal.photos")).toBe(false);
    expect(isStudio()).toBe(false);
  });

  it("gives every branch an address and a sentence", () => {
    for (const b of STUDIO.branches) {
      expect(b.url).toMatch(/^https:\/\//);
      expect(b.line.length).toBeGreaterThan(10);
    }
  });
});
