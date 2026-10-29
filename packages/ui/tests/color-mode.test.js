import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  CHANGE_EVENT,
  MODES,
  STORAGE_KEY,
  isMode,
  nextMode,
  readMode,
  readStoredMode,
  resolveMode,
  setMode,
  watchMode,
} from "../color-mode.js";

const root = () => document.documentElement;

beforeEach(() => {
  localStorage.clear();
  root().removeAttribute("data-color-mode");
});
afterEach(() => root().removeAttribute("data-color-mode"));

describe("the modes", () => {
  it("are auto, light and dark, and cycle in that order", () => {
    expect(MODES).toEqual(["auto", "light", "dark"]);
    expect(nextMode("auto")).toBe("light");
    expect(nextMode("light")).toBe("dark");
    expect(nextMode("dark")).toBe("auto");
    expect(nextMode("nonsense")).toBe("auto");
  });

  it("knows a mode from anything else", () => {
    expect(isMode("dark")).toBe(true);
    expect(isMode("sepia")).toBe(false);
    expect(isMode(undefined)).toBe(false);
  });
});

describe("setMode", () => {
  it("sets the attribute and remembers the choice", () => {
    setMode("dark");
    expect(root().getAttribute("data-color-mode")).toBe("dark");
    expect(localStorage.getItem(STORAGE_KEY)).toBe("dark");
  });

  it("leaves the remembering to the caller on request", () => {
    setMode("light", { storage: "none" });
    expect(root().getAttribute("data-color-mode")).toBe("light");
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("remembers in any storage it is given", () => {
    const kept = {};
    setMode("dark", { storage: { setItem: (k, v) => (kept[k] = v) } });
    expect(kept[STORAGE_KEY]).toBe("dark");
  });

  it("tells the document, with the mode", () => {
    const heard = [];
    document.addEventListener(CHANGE_EVENT, (e) => heard.push(e.detail.mode), { once: true });
    setMode("dark");
    expect(heard).toEqual(["dark"]);
  });

  it("refuses a mode that does not exist", () => {
    expect(() => setMode("sepia")).toThrow(RangeError);
  });

  it("is not stopped by a storage that throws", () => {
    const broken = { setItem() { throw new Error("quota"); } };
    expect(() => setMode("dark", { storage: broken })).not.toThrow();
    expect(root().getAttribute("data-color-mode")).toBe("dark");
  });
});

describe("reading it back", () => {
  it("prefers what the page carries over what is stored", () => {
    localStorage.setItem(STORAGE_KEY, "light");
    root().setAttribute("data-color-mode", "dark");
    expect(readMode()).toBe("dark");
  });

  it("falls back to the stored choice, then to auto", () => {
    expect(readMode()).toBe("auto");
    localStorage.setItem(STORAGE_KEY, "light");
    expect(readMode()).toBe("light");
  });

  it("ignores a stored value that is not a mode", () => {
    localStorage.setItem(STORAGE_KEY, "purple");
    expect(readStoredMode()).toBeNull();
  });

  it("still reads the key earlier code used, so nobody loses their choice", () => {
    localStorage.setItem("color-mode", "dark");
    expect(readStoredMode()).toBe("dark");
    localStorage.setItem(STORAGE_KEY, "light");
    expect(readStoredMode()).toBe("light");
  });
});

describe("resolveMode", () => {
  const win = (dark) => ({ matchMedia: () => ({ matches: dark }) });
  it("leaves a chosen mode alone and resolves auto by the system", () => {
    expect(resolveMode("light", win(true))).toBe("light");
    expect(resolveMode("auto", win(true))).toBe("dark");
    expect(resolveMode("auto", win(false))).toBe("light");
  });
});

describe("watchMode", () => {
  it("hears a change, whoever made it, until it is stopped", async () => {
    const heard = [];
    const stop = watchMode((m) => heard.push(m));
    root().setAttribute("data-color-mode", "dark");
    await Promise.resolve();
    await new Promise((r) => setTimeout(r, 0));
    expect(heard).toEqual(["dark"]);
    stop();
    root().setAttribute("data-color-mode", "light");
    await new Promise((r) => setTimeout(r, 0));
    expect(heard).toEqual(["dark"]);
  });
});
