import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushSync, mount, unmount } from "svelte";
import ColorModeToggle from "../ColorModeToggle.svelte";
import { STORAGE_KEY } from "../color-mode.js";

let target;
let app;

function render(props = {}) {
  app = mount(ColorModeToggle, { target, props });
  flushSync();
  return target;
}
const root = () => document.documentElement;

beforeEach(() => {
  localStorage.clear();
  root().removeAttribute("data-color-mode");
  globalThis.fetch = vi.fn(() => Promise.resolve({ ok: false, text: () => Promise.resolve("") }));
  target = document.createElement("div");
  document.body.append(target);
});
afterEach(() => {
  if (app) unmount(app);
  app = null;
  target.remove();
});

describe("as a button", () => {
  it("starts from the mode the page carries and says so", () => {
    root().setAttribute("data-color-mode", "dark");
    render();
    const button = target.querySelector("button.color-mode");
    expect(button.dataset.mode).toBe("dark");
    expect(button.getAttribute("aria-label")).toBe("Color mode: Dark");
    expect(button.textContent).toContain("Dark");
  });

  it("cycles auto, light, dark, auto, setting the page and remembering each", () => {
    render();
    const button = target.querySelector("button.color-mode");
    const seen = [];
    for (let i = 0; i < 4; i++) {
      button.click();
      flushSync();
      seen.push([root().getAttribute("data-color-mode"), localStorage.getItem(STORAGE_KEY)]);
    }
    expect(seen).toEqual([["light", "light"], ["dark", "dark"], ["auto", "auto"], ["light", "light"]]);
  });

  it("tells what comes next in its tooltip", () => {
    render();
    expect(target.querySelector("button").title).toBe("Color mode: Auto (Light next)");
  });

  it("can hide its label, for a folded sidebar's own CSS to do the rest", () => {
    render({ showLabel: false });
    expect(target.querySelector(".color-mode-label")).toBeNull();
  });

  it("follows the page when something else changes the mode", async () => {
    render();
    root().setAttribute("data-color-mode", "dark");
    await new Promise((r) => setTimeout(r, 0));
    flushSync();
    expect(target.querySelector("button").dataset.mode).toBe("dark");
  });

  it("speaks the host's words", () => {
    render({ labels: { name: "Thème", auto: "Auto", light: "Clair", dark: "Sombre" } });
    const button = target.querySelector("button");
    expect(button.getAttribute("aria-label")).toBe("Thème: Auto");
    button.click();
    flushSync();
    expect(button.textContent).toContain("Clair");
  });

  it("leaves the remembering to the host when asked, and tells it", () => {
    const chosen = [];
    render({ storage: "none", onchange: (m) => chosen.push(m) });
    target.querySelector("button").click();
    flushSync();
    expect(root().getAttribute("data-color-mode")).toBe("light");
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(chosen).toEqual(["light"]);
  });
});

describe("as a segmented group", () => {
  it("shows the three, marks the current and sets the one that is clicked", () => {
    root().setAttribute("data-color-mode", "light");
    render({ variant: "segmented" });
    const group = target.querySelector('[role="group"]');
    expect(group.getAttribute("aria-label")).toBe("Color mode");
    const buttons = [...group.querySelectorAll("button")];
    expect(buttons.map((b) => b.getAttribute("aria-label"))).toEqual(["Auto", "Light", "Dark"]);
    expect(buttons.map((b) => b.getAttribute("aria-pressed"))).toEqual(["false", "true", "false"]);

    buttons[2].click();
    flushSync();
    expect(root().getAttribute("data-color-mode")).toBe("dark");
    expect(buttons[2].getAttribute("aria-pressed")).toBe("true");
  });
});
