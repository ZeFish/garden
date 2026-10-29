import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createRawSnippet, flushSync, mount, unmount } from "svelte";
import Tabs from "../Tabs.svelte";

let target;
let app;

const tabs = [
  { id: "a", label: "Alpha" },
  { id: "b", label: "Beta", disabled: true },
  { id: "c", label: "Gamma" },
];
const panel = createRawSnippet((tab) => ({ render: () => `<p class="body">${tab().id}</p>` }));

function render(props = {}) {
  app = mount(Tabs, { target, props: { tabs, label: "Letters", panel, ...props } });
  flushSync();
}
const tabEls = () => [...target.querySelectorAll('[role="tab"]')];
const selected = () => tabEls().filter((t) => t.getAttribute("aria-selected") === "true").map((t) => t.dataset.tab);
const key = (name) => {
  tabEls().find((t) => t.tabIndex === 0).dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true }));
  flushSync();
};

beforeEach(() => {
  target = document.createElement("div");
  document.body.append(target);
});
afterEach(() => {
  if (app) unmount(app);
  app = null;
  target.remove();
});

describe("Tabs", () => {
  it("names the row and selects the first enabled tab", () => {
    render();
    expect(target.querySelector('[role="tablist"]').getAttribute("aria-label")).toBe("Letters");
    expect(selected()).toEqual(["a"]);
    expect(target.querySelector(".body").textContent).toBe("a");
  });

  it("links each tab to its panel", () => {
    render();
    const tab = tabEls()[0];
    const panelEl = target.querySelector('[role="tabpanel"]');
    expect(tab.getAttribute("aria-controls")).toBe(panelEl.id);
    expect(panelEl.getAttribute("aria-labelledby")).toBe(tab.id);
  });

  it("selects a tab on click and shows only its panel", () => {
    render();
    tabEls()[2].click();
    flushSync();
    expect(selected()).toEqual(["c"]);
    expect(target.querySelectorAll('[role="tabpanel"]')).toHaveLength(1);
    expect(target.querySelector('[role="tabpanel"]').id).toMatch(/-panel-c$/);
  });

  it("starts on the given value", () => {
    render({ value: "c" });
    expect(selected()).toEqual(["c"]);
  });

  it("only the selected tab is in the tab order", () => {
    render();
    expect(tabEls().map((t) => t.tabIndex)).toEqual([0, -1, -1]);
  });

  it("moves with the arrows, skipping a disabled tab and wrapping", () => {
    render();
    key("ArrowRight");
    expect(selected()).toEqual(["c"]);
    key("ArrowRight");
    expect(selected()).toEqual(["a"]);
    key("ArrowLeft");
    expect(selected()).toEqual(["c"]);
  });

  it("jumps to the ends with Home and End", () => {
    render({ value: "c" });
    key("Home");
    expect(selected()).toEqual(["a"]);
    key("End");
    expect(selected()).toEqual(["c"]);
  });

  it("does not select a disabled tab", () => {
    render({ value: "b" });
    expect(tabEls()[1].disabled).toBe(true);
    expect(selected()).toEqual(["a"]);
  });
});
