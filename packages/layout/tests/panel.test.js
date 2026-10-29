import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bindPanels, createPanel, DEFAULT_LABELS, isStoredFolded, prepareSwap, unbindPanels } from "../panel.js";

const KEY = "test:panel";

/** A panel as Panel.astro renders it: the panel, its toggle, a link, the mobile entry, the scrim, a header button. */
function mount({ collapse = "icon", folded = false } = {}) {
  document.body.innerHTML = `
    <button data-panel-open="${KEY}" aria-label="open"></button>
    <div data-panel-scrim="${KEY}" hidden></div>
    <button id="ext" data-panel-toggle="${KEY}" aria-expanded="true"></button>
    <input id="field" />
    <aside id="p" class="panel" data-stnd-panel data-storage-key="${KEY}" data-collapse="${collapse}"
           data-default-folded="${folded}" ${folded ? "data-folded" : ""}>
      <div class="panel-head">
        <a class="item panel-brand" href="/">brand</a>
        <button data-panel-toggle aria-expanded="true" aria-label="Collapse panel"></button>
      </div>
      <a class="item" href="/page">page</a>
    </aside>`;
  const nav = document.getElementById("p");
  return {
    nav,
    toggle: nav.querySelector("[data-panel-toggle]"),
    openBtn: document.querySelector("[data-panel-open]"),
    scrim: document.querySelector("[data-panel-scrim]"),
    ext: document.getElementById("ext"),
  };
}

const key = (k, init = {}) => document.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, ...init }));

beforeEach(() => {
  localStorage.clear();
  window.innerWidth = 1200;
  window.matchMedia = () => ({ matches: true });
});

afterEach(() => {
  unbindPanels();
  vi.useRealTimers();
  document.body.innerHTML = "";
});

describe("isStoredFolded", () => {
  it("is folded unless the person pinned it open", () => {
    expect(isStoredFolded(KEY)).toBe(true);
    localStorage.setItem(KEY, "open");
    expect(isStoredFolded(KEY)).toBe(false);
    localStorage.setItem(KEY, "folded");
    expect(isStoredFolded(KEY)).toBe(true);
  });

  it("falls back to the default when the person never chose", () => {
    expect(isStoredFolded(KEY, false)).toBe(false);
  });

  it("starts folded on a narrow screen when asked to, but never against a choice", () => {
    window.innerWidth = 900;
    expect(isStoredFolded(KEY, false, 1025)).toBe(true);
    window.innerWidth = 1200;
    expect(isStoredFolded(KEY, false, 1025)).toBe(false);
    window.innerWidth = 900;
    localStorage.setItem(KEY, "open");
    expect(isStoredFolded(KEY, false, 1025)).toBe(false);
  });
});

describe("createPanel", () => {
  it("leaves a collapse=none panel alone, and binds a panel only once", () => {
    const { nav } = mount({ collapse: "none" });
    expect(createPanel(nav)).toBeNull();

    const again = mount();
    const first = createPanel(again.nav);
    expect(first).not.toBeNull();
    expect(createPanel(again.nav)).toBeNull();
  });

  it("folds and unfolds, remembering the choice and telling every trigger", () => {
    const { nav, toggle, ext } = mount();
    const panel = createPanel(nav);

    panel.setFolded(true);
    expect(nav.hasAttribute("data-folded")).toBe(true);
    expect(localStorage.getItem(KEY)).toBe("folded");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(toggle.getAttribute("aria-label")).toBe(DEFAULT_LABELS.expand);
    expect(ext.getAttribute("data-state")).toBe("closed");

    panel.toggleFold();
    expect(nav.hasAttribute("data-folded")).toBe(false);
    expect(localStorage.getItem(KEY)).toBe("open");
    expect(ext.getAttribute("aria-expanded")).toBe("true");
  });

  it("writes the host's own words into the labels", () => {
    const { nav, toggle } = mount();
    const panel = createPanel(nav, { labels: { expand: "Déplier", collapse: "Replier" } });
    panel.setFolded(true);
    expect(toggle.getAttribute("aria-label")).toBe("Déplier");
    panel.setFolded(false);
    expect(toggle.getAttribute("aria-label")).toBe("Replier");
  });

  it("reads the host's words from the panel's own data-label attributes", () => {
    const { nav, toggle } = mount();
    nav.dataset.labelExpand = "Déplier";
    nav.dataset.labelCollapse = "Replier";
    const panel = createPanel(nav);
    panel.setFolded(true);
    expect(toggle.getAttribute("aria-label")).toBe("Déplier");
    panel.setFolded(false);
    expect(toggle.getAttribute("aria-label")).toBe("Replier");
  });

  it("shows the mobile entry only while the panel is folded and not peeking", () => {
    const { nav, openBtn } = mount({ folded: true });
    const panel = createPanel(nav);
    expect(openBtn.hasAttribute("data-visible")).toBe(true);
    panel.peek(true);
    expect(openBtn.hasAttribute("data-visible")).toBe(false);
    panel.peek(false);
    expect(openBtn.hasAttribute("data-visible")).toBe(true);
  });
});

describe("fold below", () => {
  it("binds a panel folded under that width and open above it", () => {
    window.innerWidth = 900;
    const narrow = mount();
    narrow.nav.dataset.foldBelow = "1025";
    createPanel(narrow.nav);
    expect(narrow.nav.hasAttribute("data-folded")).toBe(true);

    window.innerWidth = 1200;
    const wide = mount();
    wide.nav.dataset.foldBelow = "1025";
    createPanel(wide.nav);
    expect(wide.nav.hasAttribute("data-folded")).toBe(false);
  });

  it("folds the incoming page's panel the same way", () => {
    window.innerWidth = 900;
    mount();
    document.getElementById("p").dataset.foldBelow = "1025";
    const doc = document.implementation.createHTMLDocument("next");
    doc.body.innerHTML = document.body.innerHTML;
    prepareSwap(doc);
    expect(doc.getElementById("p").hasAttribute("data-folded")).toBe(true);
  });
});

describe("peek", () => {
  it("opens over the page and is not a choice", () => {
    const { nav } = mount({ folded: true });
    const panel = createPanel(nav);

    panel.peek(true);
    expect(nav.hasAttribute("data-peek")).toBe(true);
    expect(nav.hasAttribute("data-folded")).toBe(false);
    expect(localStorage.getItem(KEY)).toBeNull();

    panel.peek(false);
    expect(nav.hasAttribute("data-peek")).toBe(false);
    expect(nav.hasAttribute("data-folded")).toBe(true);
  });

  it("is pinned open by the toggle while peeking", () => {
    const { nav } = mount({ folded: true });
    const panel = createPanel(nav);
    panel.peek(true);
    panel.toggleFold();
    expect(nav.hasAttribute("data-peek")).toBe(false);
    expect(nav.hasAttribute("data-folded")).toBe(false);
    expect(localStorage.getItem(KEY)).toBe("open");
    expect(panel.peeking).toBe(false);
  });

  it("opens after a short delay under a hovering pointer, and not on a touch screen", () => {
    vi.useFakeTimers();
    const { nav } = mount({ folded: true });
    createPanel(nav);

    nav.dispatchEvent(new Event("pointerenter"));
    expect(nav.hasAttribute("data-peek")).toBe(false);
    vi.advanceTimersByTime(200);
    expect(nav.hasAttribute("data-peek")).toBe(true);

    const touch = mount({ folded: true });
    window.matchMedia = () => ({ matches: false });
    createPanel(touch.nav);
    touch.nav.dispatchEvent(new Event("pointerenter"));
    vi.advanceTimersByTime(500);
    expect(touch.nav.hasAttribute("data-peek")).toBe(false);
  });
});

describe("drawer", () => {
  beforeEach(() => {
    window.innerWidth = 500;
  });

  it("opens and closes on a small screen instead of folding", () => {
    const { nav, scrim } = mount({ folded: true });
    const panel = createPanel(nav);

    panel.toggleFold();
    expect(nav.hasAttribute("data-open")).toBe(true);
    expect(scrim.hidden).toBe(false);
    expect(nav.hasAttribute("data-folded")).toBe(true);
    expect(localStorage.getItem(KEY)).toBeNull();

    panel.toggleFold();
    expect(nav.hasAttribute("data-open")).toBe(false);
    expect(scrim.hidden).toBe(true);
  });

  it("opens from the mobile entry and closes on the scrim, on a link and on Escape", () => {
    const { nav, openBtn, scrim } = mount({ folded: true });
    createPanel(nav);

    openBtn.click();
    expect(nav.hasAttribute("data-open")).toBe(true);
    scrim.click();
    expect(nav.hasAttribute("data-open")).toBe(false);

    openBtn.click();
    nav.querySelector("a.item:not(.panel-brand)").click();
    expect(nav.hasAttribute("data-open")).toBe(false);

    openBtn.click();
    key("Escape");
    expect(nav.hasAttribute("data-open")).toBe(false);
  });
});

describe("shortcut", () => {
  it("folds on the key, except while typing or with a modifier", () => {
    const { nav } = mount();
    createPanel(nav);

    key("[");
    expect(nav.hasAttribute("data-folded")).toBe(true);

    document.getElementById("field").focus();
    key("[");
    expect(nav.hasAttribute("data-folded")).toBe(true);

    document.getElementById("field").blur();
    key("[", { ctrlKey: true });
    expect(nav.hasAttribute("data-folded")).toBe(true);

    key("[");
    expect(nav.hasAttribute("data-folded")).toBe(false);
  });

  it("takes the panel's own key", () => {
    const { nav } = mount();
    nav.dataset.shortcut = "]";
    createPanel(nav);
    key("[");
    expect(nav.hasAttribute("data-folded")).toBe(false);
    key("]");
    expect(nav.hasAttribute("data-folded")).toBe(true);
  });
});

describe("rail brand", () => {
  it("opens a folded rail instead of following the link, but only on a rail", () => {
    const rail = mount({ collapse: "rail", folded: true });
    createPanel(rail.nav);
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    rail.nav.querySelector(".panel-brand").dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(rail.nav.hasAttribute("data-folded")).toBe(false);

    const icon = mount({ collapse: "icon", folded: true });
    createPanel(icon.nav);
    const second = new MouseEvent("click", { bubbles: true, cancelable: true });
    icon.nav.querySelector(".panel-brand").dispatchEvent(second);
    expect(second.defaultPrevented).toBe(false);
  });
});

describe("destroy", () => {
  it("lets go of every listener, so a swapped-out page keeps nothing behind", () => {
    const { nav, toggle } = mount();
    const panel = createPanel(nav);
    panel.destroy();

    key("[");
    toggle.click();
    expect(nav.hasAttribute("data-folded")).toBe(false);
    expect(nav.dataset.panelReady).toBeUndefined();
    expect(createPanel(nav)).not.toBeNull();
  });
});

describe("bindPanels", () => {
  it("binds every panel once, however often it is called", () => {
    const { nav, ext } = mount();
    bindPanels();
    bindPanels();

    // A button outside the panel folds it, once: a double binding would toggle twice.
    ext.click();
    expect(nav.hasAttribute("data-folded")).toBe(true);
    key("[");
    expect(nav.hasAttribute("data-folded")).toBe(false);
  });
});

describe("prepareSwap", () => {
  const incoming = () => {
    const doc = document.implementation.createHTMLDocument("next");
    doc.body.innerHTML = document.body.innerHTML;
    return doc;
  };

  it("folds the incoming panel when the person left it folded", () => {
    mount();
    localStorage.setItem(KEY, "folded");
    const doc = incoming();
    prepareSwap(doc);

    const next = doc.getElementById("p");
    expect(next.hasAttribute("data-folded")).toBe(true);
    expect(doc.querySelector("[data-panel-open]").hasAttribute("data-visible")).toBe(true);
    expect(next.querySelector("[data-panel-toggle]").getAttribute("aria-expanded")).toBe("false");
  });

  it("folds it with the words the incoming panel carries", () => {
    mount();
    localStorage.setItem(KEY, "folded");
    const doc = incoming();
    doc.getElementById("p").dataset.labelExpand = "Déplier";
    prepareSwap(doc);
    expect(doc.querySelector("#p [data-panel-toggle]").getAttribute("aria-label")).toBe("Déplier");
  });

  it("leaves it open when the person pinned it open, and a collapse=none panel alone", () => {
    mount();
    localStorage.setItem(KEY, "open");
    const doc = incoming();
    prepareSwap(doc);
    expect(doc.getElementById("p").hasAttribute("data-folded")).toBe(false);

    mount({ collapse: "none" });
    localStorage.setItem(KEY, "folded");
    const none = incoming();
    prepareSwap(none);
    expect(none.getElementById("p").hasAttribute("data-folded")).toBe(false);
  });
});
