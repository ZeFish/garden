/**
 * The Workshop's state and behaviour, apart from any markup.
 *
 * `createWorkshopState(props)` is called once by Workshop.svelte; the shell and the panels
 * read and write the returned object (shared through Svelte context). Everything reactive is
 * a rune here, so the components stay thin: they render, and call a method.
 */
import bezier from "bezier-easing";
import { modules as loadedModules } from "virtual:stnd/modules-metadata";
import { COMMAND_EVENT, COMMANDS, STATE_EVENT, sendCommand } from "./protocol.js";
import { clamp, oklchToRgb, rgbToHex, formatOklch, parseCssColor } from "./lib/color.js";
import { EDITABLE_TOKENS, RESET_TOKENS } from "./lib/tokens.js";
import { ALL_ROLES, roleToken, roleFallback } from "./lib/roles.js";
import { scaleWrites, breakpointName } from "./lib/scale.js";
import { listThemes, listFonts, fontValue } from "./lib/catalog.js";
import { readSession, updateSession, readPrefs, updatePrefs } from "./lib/store.js";
import { themeTarget, readVar, applyVar, clearVar, resolvePx, detectScheme } from "./lib/dom.js";
import { setSiteTheme, resetSiteTheme } from "./lib/site-theme.js";
import { toFrontmatter } from "./lib/frontmatter.js";
import { applyProseLeft, isProseLeft, proseElements } from "./lib/prose.js";
import { isDebugLayerOn, setDebugLayer, restoreDebugLayer, onDebugLayer, debugGuidesOff, setDebugGuide } from "./debug.js";
import { LAYOUT_CONTROLS, controlWrite, fromPx, parseDuration, withinRange } from "./lib/layout.js";
import { loadGoogleFont } from "./lib/google-fonts.js";

export function createWorkshopState(props) {
  // Sidebar transition parameters (defaults)
  let sidebarDuration = $state(220); // milliseconds
  let customEasing = $state(bezier(0.22, 1, 0.36, 1));

  // Themes and fonts offered by the loaded modules.
  const THEMES = listThemes(loadedModules);
  const FONTS = listFonts(loadedModules);

  const MAX_CHROMA = 0.32;

  // =========================================================================
  // STATE
  // =========================================================================
  // Props. `open` opens the panel on mount and `pin` keeps it open: the Studio
  // page embeds the Workshop that way, so it works in production too.
  // `showHandler` controls whether the floating edge pastille/handler is rendered.
  const { open = false, pin = false, showHandler = true } = props;

  let handlerVisible = $state(
    showHandler &&
      (typeof document === "undefined" ||
        (document.documentElement.getAttribute("data-workshop-handler") !== "false" &&
          !document.documentElement.hasAttribute("data-workshop-no-handler"))),
  );

  function syncHandlerVisibility() {
    if (
      showHandler === false ||
      (typeof document !== "undefined" &&
        (document.documentElement.getAttribute("data-workshop-handler") === "false" ||
          document.documentElement.hasAttribute("data-workshop-no-handler")))
    ) {
      handlerVisible = false;
    } else {
      handlerVisible = true;
    }
  }

  // One Workshop per page. The dev module mounts it on every page and the Studio
  // mounts its own; whichever comes second renders nothing and asks the first
  // one to do what it was asked for. Decided at creation, before any effect runs.
  const duplicate =
    typeof window !== "undefined" && window.__stndWorkshopClaimed === true;
  if (typeof window !== "undefined" && !duplicate) window.__stndWorkshopClaimed = true;

  // What this tab last left behind. State is initialised from it here, at creation, so the
  // save effects below start from the restored values instead of overwriting them.
  const saved = duplicate ? {} : readSession();

  let view = $state(saved.panel === "open" ? "open" : "dormant"); // dormant | open
  let closeTimer;
  let isScrolling = $state(false);
  let pinned = $state(saved.pinned === true);
  let scrollTimer;
  let sidebarEl = $state();

  // Custom OKLCH color picker state
  let activePicker = $state(null); // null | "bg" | "fg" | "accent" | "hue:<name>" (see lib/roles.js)
  let pickerFormat = $state("oklch"); // "oklch" | "hex"
  /** Every edited colour by role: { css, hex, L, C, h } — the text shown, its hex, and its OKLCH. */
  let colors = $state(Object.fromEntries(ALL_ROLES.map((role) => [role, { css: "", hex: "transparent", L: 0.5, C: 0, h: 0 }])));
  let pickerCanvasEl = $state();
  let isDraggingPlane = $state(false);
  const hasEyeDropper =
    typeof window !== "undefined" && "EyeDropper" in window;

  function selectFont(token, name) {
    if (!name) return;
    const val = fontValue(name);
    loadGoogleFont(name, FONTS);
    writeVar(token, val);
    if (token === "--font-text") fontText = val;
    else if (token === "--font-header") fontHeader = val;
    else if (token === "--font-interface") fontInterface = val;
    else if (token === "--font-monospace") fontMono = val;
  }

  /** Hover-preview a family without committing it; a blank name restores the committed value. */
  function previewFont(token, previewName, committedValue) {
    if (typeof document === "undefined") return;
    if (previewName) {
      loadGoogleFont(previewName, FONTS);
      applyVar(token, fontValue(previewName));
    }
    else if (modified.has(token) && committedValue) applyVar(token, committedValue);
    else clearVar(token);
  }

  let openTimer;

  function openWorkshop() {
    clearTimeout(closeTimer);
    clearTimeout(openTimer);
    view = "open";
  }

  function hoverOpenWorkshop() {
    if (typeof window !== "undefined" && !window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      return;
    }
    clearTimeout(closeTimer);
    clearTimeout(openTimer);
    openTimer = setTimeout(() => {
      view = "open";
    }, 120);
  }

  function requestCloseWorkshop() {
    clearTimeout(openTimer);
    if (pinned || activePicker || isDraggingPlane) return;
    // Keep open if user is interacting with inputs or popovers inside
    if (
      sidebarEl &&
      typeof document !== "undefined" &&
      (sidebarEl.contains(document.activeElement) ||
        sidebarEl.querySelector(".std-combobox-popover"))
    ) {
      return;
    }

    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => {
      view = "dormant";
    }, 280);
  }

  function cancelCloseWorkshop() {
    clearTimeout(openTimer);
    clearTimeout(closeTimer);
  }

  function togglePinned() {
    pinned = !pinned;
  }

  function collapseWorkshop() {
    pinned = false;
    view = "dormant";
  }

  let modified = $state(new Set(Object.keys(saved.overrides ?? {})));
  let version = $state("");
  let viewportW = $state(0);

  // Active tab: "colors" | "typography" | "info" (remembered across visits)
  const TABS = ["info", "typography", "colors"];
  let activeTab = $state(TABS.includes(readPrefs().tab) ? readPrefs().tab : "info");

  function setTab(tab) {
    activeTab = tab;
    updatePrefs({ tab });
  }

  // Collapsible sections
  // Only the sections someone closed are recorded: a section that has no entry is open.
  let sectionsOpen = $state({ ...saved.sections });
  const isSectionOpen = (key) => sectionsOpen[key] !== false;

  // Color scheme detection
  let systemScheme = $state(detectScheme());
  let userScheme = $state(["auto", "light", "dark"].includes(saved.scheme) ? saved.scheme : "auto");
  let scheme = $derived(userScheme === "auto" ? systemScheme : userScheme);

  $effect(() => {
    if (duplicate) return;
    updateSession({ scheme: userScheme, pinned, sections: sectionsOpen });
    if (typeof document !== "undefined") {
      if (userScheme === "auto") {
        document.documentElement.removeAttribute("data-workshop-scheme");
      } else {
        document.documentElement.setAttribute("data-workshop-scheme", userScheme);
      }
      requestAnimationFrame(syncFromDOM);
    }
  });
  const oklchOf = (role) => colors[role];
  const tokenOf = (role) => roleToken(role, scheme);

  let fontText = $state("");
  let fontHeader = $state("");
  let fontInterface = $state("");
  let fontMono = $state("");
  let fontSize = $state(1);
  /** Font density: the theme-authoring knob. `--line-height` is derived from it, clamped to 1.35–1.75. */
  let lineHeight = $state(1.414);
  let rhythmGap = $state(1);
  let ratio = $state(1.414);
  let gapBody = $state(1);
  let radius = $state(0);
  let debug = $state(false); // the layer itself is the truth (see debug.js); read at start()
  let guidesOff = $state([]); // the muted guides, likewise
  let theme = $state("");

  // Layout / shape / motion sliders, by control id (lib/layout.js)
  let layout = $state(Object.fromEntries(LAYOUT_CONTROLS.map((c) => [c.id, c.min])));

  // The reading column's alignment: `proseLeft` is what the page shows, `proseOverride` what the panel set.
  let proseLeft = $state(false);
  let hasProse = $state(false);
  let proseOverride = $state(readSession().proseLeft); // true | false | undefined (the page's own)

  // Before / after: while `comparing`, the page shows without the Workshop's changes.
  let comparing = $state(false);
  let originalTheme = $state(""); // the page's own theme, before the panel changed it
  let canCompare = $derived(modified.size > 0 || proseOverride !== undefined || userScheme !== "auto" || theme !== originalTheme);

  // =========================================================================
  // HELPERS
  // =========================================================================

  /** Override a token, remember it as modified, and persist the override for this tab. */
  function writeVar(token, value) {
    applyVar(token, value);
    modified = new Set([...modified, token]);
    updateSession({ overrides: { ...readSession().overrides, [token]: value } });
  }

  /** Apply a list of [token, value] writes (see lib/scale.js). */
  const writeAll = (writes) => writes.forEach(([token, value]) => writeVar(token, value));

  /** One colour role as the cascade resolves it right now. */
  function readColor(role, target) {
    const token = roleToken(role, scheme);
    const raw = readVar(token, target);
    const isPlain = (value, extra = "") => value && !new RegExp(`\\b(from|light-dark|var${extra})\\b`, "i").test(value);
    const parsed = parseCssColor(isPlain(raw) ? raw : `var(${token}, var(${roleFallback(role)}))`, target);
    return {
      css: isPlain(raw, "|calc|color-mix") ? raw : parsed.css,
      hex: parsed.hex,
      L: parsed.L,
      C: parsed.C,
      h: parsed.h,
    };
  }

  /** Read all token values from the current DOM cascade */
  function syncFromDOM() {
    if (typeof document === "undefined") return;
    systemScheme = detectScheme();
    const target = themeTarget();

    // Read and resolve every colour role for the active scheme
    for (const role of ALL_ROLES) colors[role] = readColor(role, target);

    fontText = readVar("--font-text", target);
    fontHeader = readVar("--font-header", target);
    fontInterface = readVar("--font-interface", target);
    fontMono = readVar("--font-monospace", target);
    fontSize =
      parseFloat(readVar("--font-text-size", target)) ||
      parseFloat(readVar("--font-size", target)) ||
      1;
    lineHeight = Math.min(
      1.75,
      Math.max(1.35, parseFloat(readVar("--density-base", target)) || parseFloat(readVar("--line-height", target)) || 1.414),
    );
    ratio = parseFloat(readVar("--optical-ratio", target)) || 1.414;

    const rawGap = readVar("--page-padding", target);
    const pxSpace = resolvePx("var(--space)");

    // Calculate body gap multiplier
    const pxGap = resolvePx(rawGap);
    gapBody = pxSpace ? pxGap / pxSpace : 1;

    // The rhythm: how much heavier than a text gap the space around a block is (`--rhythm-block-scale`).
    rhythmGap = parseFloat(readVar("--rhythm-block-scale", target)) || 2;

    // Calculate radius multiplier
    const rawRadius = readVar("--radius", target);
    const pxRadius = resolvePx(rawRadius);
    radius = pxSpace ? pxRadius / pxSpace : 0;

    debug = isDebugLayerOn();
    guidesOff = debugGuidesOff();
    hasProse = proseElements().length > 0;
    proseLeft = isProseLeft();
    theme =
      document.documentElement.getAttribute("data-theme") ||
      document.body?.getAttribute("data-theme") ||
      "";
    viewportW = window.innerWidth;
    for (const control of LAYOUT_CONTROLS) layout[control.id] = readControl(control, target);
  }


  /** Put the DOM back as the saved session left it (after load, and after each Astro page swap). */
  function applySessionToDOM() {
    const root = document.documentElement;
    const { theme: savedTheme, overrides = {} } = readSession();

    if (userScheme !== "auto") root.setAttribute("data-workshop-scheme", userScheme);
    else root.removeAttribute("data-workshop-scheme");

    // The theme chosen in the panel has the last word
    if (savedTheme !== undefined) {
      if (savedTheme) root.setAttribute("data-theme", savedTheme);
      else root.removeAttribute("data-theme");
    }

    for (const [token, value] of Object.entries(overrides)) applyVar(token, value);
    if (proseOverride !== undefined) applyProseLeft(proseOverride);

    // Read current values from the cascade (the debug layer included)
    syncFromDOM();
  }

  /** The page without the Workshop's changes — hold to look, release to get them back. */
  function startCompare() {
    if (comparing || !canCompare) return;
    comparing = true;
    const root = document.documentElement;
    for (const token of RESET_TOKENS) clearVar(token);
    root.removeAttribute("data-workshop-scheme");
    applyProseLeft(undefined);
    if (originalTheme) root.setAttribute("data-theme", originalTheme);
    else root.removeAttribute("data-theme");
  }

  function endCompare() {
    if (!comparing) return;
    comparing = false;
    applySessionToDOM();
  }

  /** Copy the overrides as a note's frontmatter (the framework's own token keys). */
  function copyFrontmatter() {
    const { overrides, theme: chosen } = readSession();
    const text = toFrontmatter(overrides, { theme: chosen });
    if (text) {
      navigator.clipboard?.writeText(text);
      window.toast?.("Frontmatter copied", "success");
    } else {
      window.toast?.("Nothing to copy: no changes yet", "info");
    }
  }

  /** Read one layout control as the cascade resolves it, in the control's own unit. */
  function readControl(control, target) {
    const rootPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    if (control.unit === "ms") return withinRange(control, parseDuration(readVar(control.token, target)));
    return withinRange(control, fromPx(resolvePx(`var(${control.token})`), control.unit, rootPx));
  }

  function onLayoutInput(id, e) {
    const control = LAYOUT_CONTROLS.find((c) => c.id === id);
    const value = parseFloat(e.target.value);
    layout[id] = value;
    writeVar(control.token, controlWrite(control, value));
  }

  /** Copy current overrides as CSS to clipboard */
  function copyCSS() {
    const css = EDITABLE_TOKENS.filter((t) => modified.has(t))
      .map((t) => `  ${t}: ${document.documentElement.style.getPropertyValue(t).trim()};`)
      .join("\n");
    if (css) {
      navigator.clipboard?.writeText(`:root {\n${css}\n}`);
      window.toast?.("CSS copied", "success");
    } else {
      window.toast?.("No overrides to copy", "info");
    }
  }

  // =========================================================================
  // LIFECYCLE
  // =========================================================================
  /** Wire the document-level listeners; returns the cleanup. Call from onMount. */
  function start() {
    if (duplicate) {
      // Another Workshop owns the panel: ask it for what this one was mounted to do.
      requestAnimationFrame(() => {
        if (open) sendCommand(COMMANDS.open);
        if (pin) sendCommand(COMMANDS.pin);
      });
      return;
    }

    version = document.documentElement.dataset.standardVersion || "";
    viewportW = window.innerWidth;

    // Attempt to read CSS transition variables so the Svelte fly transition
    // matches the CSS page margin transition. Use the single trusted token
    // `--transition` first and fall back to `--transition-slow` if not present.
    try {
      const cs = getComputedStyle(document.documentElement);

      // Prefer --transition; fall back to --transition-slow if missing.
      let transRaw = (cs.getPropertyValue("--transition") || "").trim();
      if (!transRaw) {
        transRaw = (cs.getPropertyValue("--transition-slow") || "").trim();
      }

      if (transRaw) {
        // Extract duration (e.g. "1s cubic-bezier(...)" or "200ms ease")
        const durMatch = transRaw.match(/([\d.]+)(ms|s)/);
        if (durMatch) {
          sidebarDuration =
            durMatch[2] === "ms"
              ? parseFloat(durMatch[1])
              : parseFloat(durMatch[1]) * 1000;
        }

        // Extract easing curve from the same variable (cubic-bezier)
        const easeMatch = transRaw.match(/cubic-bezier\(([^)]+)\)/);
        if (easeMatch && easeMatch[1]) {
          const nums = easeMatch[1].split(",").map((n) => parseFloat(n.trim()));
          if (nums.length === 4 && nums.every((v) => !Number.isNaN(v))) {
            customEasing = bezier(nums[0], nums[1], nums[2], nums[3]);
          }
        }
      }
    } catch (err) {
      // If anything goes wrong (SSR, missing vars, parsing), fall back to defaults.
    }

    // Listen for system color scheme changes
    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    const onSchemeChange = (e) => {
      systemScheme = e.matches ? "dark" : "light";
      requestAnimationFrame(syncFromDOM);
    };
    mql.addEventListener("change", onSchemeChange);

    originalTheme = document.documentElement.getAttribute("data-theme") ?? "";
    debug = restoreDebugLayer();
    guidesOff = debugGuidesOff();
    applySessionToDOM();
    syncHandlerVisibility();
    if (open) view = "open";
    if (pin) pinned = true;
    const onAfterSwap = () => {
      originalTheme = document.documentElement.getAttribute("data-theme") ?? "";
      restoreDebugLayer();
      applySessionToDOM();
      syncHandlerVisibility();
    };
    document.addEventListener("astro:after-swap", onAfterSwap);

    const cycle = () => {
      if (view === "dormant") {
        view = "open";
        pinned = true;
      } else if (!pinned) {
        pinned = true;
      } else {
        collapseWorkshop();
      }
    };

    // Commands from the launcher, the launcher palette, the dev toolbar, the Studio…
    function onCommand(e) {
      switch (e.detail?.command) {
        case COMMANDS.open:
          view = "open";
          break;
        case COMMANDS.close:
          view = "dormant";
          break;
        case COMMANDS.toggle:
          view = view === "dormant" ? "open" : "dormant";
          if (view === "open") pinned = true;
          break;
        case COMMANDS.pin:
          pinned = true;
          break;
        case COMMANDS.unpin:
          pinned = false;
          break;
        case COMMANDS.cycle:
          cycle();
          break;
        case COMMANDS.toggleDebug:
          setDebug(!debug);
          break;
        case COMMANDS.compareStart:
          startCompare();
          break;
        case COMMANDS.compareEnd:
          endCompare();
          break;
      }
    }
    window.addEventListener(COMMAND_EVENT, onCommand);
    const stopDebug = onDebugLayer((on, off) => {
      debug = on;
      guidesOff = off;
    }); // the toolbar or ::debug flipped it

    function onKey(e) {
      if (e.key === "Escape" && view !== "dormant") view = "dormant";
    }

    function onResize() {
      viewportW = window.innerWidth;
    }

    function onScroll() {
      isScrolling = true;
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        isScrolling = false;
      }, 500);
    }

    function onGlobalClick(e) {
      if (view !== "open" || pinned) return;
      if (sidebarEl && e.composedPath().includes(sidebarEl)) return;
      if (
        e.target.closest?.(".workshop-trigger") ||
        e.target.closest?.("[data-workshop-toggle]")
      )
        return;
      view = "dormant";
    }

    const domObserver = new MutationObserver(() => {
      syncHandlerVisibility();
      requestAnimationFrame(syncFromDOM);
    });
    domObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: [
        "data-theme",
        "data-color-mode",
        "class",
        "data-workshop-scheme",
        "data-workshop-handler",
        "data-workshop-no-handler",
      ],
    });

    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onGlobalClick);
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      domObserver.disconnect();
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onGlobalClick);
      window.removeEventListener(COMMAND_EVENT, onCommand);
      stopDebug();
      document.removeEventListener("astro:after-swap", onAfterSwap);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll);
      mql.removeEventListener("change", onSchemeChange);
      delete window.__stndWorkshopClaimed;
      delete document.documentElement.dataset.workshopState;
    };
  }

  // =========================================================================
  // EFFECTS
  // =========================================================================

  // Shrink the page only when the Workshop is pinned open on wide screens
  $effect(() => {
    if (duplicate) return;
    if (typeof document === "undefined") return;
    const el = document.documentElement;
    if (view === "open" && pinned) {
      el.classList.add("workshop-open");
    } else {
      el.classList.remove("workshop-open");
    }
  });

  $effect(() => {
    if (duplicate) return;
    if (typeof window === "undefined") return;
    updateSession({ panel: view === "dormant" ? undefined : view });
    document.documentElement.dataset.workshopState = view;
    window.dispatchEvent(
      new CustomEvent(STATE_EVENT, { detail: { state: view, pinned } }),
    );
  });

  // Render 2D color area on canvas whenever active picker, hue, or picker open state changes
  $effect(() => {
    if (!activePicker || !pickerCanvasEl) return;
    const canvas = pickerCanvasEl;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const imgData = ctx.createImageData(width, height);
    const data = imgData.data;

    const cur = oklchOf(activePicker);
    const h = cur.h;

    // Render 2D grid: X = Chroma (0 to MAX_CHROMA), Y = Lightness (1 at top to 0 at bottom)
    for (let y = 0; y < height; y++) {
      const L = 1 - y / (height - 1);
      for (let x = 0; x < width; x++) {
        const C = (x / (width - 1)) * MAX_CHROMA;
        const rgb = oklchToRgb(L, C, h);
        const idx = (y * width + x) * 4;
        data[idx] = rgb.r;
        data[idx + 1] = rgb.g;
        data[idx + 2] = rgb.b;
        data[idx + 3] = rgb.inGamut ? 255 : 180;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  });

  // =========================================================================
  // HANDLERS — Theme
  // =========================================================================
  function onThemeChange(e) {
    const t = e.target.value;
    theme = t;

    // Clear every inline token override so the new theme's cascade wins
    for (const token of RESET_TOKENS) clearVar(token);
    modified = new Set();

    setSiteTheme(t);
    updateSession({ theme: t, overrides: undefined });

    // Re-read all values after the cascade settles
    requestAnimationFrame(syncFromDOM);
    window.toast?.(`Theme: ${t || "None"}`, "info");
  }

  // =========================================================================
  // HANDLERS — Color Picker
  // =========================================================================
  function toggleColorPicker(role) {
    activePicker = activePicker === role ? null : role;
  }

  function updateColorFromOklch(role, newOklch) {
    const L = clamp(newOklch.L, 0, 1);
    const C = clamp(newOklch.C, 0, MAX_CHROMA);
    const h = ((newOklch.h % 360) + 360) % 360;

    const rgb = oklchToRgb(L, C, h);
    const hex = rgbToHex(rgb);
    const oklchStr = formatOklch(L, C, h);
    const formatted = pickerFormat === "hex" ? hex : oklchStr;

    colors[role] = { css: formatted, hex, L, C, h };
    writeVar(tokenOf(role), formatted);
  }

  function onColorText(role, e) {
    const val = e.target.value;
    const parsed = parseCssColor(val, themeTarget());
    colors[role] = { css: val, hex: parsed.hex, L: parsed.L, C: parsed.C, h: parsed.h };
    writeVar(tokenOf(role), val);
  }

  function onSliderInput(role, channel, e) {
    const val = parseFloat(e.target.value);
    const cur = { ...oklchOf(role) };
    cur[channel] = val;
    updateColorFromOklch(role, cur);
  }

  function handlePlanePointer(e) {
    if (!pickerCanvasEl || !activePicker) return;
    const rect = pickerCanvasEl.getBoundingClientRect();
    const x = clamp(e.clientX - rect.left, 0, rect.width);
    const y = clamp(e.clientY - rect.top, 0, rect.height);

    const C = (x / rect.width) * MAX_CHROMA;
    const L = 1 - y / rect.height;

    const cur = oklchOf(activePicker);
    updateColorFromOklch(activePicker, { L, C, h: cur.h });
  }

  function onPlanePointerDown(e) {
    isDraggingPlane = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    handlePlanePointer(e);
  }

  function onPlanePointerMove(e) {
    if (!isDraggingPlane) return;
    handlePlanePointer(e);
  }

  function onPlanePointerUp(e) {
    if (isDraggingPlane) {
      isDraggingPlane = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        /* noop */
      }
    }
  }

  async function pickWithEyeDropper(role) {
    if (!hasEyeDropper) return;
    try {
      const eyeDropper = new window.EyeDropper();
      const result = await eyeDropper.open();
      if (result?.sRGBHex) {
        const parsed = parseCssColor(result.sRGBHex);
        updateColorFromOklch(role, parsed);
      }
    } catch {
      /* User dismissed eyedropper */
    }
  }

  function applyPreset(role, val) {
    const target = themeTarget();
    const parsed = parseCssColor(val, target);
    updateColorFromOklch(role, parsed);
  }

  // =========================================================================
  // HANDLERS — Scale
  // =========================================================================
  function onFontSizeInput(e) {
    fontSize = parseFloat(e.target.value);
    clearVar("--font-size"); // superseded by --font-text-size
    writeAll(scaleWrites.fontSize(fontSize));
  }

  function onLineHeightInput(e) {
    lineHeight = parseFloat(e.target.value);
    writeAll(scaleWrites.lineHeight(lineHeight));
  }

  function onRatioInput(e) {
    ratio = parseFloat(e.target.value);
    writeAll(scaleWrites.ratio(ratio));
  }

  function onGapInput(e) {
    gapBody = parseFloat(e.target.value);
    writeAll(scaleWrites.pageGap(gapBody));
  }

  function onRhythmGapInput(e) {
    rhythmGap = parseFloat(e.target.value);
    writeAll(scaleWrites.rhythm(rhythmGap));
  }

  function onRadiusInput(e) {
    radius = parseFloat(e.target.value);
    writeAll(scaleWrites.radius(radius));
  }

  // =========================================================================
  // HANDLERS — Debug
  // =========================================================================
  function setDebug(on) {
    debug = setDebugLayer(on);
    window.toast?.(`Debug ${on ? "on" : "off"}`, "info");
  }

  /** Align every `.prose` container left (or centre it again); remembered for this tab. */
  function setProseLeft(on) {
    applyProseLeft(on);
    proseOverride = on;
    proseLeft = on;
    updateSession({ proseLeft: on });
  }

  function setGuide(id, on) {
    setDebugGuide(id, on);
    guidesOff = debugGuidesOff();
  }

  // =========================================================================
  // HANDLERS — Reset
  // =========================================================================
  /** Forget the theme, colour scheme and every token override (here and in storage). */
  async function resetPreferences() {
    for (const token of RESET_TOKENS) clearVar(token);
    document.documentElement.removeAttribute("data-workshop-scheme");
    applyProseLeft(undefined);
    proseOverride = undefined;
    updateSession({ theme: undefined, scheme: undefined, overrides: undefined, proseLeft: undefined });
    await resetSiteTheme();
    userScheme = "auto";
    modified = new Set();
    theme = "";
    requestAnimationFrame(syncFromDOM);
  }

  async function resetAll() {
    await resetPreferences();
    debug = setDebugLayer(false);
    updateSession({ sections: undefined });
    window.toast?.("All tokens reset", "info");
  }

  function setSectionOpen(key, open) {
    if (isSectionOpen(key) === open) return;
    sectionsOpen = { ...sectionsOpen, [key]: open };
  }

  // =========================================================================
  // DERIVED
  // =========================================================================
  let modCount = $derived(modified.size + (proseOverride === undefined ? 0 : 1));

  /** Open the panel and pin it (the trigger button, `toggle`). */
  function openPinned() {
    clearTimeout(openTimer);
    view = "open";
    pinned = true;
  }

  return {
    get sidebarDuration() { return sidebarDuration; },
    set sidebarDuration(v) { sidebarDuration = v; },
    get customEasing() { return customEasing; },
    set customEasing(v) { customEasing = v; },
    get handlerVisible() { return handlerVisible; },
    set handlerVisible(v) { handlerVisible = v; },
    get view() { return view; },
    set view(v) { view = v; },
    get isScrolling() { return isScrolling; },
    set isScrolling(v) { isScrolling = v; },
    get pinned() { return pinned; },
    set pinned(v) { pinned = v; },
    get sidebarEl() { return sidebarEl; },
    set sidebarEl(v) { sidebarEl = v; },
    get colors() { return colors; },
    get layout() { return layout; },
    get comparing() { return comparing; },
    get canCompare() { return canCompare; },
    startCompare,
    endCompare,
    copyFrontmatter,
    onLayoutInput,
    get activePicker() { return activePicker; },
    set activePicker(v) { activePicker = v; },
    get pickerFormat() { return pickerFormat; },
    set pickerFormat(v) { pickerFormat = v; },
    get pickerCanvasEl() { return pickerCanvasEl; },
    set pickerCanvasEl(v) { pickerCanvasEl = v; },
    get isDraggingPlane() { return isDraggingPlane; },
    set isDraggingPlane(v) { isDraggingPlane = v; },
    get modified() { return modified; },
    set modified(v) { modified = v; },
    get version() { return version; },
    set version(v) { version = v; },
    get viewportW() { return viewportW; },
    set viewportW(v) { viewportW = v; },
    TABS,
    get activeTab() { return activeTab; },
    set activeTab(v) { activeTab = v; },
    get sectionsOpen() { return sectionsOpen; },
    set sectionsOpen(v) { sectionsOpen = v; },
    get systemScheme() { return systemScheme; },
    set systemScheme(v) { systemScheme = v; },
    get userScheme() { return userScheme; },
    set userScheme(v) { userScheme = v; },
    get scheme() { return scheme; },
    get fontText() { return fontText; },
    set fontText(v) { fontText = v; },
    get fontHeader() { return fontHeader; },
    set fontHeader(v) { fontHeader = v; },
    get fontInterface() { return fontInterface; },
    set fontInterface(v) { fontInterface = v; },
    get fontMono() { return fontMono; },
    set fontMono(v) { fontMono = v; },
    get fontSize() { return fontSize; },
    set fontSize(v) { fontSize = v; },
    get lineHeight() { return lineHeight; },
    set lineHeight(v) { lineHeight = v; },
    get rhythmGap() { return rhythmGap; },
    set rhythmGap(v) { rhythmGap = v; },
    get ratio() { return ratio; },
    set ratio(v) { ratio = v; },
    get gapBody() { return gapBody; },
    set gapBody(v) { gapBody = v; },
    get radius() { return radius; },
    set radius(v) { radius = v; },
    get debug() { return debug; },
    set debug(v) { debug = v; },
    get guidesOff() { return guidesOff; },
    get proseLeft() { return proseLeft; },
    get hasProse() { return hasProse; },
    get theme() { return theme; },
    set theme(v) { theme = v; },
    get modCount() { return modCount; },
    THEMES,
    FONTS,
    MAX_CHROMA,
    hasEyeDropper,
    duplicate,
    oklchOf,
    tokenOf,
    writeAll,
    syncHandlerVisibility,
    selectFont,
    previewFont,
    openWorkshop,
    hoverOpenWorkshop,
    requestCloseWorkshop,
    cancelCloseWorkshop,
    togglePinned,
    collapseWorkshop,
    setTab,
    writeVar,
    syncFromDOM,
    copyCSS,
    start,
    onThemeChange,
    toggleColorPicker,
    updateColorFromOklch,
    onColorText,
    onSliderInput,
    handlePlanePointer,
    onPlanePointerDown,
    onPlanePointerMove,
    onPlanePointerUp,
    pickWithEyeDropper,
    applyPreset,
    onFontSizeInput,
    onLineHeightInput,
    onRatioInput,
    onGapInput,
    onRhythmGapInput,
    onRadiusInput,
    setDebug,
    setGuide,
    setProseLeft,
    resetPreferences,
    resetAll,
    setSectionOpen,
    isSectionOpen,
    openPinned,
    start,
  };
}
