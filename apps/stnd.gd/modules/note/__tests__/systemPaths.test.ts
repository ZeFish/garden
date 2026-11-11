import { describe, it, expect } from "vitest";
import { isSystemPath } from "../systemPaths";

describe("isSystemPath", () => {
  it("detects exact system path matches", () => {
    expect(isSystemPath("pro")).toBe(true);
    expect(isSystemPath("terms")).toBe(true);
    expect(isSystemPath("privacy")).toBe(true);
    expect(isSystemPath("mycelium")).toBe(true);
    expect(isSystemPath("404")).toBe(true);
    expect(isSystemPath("standard")).toBe(true);
  });

  it("detects subpaths under system paths", () => {
    expect(isSystemPath("pro/subpage")).toBe(true);
    expect(isSystemPath("_astro/client.js")).toBe(true);
    expect(isSystemPath(".well-known/assetlinks.json")).toBe(true);
    expect(isSystemPath("node_modules/package/index.js")).toBe(true);
  });

  it("detects technical file extensions", () => {
    expect(isSystemPath("bundle.js")).toBe(true);
    expect(isSystemPath("style.css")).toBe(true);
    expect(isSystemPath("data.json")).toBe(true);
    expect(isSystemPath("app.webmanifest")).toBe(true);
  });

  it("does NOT false-positive on notes with words starting with system prefixes (e.g. produit, projet, prompt)", () => {
    expect(isSystemPath("produit-beurre-de-bois-cire-d-abeille-et-huile-minerale")).toBe(false);
    expect(isSystemPath("projet-atelier-bois")).toBe(false);
    expect(isSystemPath("profil-artisan")).toBe(false);
    expect(isSystemPath("programmation-astucieuse")).toBe(false);
    expect(isSystemPath("prompt-engineering")).toBe(false);
    expect(isSystemPath("standardisation-des-normes")).toBe(false);
    expect(isSystemPath("terms-and-conditions")).toBe(false);
  });

  it("handles empty or falsy paths cleanly", () => {
    expect(isSystemPath("")).toBe(false);
    expect(isSystemPath(null as any)).toBe(false);
    expect(isSystemPath(undefined as any)).toBe(false);
  });
});
