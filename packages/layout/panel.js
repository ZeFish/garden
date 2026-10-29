/**
 * @module panel
 * @description The behaviour of a sidebar, with no opinion on its markup: fold to
 * a rail or an icon, peek under a hovering pointer, a drawer on a small screen,
 * the person's choice remembered, a shortcut, and the swap of Astro's
 * `ClientRouter`. `Panel.astro` is one host; any markup that carries the same
 * data attributes can be another.
 *
 * What it reads on the panel element:
 *   `data-storage-key`  where the choice is remembered (default "stnd:panel")
 *   `data-collapse`     "icon" | "rail" | "none" ("none" is left alone)
 *   `data-shortcut`     the key that folds it (default "[")
 *   `data-default-folded`, `data-fold-below`  where it starts when the person never chose: folded or
 *                       open, and folded anyway under this width (px)
 *   `data-label-expand`, `data-label-collapse`  the words for the toggle's aria-label
 * What it finds around it, by the storage key:
 *   `[data-panel-toggle]` inside it, `[data-panel-open="<key>"]` (the entry on a
 *   small screen), `[data-panel-scrim="<key>"]`, and any `[data-panel-toggle="<key>"]`
 *   elsewhere on the page (a header button).
 * What it sets on the panel: `data-folded`, `data-peek`, `data-open` (the drawer).
 *
 * @example Svelte, or any markup that owns the element
 *   <aside data-stnd-panel data-storage-key="app:nav" use:panel>…</aside>
 *   import { panel } from "@stnd/layout/panel.js";
 *
 * @example by hand
 *   const p = createPanel(document.querySelector("[data-stnd-panel]"));
 *   p?.toggleFold();
 */

/** The words the controller writes into aria-labels. A host in another language passes its own. */
export const DEFAULT_LABELS = {
  expand: "Expand panel",
  collapse: "Collapse panel",
};

/** At or under this width the panel is a drawer, not a column. */
const MOBILE_MAX = 768;

/**
 * What a panel is, from the props it was given: the defaults live here once, for the renderer
 * (`Panel.svelte`) and for whatever must know the same things before it renders (the pre-paint
 * script of `Panel.astro`).
 * @param {{ position?: string, side?: string, collapse?: string, trigger?: string, layout?: string,
 *   icon?: string, shortcut?: string, storageKey?: string, id?: string, labels?: object }} [props]
 */
export function resolvePanel(props = {}) {
  const position = props.position ?? props.side ?? "left";
  const isHorizontal = position === "top-center" || position === "bottom-center";

  // A flow panel is a left rail: a column that is always there, whose width is the rail's.
  const layout = props.layout === "flow" && position === "left" ? "flow" : "float";
  const requested = props.collapse ?? "icon";
  // A dock is a bar: it has nothing to fold, so nothing to open it with.
  const collapse = isHorizontal ? "none" : layout === "flow" && requested === "icon" ? "rail" : requested;
  const trigger = isHorizontal ? "none" : (props.trigger ?? "auto");

  const storageKey =
    props.storageKey ??
    (props.id
      ? `stnd:panel-${props.id}`
      : position === "right"
        ? "stnd:panel-right"
        : position === "top-center"
          ? "stnd:panel-top"
          : position === "bottom-center"
            ? "stnd:panel-bottom"
            : "stnd:panel");
  const panelId =
    props.id ??
    (storageKey === "stnd:panel"
      ? position === "right"
        ? "stnd-panel-right"
        : "stnd-panel"
      : `stnd-panel-${storageKey.replace(/[^a-z0-9-]+/gi, "-")}`);

  return {
    position,
    isHorizontal,
    layout,
    collapse,
    trigger,
    icon: props.icon ?? (isHorizontal ? "ph:dots-nine" : "ph:sidebar"),
    shortcutKey: props.shortcut ?? (position === "right" ? "]" : isHorizontal ? "\\" : "["),
    storageKey,
    panelId,
    labels: {
      nav: position === "right" ? "Side panel" : isHorizontal ? "Toolbar" : "Main navigation",
      open: position === "right" ? "Open side panel" : isHorizontal ? "Open toolbar" : "Open navigation menu",
      expand: DEFAULT_LABELS.expand,
      collapse: DEFAULT_LABELS.collapse,
      ...props.labels,
    },
  };
}

/**
 * Folded unless the person pinned it open. When they never chose, `defaultFolded` decides, and so
 * does the width: a panel that should start folded on a small screen (`foldBelow`, in px) does.
 */
export function isStoredFolded(storageKey, defaultFolded = true, foldBelow = 0) {
  let stored = null;
  try {
    stored = localStorage.getItem(storageKey);
  } catch {}
  if (stored !== null) return stored !== "open";
  return defaultFolded || (foldBelow > 0 && globalThis.innerWidth < foldBelow);
}

/** Every button that stands for this panel: by storage key, by id, or by `aria-controls`. */
function triggersFor(doc, storageKey, id) {
  return doc.querySelectorAll(
    `[data-panel-toggle="${storageKey}"], [data-panel-toggle="${id}"], [aria-controls="${id}"]`,
  );
}

/**
 * On a `ClientRouter` navigation the incoming page's panel arrives open: fold it
 * before the swap paints, as the inline script of a full page load does.
 * @param {Document} newDoc `event.newDocument` of `astro:before-swap`
 */
export function prepareSwap(newDoc) {
  newDoc.querySelectorAll("[data-stnd-panel]").forEach((next) => {
    if (next.dataset.collapse === "none") return;
    const storageKey = next.dataset.storageKey || "stnd:panel";
    const defaultFolded = next.dataset.defaultFolded !== "false";
    if (!isStoredFolded(storageKey, defaultFolded, Number(next.dataset.foldBelow) || 0)) return;
    next.setAttribute("data-folded", "");
    newDoc.querySelector(`[data-panel-open="${storageKey}"]`)?.setAttribute("data-visible", "");
    const toggle = next.querySelector("[data-panel-toggle]");
    toggle?.setAttribute("aria-expanded", "false");
    toggle?.setAttribute("aria-label", next.dataset.labelExpand || DEFAULT_LABELS.expand);
    triggersFor(newDoc, storageKey, next.id).forEach((btn) => {
      btn.setAttribute("aria-expanded", "false");
      btn.setAttribute("data-state", "closed");
    });
  });
}

/**
 * Give one panel its behaviour. Returns `null` when there is nothing to do (a
 * panel with `collapse="none"`) or when it is already bound.
 * @param {HTMLElement} nav
 * @param {{ storageKey?: string, shortcut?: string, collapse?: string, labels?: typeof DEFAULT_LABELS }} [options]
 *   Each falls back to the panel's own `data-*` attribute.
 */
export function createPanel(nav, options = {}) {
  const collapse = options.collapse ?? nav.dataset.collapse ?? "icon";
  if (collapse === "none") return null;
  if (nav.dataset.panelReady === "true") return null;
  nav.dataset.panelReady = "true";

  const doc = nav.ownerDocument;
  const win = doc.defaultView;
  const storageKey = options.storageKey ?? nav.dataset.storageKey ?? "stnd:panel";
  const shortcutKey = options.shortcut ?? nav.dataset.shortcut ?? "[";
  const labels = {
    expand: nav.dataset.labelExpand || DEFAULT_LABELS.expand,
    collapse: nav.dataset.labelCollapse || DEFAULT_LABELS.collapse,
    ...options.labels,
  };

  const toggle = nav.querySelector("[data-panel-toggle]");
  const openBtn = doc.querySelector(`[data-panel-open="${storageKey}"]`);
  const scrim = doc.querySelector(`[data-panel-scrim="${storageKey}"]`);

  // One signal removes every listener below, whatever element it sits on.
  const lifetime = new AbortController();
  const { signal } = lifetime;

  const canHover = win.matchMedia("(hover: hover) and (pointer: fine)");
  let peeking = false;
  let inTimer;
  let outTimer;

  const isMobile = () => win.innerWidth <= MOBILE_MAX;

  function syncOpenBtn() {
    const isFolded = nav.hasAttribute("data-folded");
    const isPeeking = nav.hasAttribute("data-peek");
    openBtn?.toggleAttribute("data-visible", isFolded && !isPeeking);
  }

  function syncTriggers(folded) {
    triggersFor(doc, storageKey, nav.id).forEach((btn) => {
      btn.setAttribute("aria-expanded", String(!folded));
      btn.setAttribute("data-state", folded ? "closed" : "open");
    });
  }

  /** The person's choice: folded or pinned open. A peek is not a choice. */
  function setFolded(folded) {
    nav.toggleAttribute("data-folded", folded);
    nav.removeAttribute("data-peek");
    peeking = false;
    syncOpenBtn();
    syncTriggers(folded);
    toggle?.setAttribute("aria-expanded", String(!folded));
    toggle?.setAttribute("aria-label", folded ? labels.expand : labels.collapse);
    try {
      localStorage.setItem(storageKey, folded ? "folded" : "open");
    } catch {}
  }

  function setDrawer(open) {
    nav.toggleAttribute("data-open", open);
    if (scrim) scrim.hidden = !open;
    syncTriggers(!open);
  }

  /** A folded panel opens over the page while the pointer (or the keyboard focus) is on it. */
  function peek(on) {
    if (on === peeking) return;
    peeking = on;
    nav.toggleAttribute("data-peek", on);
    nav.toggleAttribute("data-folded", !on);
    syncOpenBtn();
    syncTriggers(!on);
    toggle?.setAttribute("aria-expanded", String(on));
  }

  function toggleFold() {
    if (isMobile()) {
      setDrawer(!nav.hasAttribute("data-open"));
      return;
    }
    if (peeking) {
      // Pinning it open while it is peeking.
      peeking = false;
      nav.removeAttribute("data-peek");
      setFolded(false);
    } else {
      setFolded(!nav.hasAttribute("data-folded"));
    }
  }

  // Programmatic controls, for a header button or any host that has the element but not the controller.
  nav.__stndToggleFold = toggleFold;
  nav.__stndSetFolded = setFolded;
  nav.__stndSetDrawer = setDrawer;

  // Hovering the sticky corner icon ("icon" collapse) peeks the panel.
  openBtn?.addEventListener(
    "pointerenter",
    () => {
      if (!canHover.matches || isMobile()) return;
      if (!nav.hasAttribute("data-folded")) return;
      win.clearTimeout(outTimer);
      inTimer = win.setTimeout(() => peek(true), 120);
    },
    { signal },
  );
  openBtn?.addEventListener(
    "pointerleave",
    () => {
      win.clearTimeout(inTimer);
      if (!peeking) return;
      outTimer = win.setTimeout(() => {
        if (!nav.matches(":hover") && !nav.matches(":focus-within")) peek(false);
      }, 280);
    },
    { signal },
  );

  // Hovering the panel itself (the rail) does the same.
  nav.addEventListener(
    "pointerenter",
    () => {
      win.clearTimeout(outTimer);
      if (!canHover.matches || !nav.hasAttribute("data-folded")) return;
      inTimer = win.setTimeout(() => peek(true), 140);
    },
    { signal },
  );
  nav.addEventListener(
    "pointerleave",
    () => {
      win.clearTimeout(inTimer);
      if (!peeking) return;
      outTimer = win.setTimeout(() => {
        if (!nav.matches(":focus-within") && !openBtn?.matches(":hover")) peek(false);
      }, 280);
    },
    { signal },
  );
  nav.addEventListener(
    "focusin",
    (event) => {
      // A pointer click focuses too, and it is already peeking by then: only a focus the keyboard brought.
      if (!nav.hasAttribute("data-folded") || !event.target.matches(":focus-visible")) return;
      peek(true);
    },
    { signal },
  );
  nav.addEventListener(
    "focusout",
    (event) => {
      if (peeking && !nav.contains(event.relatedTarget) && !nav.matches(":hover")) peek(false);
    },
    { signal },
  );

  toggle?.addEventListener("click", toggleFold, { signal });
  nav.querySelector(".panel-brand, .sb-brand")?.addEventListener(
    "click",
    (e) => {
      // On a folded rail the brand opens the panel; open or peeking, it is a link.
      if (nav.hasAttribute("data-folded") && !peeking && collapse === "rail") {
        e.preventDefault();
        toggleFold();
      }
    },
    { signal },
  );
  openBtn?.addEventListener(
    "click",
    () => {
      if (isMobile()) {
        setDrawer(true);
      } else {
        win.clearTimeout(inTimer);
        setFolded(false);
      }
    },
    { signal },
  );
  scrim?.addEventListener("click", () => setDrawer(false), { signal });
  nav.querySelectorAll("a.item").forEach((a) => a.addEventListener("click", () => setDrawer(false), { signal }));

  // The remembered state (or the default). A host that already folded it before first paint, as
  // `Panel.astro` does, gets the same answer; one that did not (a Svelte host on its own) gets it here.
  nav.toggleAttribute(
    "data-folded",
    isStoredFolded(storageKey, nav.dataset.defaultFolded !== "false", Number(nav.dataset.foldBelow) || 0),
  );
  syncOpenBtn();
  syncTriggers(nav.hasAttribute("data-folded"));

  doc.addEventListener(
    "keydown",
    (e) => {
      const el = doc.activeElement;
      const typing = !!el && (["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName) || el.isContentEditable);
      if (e.key === "Escape") {
        setDrawer(false);
        if (peeking) peek(false);
      }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === shortcutKey) toggleFold();
    },
    { signal },
  );

  function destroy() {
    live.delete(controller);
    lifetime.abort();
    win.clearTimeout(inTimer);
    win.clearTimeout(outTimer);
    delete nav.dataset.panelReady;
    delete nav.__stndToggleFold;
    delete nav.__stndSetFolded;
    delete nav.__stndSetDrawer;
  }

  const controller = {
    toggleFold,
    setFolded,
    setDrawer,
    peek,
    destroy,
    get peeking() {
      return peeking;
    },
  };
  live.add(controller);
  return controller;
}

/**
 * A Svelte action: `<aside data-stnd-panel use:panel>`. The panel is bound when it mounts and
 * let go of when it unmounts; page-level bindings (header buttons, the swap) are made once.
 * @param {HTMLElement} node
 * @param {Parameters<typeof createPanel>[1]} [options]
 */
export function panel(node, options) {
  const controller = createPanel(node, options);
  ensurePageBindings(node.ownerDocument);
  return {
    destroy() {
      controller?.destroy();
    },
  };
}

// ── Page-level: every panel on the page, the buttons that live elsewhere, the header offset ──

const live = new Set();
let customTriggersBound = false;
let headerObserver = null;
let scrollListenerAttached = false;

/** A `[data-panel-toggle]` button outside the panel (in a header) folds the panel it names. */
function bindCustomTriggers(doc) {
  if (customTriggersBound) return;
  customTriggersBound = true;

  doc.addEventListener("click", (event) => {
    const btn = event.target?.closest?.("[data-panel-toggle]");
    if (!btn) return;

    // The panel's own header button already handles its click.
    if (btn.closest(".panel-head")) return;

    const key = btn.getAttribute("data-panel-toggle") || btn.getAttribute("aria-controls") || "";
    let targetNav = null;
    if (key) {
      targetNav =
        doc.querySelector(`[data-stnd-panel][data-storage-key="${key}"]`) ||
        doc.getElementById(key) ||
        doc.querySelector(`[data-stnd-panel][data-position="${key}"]`);
    }
    if (!targetNav) {
      targetNav = btn.closest("[data-stnd-panel]") || doc.querySelector("[data-stnd-panel]");
    }

    if (targetNav && typeof targetNav.__stndToggleFold === "function") {
      event.preventDefault();
      targetNav.__stndToggleFold();
    }
  });
}

/** Tells the CSS when the page has scrolled past the header, so panels and their buttons can move up. */
function watchHeader(doc) {
  const win = doc.defaultView;
  headerObserver?.disconnect();
  headerObserver = null;

  const header = doc.querySelector("header, [data-stnd-header]");
  if (header) {
    headerObserver = new win.IntersectionObserver(
      ([entry]) => {
        doc.documentElement.toggleAttribute("data-header-scrolled", !entry.isIntersecting);
      },
      { threshold: 0 },
    );
    headerObserver.observe(header);
  } else if (!scrollListenerAttached) {
    scrollListenerAttached = true;
    const onScroll = () => {
      doc.documentElement.toggleAttribute("data-header-scrolled", win.scrollY > 32);
    };
    win.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }
}

let swapBound = false;

/** What belongs to the page, not to a panel: header buttons, the header offset, the `ClientRouter` swap. */
export function ensurePageBindings(doc = document) {
  bindCustomTriggers(doc);
  watchHeader(doc);
  if (swapBound) return;
  swapBound = true;
  // The incoming page's panel arrives open: fold it before the swap paints, and let go of this page's.
  doc.addEventListener("astro:before-swap", (event) => {
    prepareSwap(event.newDocument);
    unbindPanels();
  });
  // A panel kept across the swap (`transition:persist`) is bound again; any other already is.
  doc.addEventListener("astro:page-load", () => bindPanels(doc));
}

/** Bind every panel already in the page. Safe to call again: a panel already bound is skipped. */
export function bindPanels(doc = document) {
  doc.querySelectorAll("[data-stnd-panel]").forEach((nav) => createPanel(nav));
  ensurePageBindings(doc);
}

/** Let go of the page's panels, before a `ClientRouter` swap replaces them. */
export function unbindPanels() {
  [...live].forEach((controller) => controller.destroy());
  live.clear();
  headerObserver?.disconnect();
  headerObserver = null;
}
