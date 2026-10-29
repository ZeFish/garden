import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRawSnippet, flushSync, mount, unmount } from "svelte";
import Panel from "../Panel.svelte";

const ITEMS = [
  { title: "Home", url: "/", order: 1 },
  { title: "Guide", url: "/guide", order: 2, group: "Learn", match: ["/tutorial"] },
  { title: "API", url: "/api", order: 3, group: "Learn", badge: 12 },
  { title: "Source", url: "https://example.com", order: 4, group: "More", external: true },
];

let target;
let app;

/** @param {Record<string, unknown>} props */
function render(props = {}) {
  app = mount(Panel, { target, props: { items: ITEMS, currentPath: "/guide/intro", ...props } });
  flushSync();
  return {
    aside: target.querySelector("aside"),
    toggle: target.querySelector("[data-panel-toggle]"),
    open: target.querySelector("[data-panel-open]"),
  };
}

const snippet = (html) => createRawSnippet(() => ({ render: () => html }));

beforeEach(() => {
  localStorage.clear();
  window.innerWidth = 1200;
  window.matchMedia = () => ({ matches: true });
  // The icon component fetches what it does not embed: there is no network here.
  globalThis.fetch = vi.fn(() => Promise.resolve({ ok: false, text: () => Promise.resolve("") }));
  target = document.createElement("div");
  document.body.append(target);
});

afterEach(() => {
  if (app) unmount(app);
  app = null;
  target.remove();
});

describe("Panel.svelte", () => {
  it("renders the panel with the attributes the controller and the CSS read", () => {
    const { aside } = render({ storageKey: "t:nav", collapse: "rail" });
    expect(aside.id).toBe("stnd-panel-t-nav");
    expect(aside.className).toContain("panel");
    expect(aside.dataset.storageKey).toBe("t:nav");
    expect(aside.dataset.collapse).toBe("rail");
    expect(aside.dataset.layout).toBe("float");
    expect(aside.dataset.position).toBe("left");
    expect(aside.dataset.shortcut).toBe("[");
    expect(aside.getAttribute("aria-label")).toBe("Main navigation");
  });

  it("groups the rows, in the order of their first entry, and marks the current page", () => {
    render();
    const groups = [...target.querySelectorAll(".panel-group-block")];
    expect(groups.map((g) => g.querySelector(".panel-group")?.textContent ?? "")).toEqual(["", "Learn", "More"]);
    expect(target.querySelector('a[href="/guide"]').getAttribute("aria-current")).toBe("page");
    expect(target.querySelector('a[href="/api"]').hasAttribute("aria-current")).toBe(false);
    expect(target.querySelector('a[href="/api"] .panel-count').textContent).toBe("12");
    expect(target.querySelector('a[href="https://example.com"]').getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("matches a section by its other prefixes too", () => {
    render({ currentPath: "/tutorial/first" });
    expect(target.querySelector('a[href="/guide"]').getAttribute("aria-current")).toBe("page");
  });

  it("writes the host's words", () => {
    const { aside, toggle, open } = render({
      labels: { nav: "Navigation principale", open: "Ouvrir le menu", collapse: "Replier", expand: "Déplier" },
    });
    expect(aside.getAttribute("aria-label")).toBe("Navigation principale");
    expect(open.getAttribute("aria-label")).toBe("Ouvrir le menu");
    expect(toggle.getAttribute("aria-label")).toBe("Replier");
    expect(aside.dataset.labelExpand).toBe("Déplier");
  });

  it("is a bar when it is a dock: nothing to fold, nothing to open", () => {
    const { aside, toggle, open } = render({ position: "top-center", collapse: "icon" });
    expect(aside.dataset.collapse).toBe("none");
    expect(toggle).toBeNull();
    expect(open).toBeNull();
    expect(target.querySelector("hr.divider")).toBeNull();
  });

  it("is a rail when it is a flow panel", () => {
    const { aside } = render({ layout: "flow" });
    expect(aside.dataset.layout).toBe("flow");
    expect(aside.dataset.collapse).toBe("rail");
  });

  it("takes snippets for its slots", () => {
    render({
      brand: snippet('<a class="item panel-brand" id="mine">Mine</a>'),
      footer: snippet('<a id="foot" href="/help">Help</a>'),
      children: snippet('<p id="rows">my rows</p>'),
    });
    expect(target.querySelector("#mine")).not.toBeNull();
    expect(target.querySelector(".sb-brand")).toBeNull();
    expect(target.querySelector("#rows")).not.toBeNull();
    expect(target.querySelector(".panel-group-block")).toBeNull();
    expect(target.querySelector("#foot")).not.toBeNull();
  });

  it("is bound when it mounts: the toggle folds it and the choice is remembered", () => {
    const { aside, toggle } = render({ storageKey: "t:nav", defaultFolded: false });
    expect(aside.hasAttribute("data-folded")).toBe(false);
    toggle.click();
    expect(aside.hasAttribute("data-folded")).toBe(true);
    expect(localStorage.getItem("t:nav")).toBe("folded");
  });

  it("starts as the person left it, without any help from the page", () => {
    localStorage.setItem("t:nav", "open");
    const open = render({ storageKey: "t:nav", defaultFolded: true });
    expect(open.aside.hasAttribute("data-folded")).toBe(false);
    unmount(app);
    target.innerHTML = "";

    localStorage.setItem("t:nav", "folded");
    const folded = render({ storageKey: "t:nav", defaultFolded: false });
    expect(folded.aside.hasAttribute("data-folded")).toBe(true);
    expect(folded.open.hasAttribute("data-visible")).toBe(true);
  });

  it("starts folded under foldBelow, unless the person opened it", () => {
    window.innerWidth = 900;
    const narrow = render({ storageKey: "t:nav", defaultFolded: false, foldBelow: 1025 });
    expect(narrow.aside.dataset.foldBelow).toBe("1025");
    expect(narrow.aside.hasAttribute("data-folded")).toBe(true);
    unmount(app);
    target.innerHTML = "";

    localStorage.setItem("t:nav", "open");
    const chosen = render({ storageKey: "t:nav", defaultFolded: false, foldBelow: 1025 });
    expect(chosen.aside.hasAttribute("data-folded")).toBe(false);
  });

  it("lets go of its listeners when it unmounts", () => {
    const { aside } = render({ defaultFolded: false });
    unmount(app);
    app = null;
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "[", bubbles: true }));
    expect(aside.hasAttribute("data-folded")).toBe(false);
  });
});
