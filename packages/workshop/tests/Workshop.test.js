import { describe, it, expect, afterEach, vi } from "vitest";
import { mount, unmount, flushSync, tick } from "svelte";
import Workshop from "../Workshop.svelte";
import { COMMANDS, STATE_EVENT, sendCommand, currentState } from "../protocol.js";
import { readSession, updateSession } from "../lib/store.js";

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

describe("editing tokens", () => {
  async function opened(tab) {
    open();
    sendCommand(COMMANDS.open);
    await settle();
    if (tab) {
      [...document.querySelectorAll('[role="tab"]')].find((b) => b.textContent.trim() === tab)?.click();
      await settle();
    }
  }

  it("a slider writes the tokens it owns and records the override", async () => {
    await opened("Type");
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
    await opened("Type");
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

  it("the debug command toggles the overlay class and persists it", async () => {
    open();
    sendCommand(COMMANDS.toggleDebug);
    await settle();
    expect(document.documentElement.classList.contains("stnd-debug")).toBe(true);
    expect(readSession().debug).toBe(true);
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
