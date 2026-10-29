import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushSync, mount, unmount } from "svelte";
import Tree from "../Tree.svelte";

let target;
let app;

const nodes = [
  { id: "ui", label: "UI", children: [{ id: "panel", label: "Panel", href: "/panel" }, { id: "tabs", label: "Tabs", href: "/tabs" }] },
  { id: "styles", label: "Styles", children: [{ id: "tokens", label: "Tokens", href: "/tokens" }] },
  { id: "about", label: "About" },
];

function render(props = {}) {
  app = mount(Tree, { target, props: { nodes, label: "Manual", ...props } });
  flushSync();
}
const details = (name) => [...target.querySelectorAll("details")].find((d) => d.querySelector("summary").textContent.trim() === name);

beforeEach(() => {
  target = document.createElement("div");
  document.body.append(target);
});
afterEach(() => {
  if (app) unmount(app);
  app = null;
  target.remove();
});

describe("Tree", () => {
  it("is a named navigation with a branch per node that has children", () => {
    render();
    expect(target.querySelector("nav").getAttribute("aria-label")).toBe("Manual");
    expect(target.querySelectorAll("details")).toHaveLength(2);
  });

  it("is closed to begin with", () => {
    render();
    expect(details("UI").open).toBe(false);
  });

  it("marks the current node and opens only the branches above it", () => {
    render({ current: "tokens" });
    expect(details("Styles").open).toBe(true);
    expect(details("UI").open).toBe(false);
    const current = target.querySelector('[aria-current="page"]');
    expect(current.textContent.trim()).toBe("Tokens");
    expect(current.getAttribute("href")).toBe("/tokens");
  });

  it("a leaf without a link is a button that reports the choice", () => {
    const onselect = vi.fn();
    render({ onselect });
    const leaf = [...target.querySelectorAll("button")].find((b) => b.textContent.trim() === "About");
    leaf.click();
    expect(onselect).toHaveBeenCalledWith(nodes[2]);
  });
});
