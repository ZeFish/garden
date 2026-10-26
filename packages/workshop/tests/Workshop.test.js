import { describe, it, expect, afterEach, vi } from "vitest";
import { mount, unmount, flushSync, tick } from "svelte";
import Workshop from "../Workshop.svelte";
import { COMMANDS, STATE_EVENT, sendCommand, currentState } from "../protocol.js";
import { readSession, updateSession, updatePrefs } from "../lib/store.js";

let instance;
const open = (props = {}) => {
  instance = mount(Workshop, { target: document.body, props });
  flushSync();
  return instance;
};
/** Let effects, animation frames and pending async work (dynamic imports) finish. */
const settle = async () => {
  await tick();
  flushSync();
  await new Promise((r) => requestAnimationFrame(r));
  await new Promise((r) => setTimeout(r, 15));
  flushSync();
};
const panel = () => document.querySelector('[aria-label="Design Workshop"]');
const trigger = () => document.querySelector('[aria-label="Open Design Workshop"]');

afterEach(() => {
  if (instance) unmount(instance);
  instance = undefined;
});

describe("the panel's lifecycle", () => {
  it("starts dormant: a trigger, no panel, state announced on <html>", async () => {
    open();
    await settle();
    expect(trigger()).not.toBeNull();
    expect(panel()).toBeNull();
    expect(currentState()).toBe("dormant");
  });

  it("opens and closes on commands, announcing each state", async () => {
    open();
    const states = [];
    window.addEventListener(STATE_EVENT, (e) => states.push(e.detail.state));
    sendCommand(COMMANDS.open);
    await settle();
    expect(panel()).not.toBeNull();
    expect(currentState()).toBe("open");
    sendCommand(COMMANDS.close);
    await settle();
    expect(currentState()).toBe("dormant");
    expect(states).toContain("open");
    expect(states).toContain("dormant");
  });

  it("toggle opens pinned, then closes", async () => {
    open();
    sendCommand(COMMANDS.toggle);
    await settle();
    expect(panel()?.hasAttribute("data-pinned")).toBe(true);
    sendCommand(COMMANDS.toggle);
    await settle();
    expect(currentState()).toBe("dormant");
  });

  it("cycle: open+pin, then (already pinned) collapse", async () => {
    open();
    sendCommand(COMMANDS.cycle);
    await settle();
    expect(currentState()).toBe("open");
    expect(panel()?.hasAttribute("data-pinned")).toBe(true);
    sendCommand(COMMANDS.cycle);
    await settle();
    expect(currentState()).toBe("dormant");
  });

  it("Escape closes an open panel", async () => {
    open();
    sendCommand(COMMANDS.open);
    await settle();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await settle();
    expect(currentState()).toBe("dormant");
  });

  it("removes its listeners and state when unmounted", async () => {
    open();
    sendCommand(COMMANDS.open);
    await settle();
    unmount(instance);
    instance = undefined;
    expect(document.documentElement.dataset.workshopState).toBeUndefined();
    sendCommand(COMMANDS.open); // nobody listens any more
    await settle();
    expect(panel()).toBeNull();
  });
});

describe("one Workshop per page", () => {
  it("a second instance renders nothing and relays its props as commands", async () => {
    open();
    const second = mount(Workshop, { target: document.body, props: { open: true } });
    flushSync();
    await settle();
    expect(document.querySelectorAll('[aria-label="Open Design Workshop"], [aria-label="Design Workshop"]').length).toBe(1);
    expect(currentState()).toBe("open");
    unmount(second);
  });
});

describe("persistence", () => {
  it("restores the panel, pin and overrides saved for this tab", async () => {
    updateSession({ panel: "open", pinned: true, overrides: { "--radius": "calc(var(--space) * 2)" } });
    open();
    await settle();
    expect(currentState()).toBe("open");
    expect(panel()?.hasAttribute("data-pinned")).toBe(true);
    expect(document.documentElement.style.getPropertyValue("--radius")).toBe("calc(var(--space) * 2)");
  });

  it("writes the panel state into the session record, not into loose keys", async () => {
    open();
    sendCommand(COMMANDS.open);
    await settle();
    expect(readSession().panel).toBe("open");
    expect([...Array(sessionStorage.length).keys()].map((i) => sessionStorage.key(i))).toEqual(["stnd:workshop"]);
  });
});

describe("tabs: Info, Typography, Layout, Color", () => {
  const tabs = () => [...document.querySelectorAll('[role="tab"]')];
  const labels = () => tabs().map((b) => b.getAttribute("aria-label"));
  const selected = () => tabs().find((b) => b.getAttribute("aria-selected") === "true")?.getAttribute("aria-label");
  async function opened() {
    open();
    sendCommand(COMMANDS.open);
    await settle();
  }
  const go = async (label) => {
    tabs().find((b) => b.getAttribute("aria-label") === label).click();
    await settle();
  };

  it("are ordered Info, Typography, Layout, Color (icons, named for assistive tech), and open on Info", async () => {
    await opened();
    expect(labels()).toEqual(["Info", "Typography", "Layout", "Color"]);
    expect(selected()).toBe("Info");
  });

  it("remember the last tab", async () => {
    updatePrefs({ tab: "colors" });
    await opened();
    expect(selected()).toBe("Color");
  });

  it("Info: theme, page facts, debug layer and docs", async () => {
    await opened();
    expect(document.querySelector("#workshop-preset")).not.toBeNull();
    const facts = document.querySelector(".workshop-facts").textContent;
    expect(facts).toMatch(/Viewport/);
    expect(facts).toMatch(/\d+px/);
    expect(facts).toMatch(/Scheme/);
    expect(document.querySelector("#workshop-debug-overlays")).not.toBeNull();
    expect(document.querySelector('input[type="search"]')).not.toBeNull();
  });

  it("the header no longer carries the viewport badges", async () => {
    await opened();
    expect(document.querySelector(".panel-head").textContent).not.toMatch(/\d+px/);
  });

  it("Color: a light / dark toggle drives the scheme", async () => {
    await opened();
    await go("Color");
    const button = (name) => [...document.querySelectorAll('[aria-label="Color scheme"] button')].find((b) => b.textContent.trim() === name);
    expect(button("Auto").getAttribute("aria-pressed")).toBe("true");
    button("Dark").click();
    await settle();
    expect(document.documentElement.getAttribute("data-workshop-scheme")).toBe("dark");
    expect(button("Dark").getAttribute("aria-pressed")).toBe("true");
    expect(readSession().scheme).toBe("dark");
    button("Light").click();
    await settle();
    expect(document.documentElement.getAttribute("data-workshop-scheme")).toBe("light");
  });

  it("Color: the whole palette is editable, per scheme", async () => {
    await opened();
    await go("Color");
    const hues = ["red", "orange", "yellow", "green", "cyan", "blue", "magenta", "purple", "pink", "brown"];
    for (const hue of hues) expect(document.querySelector(`#workshop-hue-${hue}-text`), hue).not.toBeNull();
    const red = document.querySelector("#workshop-hue-red-text");
    red.value = "oklch(0.6 0.2 27)";
    red.dispatchEvent(new Event("input", { bubbles: true }));
    await settle();
    expect(document.documentElement.style.getPropertyValue("--color-light-red")).toBe("oklch(0.6 0.2 27)");
    expect(readSession().overrides["--color-light-red"]).toBe("oklch(0.6 0.2 27)");
    // in the dark scheme the same hue edits its dark token
    [...document.querySelectorAll('[aria-label="Color scheme"] button')].find((b) => b.textContent.trim() === "Dark").click();
    await settle();
    const dark = document.querySelector("#workshop-hue-blue-text");
    dark.value = "oklch(0.7 0.15 250)";
    dark.dispatchEvent(new Event("input", { bubbles: true }));
    await settle();
    expect(document.documentElement.style.getPropertyValue("--color-dark-blue")).toBe("oklch(0.7 0.15 250)");
  });

  it("Color: one inline picker at a time, under the colour it edits", async () => {
    await opened();
    await go("Color");
    document.querySelector('[aria-label="Pick background color"]').click();
    await settle();
    expect(document.querySelectorAll(".workshop-picker-panel").length).toBe(1);
    expect(document.querySelector(".workshop-picker-role").textContent).toBe("Background");
    document.querySelector('[aria-label="Pick red color"]').click();
    await settle();
    expect(document.querySelectorAll(".workshop-picker-panel").length).toBe(1);
    expect(document.querySelector(".workshop-picker-role").textContent).toBe("Red");
    expect(document.querySelector(".workshop-picker-presets")).toBeNull(); // hues have no presets
  });
});

describe("layout, contrast, before/after and frontmatter", () => {
  const tab = async (label) => {
    [...document.querySelectorAll('[role="tab"]')].find((b) => b.getAttribute("aria-label") === label).click();
    await settle();
  };
  async function opened(label) {
    open();
    sendCommand(COMMANDS.open);
    await settle();
    if (label) await tab(label);
  }
  const drag = async (selector, value) => {
    const el = document.querySelector(selector);
    el.value = String(value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    await settle();
  };
  const html = () => document.documentElement.style;

  it("Typography keeps type; page, shape and motion live under Layout", async () => {
    await opened("Typography");
    expect(document.querySelector("#workshop-font-size")).not.toBeNull();
    expect(document.querySelector("#workshop-radius")).toBeNull();
    await tab("Layout");
    for (const id of ["page-max", "reading-width", "gap-body", "rhythm-gap", "radius", "radius-sm", "radius-lg", "stroke", "dur-fast", "dur-standard", "dur-slow"]) {
      expect(document.querySelector(`#workshop-${id}`), id).not.toBeNull();
    }
  });

  it("Layout sliders write their token in the token's own unit", async () => {
    await opened("Layout");
    await drag("#workshop-page-max", 1200);
    expect(html().getPropertyValue("--page-max-width")).toBe("1200px");
    await drag("#workshop-reading-width", 40);
    expect(html().getPropertyValue("--reading-width")).toBe("40rem");
    await drag("#workshop-dur-fast", 200);
    expect(html().getPropertyValue("--duration-fast")).toBe("200ms");
    await drag("#workshop-radius", 2);
    expect(html().getPropertyValue("--radius")).toBe("calc(var(--space) * 2)");
    expect(readSession().overrides["--page-max-width"]).toBe("1200px");
  });

  it("Color shows the WCAG contrast of each colour against the background", async () => {
    await opened("Color");
    const type = async (id, value) => {
      const input = document.querySelector(id);
      input.value = value;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await settle();
    };
    await type("#workshop-bg-text", "oklch(1 0 0)");
    await type("#workshop-fg-text", "oklch(0 0 0)");
    const rows = () => Object.fromEntries([...document.querySelectorAll("section, details")].flatMap((d) => (d.querySelector("summary")?.textContent === "Contrast" ? [...d.querySelectorAll("dt")].map((dt) => [dt.textContent, dt.nextElementSibling]) : [])));
    expect(rows().Text.textContent).toMatch(/21\.0 : 1 · AAA/);
    expect(rows().Text.getAttribute("data-grade")).toBe("AAA");
    expect(Object.keys(rows()).length).toBe(12); // text, accent and the ten hues
  });

  it("Before shows the page without the changes; releasing brings them back", async () => {
    await opened("Typography");
    const before = () => [...document.querySelectorAll("footer button")].find((b) => b.textContent.trim() === "Before");
    expect(before().disabled).toBe(true); // nothing to compare yet
    await drag("#workshop-font-size", 1.3);
    expect(before().disabled).toBe(false);
    sendCommand(COMMANDS.compareStart);
    await settle();
    expect(html().getPropertyValue("--font-text-size")).toBe("");
    expect(document.querySelector(".panel-brand").textContent).toContain("original");
    sendCommand(COMMANDS.compareEnd);
    await settle();
    expect(html().getPropertyValue("--font-text-size")).toBe("1.3rem");
    expect(document.querySelector(".panel-brand").textContent).not.toContain("original");
    expect(readSession().overrides["--font-text-size"]).toBe("1.3rem"); // comparing never edits what is saved
  });

  it("Before also puts back the page's own theme and scheme", async () => {
    document.documentElement.setAttribute("data-theme", "mono");
    await opened("Color");
    [...document.querySelectorAll('[aria-label="Color scheme"] button')].find((b) => b.textContent.trim() === "Dark").click();
    await settle();
    expect(document.documentElement.getAttribute("data-workshop-scheme")).toBe("dark");
    sendCommand(COMMANDS.compareStart);
    await settle();
    expect(document.documentElement.hasAttribute("data-workshop-scheme")).toBe(false);
    expect(document.documentElement.getAttribute("data-theme")).toBe("mono");
    sendCommand(COMMANDS.compareEnd);
    await settle();
    expect(document.documentElement.getAttribute("data-workshop-scheme")).toBe("dark");
  });

  it("Copy Frontmatter writes the note keys the framework accepts", async () => {
    const written = [];
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText: (text) => written.push(text) } });
    await opened("Layout");
    await drag("#workshop-reading-width", 40);
    await drag("#workshop-dur-fast", 200);
    [...document.querySelectorAll("footer button")].find((b) => b.textContent.trim() === "Frontmatter").click();
    await settle();
    vi.unstubAllGlobals();
    expect(written[0]).toBe("---\nreading-width: 40rem\n# --duration-fast: 200ms  (no frontmatter key; use the CSS export)\n---\n");
  });
});

describe("the debug layer is shared with the other switches", () => {
  const layer = () => document.documentElement.classList.contains("stnd-debug");

  it("a layer the dev toolbar restored is kept when the Workshop mounts (it used to be switched off)", async () => {
    sessionStorage.setItem("stnd-debug-mode", "true"); // what the toolbar left for this tab
    open();
    await settle();
    expect(layer()).toBe(true);
    sendCommand(COMMANDS.open);
    await settle();
    expect(document.querySelector("#workshop-debug-overlays").checked).toBe(true);
  });

  it("a layer switched on elsewhere shows up in the panel, and the panel's switch is announced", async () => {
    open();
    sendCommand(COMMANDS.open);
    await settle();
    const { setDebugLayer } = await import("../debug.js");
    setDebugLayer(true); // the toolbar or ::debug
    await settle();
    expect(document.querySelector("#workshop-debug-overlays").checked).toBe(true);
    const announced = [];
    window.addEventListener("stnd:debug-layer", (e) => announced.push(e.detail.on));
    document.querySelector("#workshop-debug-overlays").click();
    await settle();
    expect(layer()).toBe(false);
    expect(announced).toEqual([false]);
  });

  it("Reset turns the layer off", async () => {
    open();
    sendCommand(COMMANDS.toggleDebug);
    await settle();
    sendCommand(COMMANDS.open);
    await settle();
    [...document.querySelectorAll("footer button")].find((b) => /^Reset/.test(b.textContent.trim())).click();
    await settle();
    expect(layer()).toBe(false);
  });
});

describe("vanilla structure", () => {
  async function opened() {
    open();
    sendCommand(COMMANDS.open);
    await settle();
  }

  it("is the framework's own panel, tab group and micro-headings", async () => {
    await opened();
    const panel = document.querySelector('[aria-label="Design Workshop"]');
    expect(panel.classList.contains("panel")).toBe(true);
    expect(panel.getAttribute("data-position")).toBe("right");
    expect(panel.querySelector(".panel-head")).not.toBeNull();
    expect(panel.querySelector('.btn-group[role="tablist"]')).not.toBeNull();
    expect(panel.querySelectorAll("summary.panel-group").length).toBeGreaterThan(0);
  });

  it("sections are native <details>; a closed one is remembered", async () => {
    await opened();
    const details = document.querySelector("details");
    expect(details.open).toBe(true);
    details.open = false;
    details.dispatchEvent(new Event("toggle"));
    await settle();
    expect(Object.values(readSession().sections)).toEqual([false]);
  });

  it("controls are plain elements: range, select, search, switch", async () => {
    await opened();
    expect(document.querySelector("select#workshop-preset")).not.toBeNull();
    expect(document.querySelector('input[type="search"]')).not.toBeNull();
    expect(document.querySelector('input[type="checkbox"][role="switch"]')).not.toBeNull();
  });
});

describe("docs search", () => {
  const results = [{ title: "Hooks & Extension Points", description: "", url: "https://stnd.build/manual/modules/hooks", chapter: "Modules" }];
  async function search(value) {
    open();
    sendCommand(COMMANDS.open);
    await settle();
    const input = document.querySelector('input[type="search"]');
    input.value = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await new Promise((r) => setTimeout(r, 320)); // the debounce
    await settle();
  }
  afterEach(() => vi.unstubAllGlobals());

  it("lists matching pages as links to the manual", async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({ results }) }));
    vi.stubGlobal("fetch", fetchMock);
    await search("hooks");
    expect(fetchMock.mock.calls[0][0]).toBe("https://stnd.build/api/search?q=hooks&limit=8");
    const link = document.querySelector(".workshop-results a");
    expect(link.getAttribute("href")).toBe("https://stnd.build/manual/modules/hooks");
    expect(link.textContent).toContain("Hooks & Extension Points");
  });

  it("says so when nothing matches, and when the docs are unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ results: [] }) })));
    await search("zzz");
    expect(document.body.textContent).toContain("No page matches");
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    const input = document.querySelector('input[type="search"]');
    input.value = "again";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await new Promise((r) => setTimeout(r, 320));
    await settle();
    expect(document.body.textContent).toContain("unreachable");
  });

  it("does not search for an empty query", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await search("   ");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("editing tokens", () => {
  async function opened(tab) {
    open();
    sendCommand(COMMANDS.open);
    await settle();
    if (tab) {
      [...document.querySelectorAll('[role="tab"]')].find((b) => b.getAttribute("aria-label") === tab)?.click();
      await settle();
    }
  }

  it("a slider writes the tokens it owns and records the override", async () => {
    await opened("Typography");
    const slider = document.querySelector("#workshop-font-size");
    expect(slider, "font-size slider").not.toBeNull();
    slider.value = "1.2";
    slider.dispatchEvent(new Event("input", { bubbles: true }));
    await settle();
    expect(document.documentElement.style.getPropertyValue("--font-text-size")).toBe("1.2rem");
    expect(readSession().overrides["--font-text-size"]).toBe("1.2rem");
  });

  it("choosing a theme sets it, clears overrides, and writes the site cookie", async () => {
    updateSession({ overrides: { "--radius": "calc(var(--space) * 2)" } });
    await opened();
    const select = document.querySelector("#workshop-preset");
    select.value = "editorial";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    await settle();
    expect(document.documentElement.getAttribute("data-theme")).toBe("editorial");
    expect(document.cookie).toContain("stnd_theme=editorial");
    expect(document.documentElement.style.getPropertyValue("--radius")).toBe("");
    expect(readSession().overrides).toBeUndefined();
    expect(readSession().theme).toBe("editorial");
  });

  it("Reset clears the Workshop's tokens but leaves the app's own inline styles alone", async () => {
    document.documentElement.style.setProperty("--app-owned", "42");
    await opened("Typography");
    const slider = document.querySelector("#workshop-font-size");
    slider.value = "1.3";
    slider.dispatchEvent(new Event("input", { bubbles: true }));
    await settle();
    expect(document.documentElement.style.getPropertyValue("--font-text-size")).toBe("1.3rem");
    const reset = [...document.querySelectorAll("footer button")].find((b) => /^Reset/.test(b.textContent.trim()));
    reset.click();
    await settle();
    expect(document.documentElement.style.getPropertyValue("--font-text-size")).toBe("");
    expect(document.documentElement.style.getPropertyValue("--app-owned")).toBe("42");
  });

  it("the debug command toggles the layer and remembers it under the key the dev toolbar uses", async () => {
    open();
    sendCommand(COMMANDS.toggleDebug);
    await settle();
    expect(document.documentElement.classList.contains("stnd-debug")).toBe(true);
    expect(sessionStorage.getItem("stnd-debug-mode")).toBe("true");
    sendCommand(COMMANDS.toggleDebug);
    await settle();
    expect(document.documentElement.classList.contains("stnd-debug")).toBe(false);
  });
});

describe("third parties", () => {
  it("loads nothing from a third party until a family is chosen", async () => {
    open();
    sendCommand(COMMANDS.open);
    await settle();
    expect(document.querySelector('link[href^="http"]')).toBeNull();
  });

  it("choosing a Google Font adds exactly one stylesheet; installed and system families add none", async () => {
    open();
    sendCommand(COMMANDS.open);
    await settle();
    const { loadGoogleFont } = await import("../lib/google-fonts.js");
    expect(loadGoogleFont("Inter", ["Inter"])).toBeNull(); // installed via @stnd/fonts
    expect(loadGoogleFont("Georgia")).toBeNull(); // system
    expect(loadGoogleFont("Lora")).toContain("family=Lora");
    expect(loadGoogleFont("Lora")).toBeNull(); // already added
    expect(document.querySelectorAll("link[data-workshop-font]").length).toBe(1);
  });
});

describe("the reading column", () => {
  async function layoutTab() {
    open();
    sendCommand(COMMANDS.open);
    await settle();
    [...document.querySelectorAll('[role="tab"]')].find((b) => b.getAttribute("aria-label") === "Layout").click();
    await settle();
  }
  const prose = () => document.querySelector(".prose");
  const toggle = () => document.getElementById("workshop-prose-left");

  afterEach(() => {
    document.body.querySelectorAll(".prose").forEach((el) => el.remove());
    sessionStorage.clear();
  });

  it("puts .left on every .prose, remembers it, and Before / Reset give the page's own back", async () => {
    document.body.insertAdjacentHTML("afterbegin", '<main class="prose rhythm"></main><article class="prose left"></article>');
    await layoutTab();
    expect(toggle().checked).toBe(true); // the page already has one left-aligned
    toggle().checked = false;
    toggle().dispatchEvent(new Event("change", { bubbles: true }));
    await settle();
    expect([...document.querySelectorAll(".prose")].some((el) => el.classList.contains("left"))).toBe(false);
    expect(readSession().proseLeft).toBe(false);

    // Before: the page as it was (the second element had .left)
    const before = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Before");
    before.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    await settle();
    expect(document.querySelector("article.prose").classList.contains("left")).toBe(true);
    expect(document.querySelector("main.prose").classList.contains("left")).toBe(false);
    before.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
    await settle();
    expect(document.querySelector("article.prose").classList.contains("left")).toBe(false);

    // Switching it on reaches every container
    toggle().checked = true;
    toggle().dispatchEvent(new Event("change", { bubbles: true }));
    await settle();
    expect(document.querySelector("main.prose").classList.contains("left")).toBe(true);

    const reset = [...document.querySelectorAll("button")].find((b) => b.textContent.trim().startsWith("Reset"));
    reset.click();
    await settle();
    expect(document.querySelector("main.prose").classList.contains("left")).toBe(false);
    expect(document.querySelector("article.prose").classList.contains("left")).toBe(true);
    expect(readSession().proseLeft).toBeUndefined();
  });

  it("is disabled on a page with no .prose", async () => {
    await layoutTab();
    expect(toggle().disabled).toBe(true);
  });
});
