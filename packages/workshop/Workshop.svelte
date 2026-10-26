<script>
  /**
   * @stnd/workshop — The Design Workshop
   *
   * Svelte 5 island: full-height side panel for live-editing
   * the seed-first color system, typography, and scale tokens.
   * Inspired by https://rsms.me/inter/lab/
   *
   * Integration: <Workshop client:load /> inside a transition:persist zone.
   * Keyboard: ⇧⌘S toggle · ⇧⌘D debug · Esc close
   */
  import { onMount } from "svelte";
  import { fly, slide } from "@stnd/ui/transitions.js";
  import bezier from "bezier-easing";
  import { modules as loadedModules } from "virtual:stnd/modules-metadata";
  import { confirm } from "@stnd/ui/dialog.js";
  import Combobox from "@stnd/ui/Combobox.svelte";
  import {
    clamp,
    oklchToRgb,
    rgbToHex,
    formatOklch,
    parseCssColor,
  } from "./color.js";

  // Sidebar transition parameters (defaults)
  let sidebarDuration = $state(220); // milliseconds
  let customEasing = $state(bezier(0.22, 1, 0.36, 1));

  // =========================================================================
  // MODULE METADATA — dynamic theme & font discovery
  // =========================================================================
  const THEMES = [
    { value: "", label: "None" },
    { value: "default", label: "Default" },
    ...loadedModules
      .filter((m) => m.meta?.type === "theme")
      .map((m) => ({ value: m.meta.themeId, label: m.meta.label }))
      .sort((a, b) => a.label.localeCompare(b.label)),
  ];

  const FONTS = [
    ...new Set(
      loadedModules
        .filter((m) => m.meta?.type === "font")
        .flatMap((m) => m.meta.families || m.meta.label || []),
    ),
  ].sort((a, b) => a.localeCompare(b));

  const MAX_CHROMA = 0.32;
  const BG_PRESETS = [
    { label: "Pure White", value: "#ffffff" },
    { label: "Warm Paper", value: "#f7f3ee" },
    { label: "Soft Cream", value: "oklch(0.955 0.018 85)" },
    { label: "Sage Mist", value: "oklch(0.95 0.016 150)" },
    { label: "Warm Charcoal", value: "#231e1a" },
    { label: "Deep Slate", value: "oklch(0.19 0.015 255)" },
    { label: "Carbon", value: "#141413" },
  ];
  const ACCENT_PRESETS = [
    { label: "Signal Red", value: "oklch(0.6 0.2 27)" },
    { label: "Amber", value: "oklch(0.5 0.12 55)" },
    { label: "Forest", value: "oklch(0.5 0.12 150)" },
    { label: "Teal", value: "oklch(0.6 0.1 195)" },
    { label: "Ocean", value: "oklch(0.55 0.15 245)" },
    { label: "Violet", value: "oklch(0.5 0.18 300)" },
    { label: "Candy Pink", value: "oklch(0.65 0.22 355)" },
  ];
  const FG_PRESETS = [
    { label: "Warm Ink", value: "#262626" },
    { label: "Espresso", value: "#4a341c" },
    { label: "Forest Ink", value: "oklch(0.392 0.0488 67.4)" },
    { label: "Navy Ink", value: "oklch(0.28 0.045 255)" },
    { label: "Warm Parchment", value: "#e6cfb3" },
    { label: "Soft Ivory", value: "oklch(0.88 0.018 85)" },
    { label: "Pure White", value: "#ffffff" },
  ];

  // =========================================================================
  // STATE
  // =========================================================================
  // Props. `open` opens the panel on mount and `pin` keeps it open: the Studio
  // page embeds the Workshop that way, so it works in production too.
  // `showHandler` controls whether the floating edge pastille/handler is rendered.
  let { open = false, pin = false, showHandler = true } = $props();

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

  let view = $state("dormant"); // dormant | open
  let closeTimer;
  let isScrolling = $state(false);
  let pinned = $state(false);
  let scrollTimer;
  let sidebarEl = $state();

  // Custom OKLCH color picker state
  let activePicker = $state(null); // null | "bg" | "fg" | "accent"
  let pickerFormat = $state("oklch"); // "oklch" | "hex"
  let bgOklch = $state({ L: 1, C: 0, h: 0 });
  let fgOklch = $state({ L: 0.2, C: 0, h: 0 });
  let accentOklch = $state({ L: 0.6, C: 0.15, h: 30 });
  let pickerCanvasEl = $state();
  let isDraggingPlane = $state(false);
  const hasEyeDropper =
    typeof window !== "undefined" && "EyeDropper" in window;

  function selectFont(token, name) {
    if (!name) return;
    const clean = name.trim().replace(/^"|"$/g, "");
    const val = clean.includes(" ") ? `"${clean}"` : clean;
    writeVar(token, val);
    loadGoogleFont(clean);
    if (token === "--font-text") fontText = val;
    else if (token === "--font-header") fontHeader = val;
    else if (token === "--font-interface") fontInterface = val;
    else if (token === "--font-monospace") fontMono = val;
  }

  function previewFont(token, previewName, committedValue) {
    if (typeof document === "undefined") return;
    if (previewName) {
      const clean = previewName.trim().replace(/^"|"$/g, "");
      const val = clean.includes(" ") ? `"${clean}"` : clean;
      loadGoogleFont(clean);
      document.documentElement.style.setProperty(token, val);
    } else {
      if (modified.has(token) && committedValue) {
        document.documentElement.style.setProperty(token, committedValue);
      } else {
        document.documentElement.style.removeProperty(token);
      }
    }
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
    try {
      sessionStorage.setItem("stnd-pinned", String(pinned));
    } catch {}
  }

  function collapseWorkshop() {
    pinned = false;
    try {
      sessionStorage.setItem("stnd-pinned", "false");
    } catch {}
    view = "dormant";
  }

  let modified = $state(new Set());
  let version = $state("");
  let viewportW = $state(0);

  // Active Tab: "colors" | "typography" | "info"
  const WORKSHOP_TAB_KEY = "stnd:workshop:tab";
  let activeTab = $state("colors");
  if (typeof localStorage !== "undefined") {
    try {
      const savedTab = localStorage.getItem(WORKSHOP_TAB_KEY);
      if (savedTab && ["colors", "typography", "info"].includes(savedTab)) {
        activeTab = savedTab;
      }
    } catch {}
  }

  function setTab(tab) {
    activeTab = tab;
    if (typeof localStorage !== "undefined") {
      try {
        localStorage.setItem(WORKSHOP_TAB_KEY, tab);
      } catch {}
    }
  }

  // Collapsible sections
  let sectionsOpen = $state({
    theme: true,
    colors: true,
    typography: true,
    debug: true,
    links: true,
  });

  /** Detect the active scheme of the current page */
  function detectPageScheme() {
    if (typeof document === "undefined") return "light";
    const root = document.documentElement;
    const body = document.body;
    const explicitMode =
      root.getAttribute("data-color-mode") ||
      body?.getAttribute("data-color-mode");
    if (explicitMode === "dark" || explicitMode === "light") {
      return explicitMode;
    }
    if (
      root.classList.contains("theme-dark") ||
      body?.classList.contains("theme-dark")
    ) {
      return "dark";
    }
    if (
      root.classList.contains("theme-light") ||
      body?.classList.contains("theme-light")
    ) {
      return "light";
    }
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  // Color scheme detection
  let systemScheme = $state(detectPageScheme());
  let userScheme = $state("auto");
  let scheme = $derived(userScheme === "auto" ? systemScheme : userScheme);

  $effect(() => {
    if (duplicate) return;
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.setItem("stnd-scheme", userScheme);
      sessionStorage.setItem("stnd-pinned", String(pinned));
      sessionStorage.setItem("stnd-sections", JSON.stringify(sectionsOpen));
    }
    if (typeof document !== "undefined") {
      if (userScheme === "auto") {
        document.documentElement.removeAttribute("data-workshop-scheme");
      } else {
        document.documentElement.setAttribute("data-workshop-scheme", userScheme);
      }
      requestAnimationFrame(syncFromDOM);
    }
  });
  let bgToken = $derived(
    scheme === "dark" ? "--color-dark-background" : "--color-light-background",
  );
  let fgToken = $derived(
    scheme === "dark" ? "--color-dark-foreground" : "--color-light-foreground",
  );
  let accentToken = $derived(
    scheme === "dark" ? "--color-dark-accent" : "--color-light-accent",
  );
  const oklchOf = (role) =>
    role === "bg" ? bgOklch : role === "fg" ? fgOklch : accentOklch;
  const tokenOf = (role) =>
    role === "bg" ? bgToken : role === "fg" ? fgToken : accentToken;
  const ROLE_LABEL = { bg: "Background", fg: "Foreground", accent: "Accent" };

  // Quick panel seeds (scheme-aware)
  let seedBg = $state("");
  let seedFg = $state("");
  let seedBgHex = $state("#ffffff");
  let seedFgHex = $state("#262626");
  let seedAccent = $state("");
  let seedAccentHex = $state("transparent");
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
  let debug = $state(false);
  let eink = $state(false);
  let ink = $state(false);
  let texture = $state(false);
  let stnd1 = $state(false);
  let stnd2 = $state(false);
  let stnd3 = $state(false);
  let theme = $state("");

  // Google Fonts tracking
  const fontsLoaded = new Set();

  // Stored defaults for reset
  let defaults = {};

  // =========================================================================
  // HELPERS
  // =========================================================================

  /** Find the element carrying the page's active theme tokens */
  function getThemeTargetElement() {
    if (typeof document === "undefined") return null;
    if (document.documentElement.hasAttribute("data-theme")) {
      return document.documentElement;
    }
    if (document.body?.hasAttribute("data-theme")) {
      return document.body;
    }
    return document.documentElement;
  }

  /** Read a CSS custom property, resolving one level of var() */
  function readVar(token, el) {
    if (typeof document === "undefined") return "";
    const target = el || getThemeTargetElement() || document.documentElement;
    const cs = getComputedStyle(target);
    const raw = cs.getPropertyValue(token).trim();
    if (!raw) return "";
    const m = raw.match(/^var\(--([\w-]+)\)$/);
    return m ? cs.getPropertyValue(`--${m[1]}`).trim() : raw;
  }

  /** Write an inline override and mark as modified */
  function writeVar(token, value) {
    document.documentElement.style.setProperty(token, value);
    if (document.body?.hasAttribute("data-theme")) {
      document.body.style.setProperty(token, value);
    }
    modified = new Set([...modified, token]);

    // Persist to session
    try {
      const overrides = JSON.parse(
        sessionStorage.getItem("stnd-overrides") || "{}",
      );
      overrides[token] = value;
      sessionStorage.setItem("stnd-overrides", JSON.stringify(overrides));
    } catch {
      /* noop */
    }
  }

  /** Resolve a CSS length (var, calc, unit) to pixels */
  function resolvePx(value) {
    if (typeof document === "undefined" || !value) return 0;
    try {
      const el = document.createElement("div");
      el.style.position = "absolute";
      el.style.visibility = "hidden";
      el.style.width = value;
      document.body.appendChild(el);
      const px = parseFloat(getComputedStyle(el).width);
      el.remove();
      return isNaN(px) ? 0 : px;
    } catch {
      return 0;
    }
  }

  /** Read all token values from the current DOM cascade */
  function syncFromDOM() {
    if (typeof document === "undefined") return;
    systemScheme = detectPageScheme();
    const target = getThemeTargetElement();

    // Read and resolve the active scheme's background and foreground seeds
    const rawBg = readVar(bgToken, target);
    const rawFg = readVar(fgToken, target);

    const parsedBg = parseCssColor(
      rawBg && !/\b(from|light-dark|var)\b/i.test(rawBg)
        ? rawBg
        : `var(${bgToken}, var(--color-background))`,
      target,
    );
    const parsedFg = parseCssColor(
      rawFg && !/\b(from|light-dark|var)\b/i.test(rawFg)
        ? rawFg
        : `var(${fgToken}, var(--color-foreground))`,
      target,
    );

    seedBg =
      rawBg && !/\b(from|light-dark|var|calc|color-mix)\b/i.test(rawBg)
        ? rawBg
        : parsedBg.css;
    seedFg =
      rawFg && !/\b(from|light-dark|var|calc|color-mix)\b/i.test(rawFg)
        ? rawFg
        : parsedFg.css;

    seedBgHex = parsedBg.hex;
    seedFgHex = parsedFg.hex;
    bgOklch = { L: parsedBg.L, C: parsedBg.C, h: parsedBg.h };
    fgOklch = { L: parsedFg.L, C: parsedFg.C, h: parsedFg.h };

    const rawAccent = readVar(accentToken, target);
    const parsedAccent = parseCssColor(
      rawAccent && !/\b(from|light-dark|var)\b/i.test(rawAccent)
        ? rawAccent
        : `var(${accentToken}, var(--color-accent))`,
      target,
    );
    seedAccent =
      rawAccent && !/\b(from|light-dark|var|calc|color-mix)\b/i.test(rawAccent)
        ? rawAccent
        : parsedAccent.css;
    seedAccentHex = parsedAccent.hex;
    accentOklch = { L: parsedAccent.L, C: parsedAccent.C, h: parsedAccent.h };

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

    debug = document.documentElement.classList.contains("stnd-debug");
    eink = document.documentElement.classList.contains("standard-eink");
    theme =
      document.documentElement.getAttribute("data-theme") ||
      document.body?.getAttribute("data-theme") ||
      "";
    viewportW = window.innerWidth;
  }

  /** Store current computed values as defaults for reset */
  function storeDefaults() {
    const tokens = [
      "--color-light-background",
      "--color-light-foreground",
      "--color-dark-background",
      "--color-dark-foreground",
      "--color-light-accent",
      "--color-dark-accent",
      "--font-text",
      "--font-header",
      "--font-interface",
      "--font-monospace",
      "--font-text-size",
      "--density",
      "--ratio",
      "--optical-ratio",
      "--page-padding",
      "--reading-width",
      "--rhythm-block-scale",
      "--radius",
    ];
    for (const t of tokens) {
      defaults[t] = readVar(t);
    }
  }

  /** Load a Google Font by family name */
  function loadGoogleFont(family) {
    if (!family) return;
    const clean = family.trim().replace(/^"|"$/g, "");
    const system = [
      "system-ui",
      "sans-serif",
      "serif",
      "monospace",
      "cursive",
      "ui-monospace",
      "ui-sans-serif",
      "ui-serif",
      "ui-rounded",
      "Georgia",
      "Times New Roman",
      "Arial",
    ];
    if (
      !clean ||
      system.includes(clean) ||
      FONTS.includes(clean) ||
      fontsLoaded.has(clean)
    )
      return;
    fontsLoaded.add(clean);
    const encoded = encodeURIComponent(clean);
    try {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = `https://fonts.googleapis.com/css2?family=${encoded}:wght@100..900&display=swap`;
      document.head.appendChild(link);
    } catch {
      /* noop */
    }
  }

  /** Copy current overrides as CSS to clipboard */
  function copyCSS() {
    const tokens = [
      "--color-light-background",
      "--color-light-foreground",
      "--color-dark-background",
      "--color-dark-foreground",
      "--color-light-accent",
      "--color-dark-accent",
      "--font-text",
      "--font-header",
      "--font-interface",
      "--font-monospace",
      "--font-text-size",
      "--density",
      "--ratio",
      "--optical-ratio",
      "--page-padding",
      "--reading-width",
      "--rhythm-block-scale",
      "--radius",
    ];
    const css = tokens
      .filter((t) => modified.has(t))
      .map(
        (t) =>
          `  ${t}: ${document.documentElement.style.getPropertyValue(t).trim()};`,
      )
      .join("\n");
    if (css) {
      navigator.clipboard?.writeText(`:root {\n${css}\n}`);
      window.toast?.("CSS copied", "success");
    } else {
      window.toast?.("No overrides to copy", "info");
    }
  }

  function getBreakpoint(w) {
    if (w < 640) return "Mobile";
    if (w < 768) return "Small";
    if (w < 1024) return "Medium";
    if (w < 1280) return "Large";
    return "X-Large";
  }

  /** Toggle debug overlay panels */
  function syncDebugOverlays(on) {
    document.querySelectorAll("[data-debug-overlay]").forEach((el) => {
      el.style.display = on ? "" : "none";
    });

    const overlay = document.getElementById("stnd-debug-overlay");
    if (overlay) {
      overlay.style.display = on ? "" : "none";
    } else if (on) {
      const div = document.createElement("div");
      div.id = "stnd-debug-overlay";
      div.setAttribute("data-debug-overlay", "");
      document.body.appendChild(div);
    }
  }

  // =========================================================================
  // LIFECYCLE
  // =========================================================================
  onMount(() => {
    if (duplicate) {
      let tries = 0;
      const relay = setInterval(() => {
        const first = window.StandardWorkshop;
        if (first) {
          if (open) first.open();
          if (pin) first.pin();
          clearInterval(relay);
        } else if (++tries > 40) clearInterval(relay);
      }, 50);
      return () => clearInterval(relay);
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

    const restoreWorkshopState = () => {
      if (typeof document === "undefined") return;

      const savedScheme = sessionStorage.getItem("stnd-scheme");
      if (savedScheme && ["auto", "light", "dark"].includes(savedScheme)) {
        userScheme = savedScheme;
      }
      if (userScheme !== "auto") {
        document.documentElement.setAttribute("data-workshop-scheme", userScheme);
      }

      // Re-apply Workshop theme (last word)
      const savedTheme = sessionStorage.getItem("stnd-theme");
      if (savedTheme !== null) {
        if (savedTheme) {
          document.documentElement.setAttribute("data-theme", savedTheme);
        } else {
          document.documentElement.removeAttribute("data-theme");
        }
      }

      const savedPinned = sessionStorage.getItem("stnd-pinned");
      if (savedPinned === "true") pinned = true;

      const savedDebug = sessionStorage.getItem("stnd-debug-mode");
      if (savedDebug === "true") {
        document.documentElement.classList.add("stnd-debug");
        debug = true;
      } else {
        document.documentElement.classList.remove("stnd-debug");
        debug = false;
      }

      // Restore debug class toggles (.ink, .texture, .stnd-1/2/3)
      const classes = [
        { k: "stnd-class-ink", c: "ink", s: (v) => (ink = v) },
        { k: "stnd-class-texture", c: "texture", s: (v) => (texture = v) },
        { k: "stnd-class-stnd-1", c: "stnd-1", s: (v) => (stnd1 = v) },
        { k: "stnd-class-stnd-2", c: "stnd-2", s: (v) => (stnd2 = v) },
        { k: "stnd-class-stnd-3", c: "stnd-3", s: (v) => (stnd3 = v) },
      ];

      classes.forEach(({ k, c, s }) => {
        const val = sessionStorage.getItem(k) === "true";
        document.documentElement.classList.toggle(c, val);
        s(val);
      });

      const savedPanel = sessionStorage.getItem("stnd-panel-state");
      if (savedPanel === "open") view = "open";

      // Restore sections
      try {
        const savedSections = JSON.parse(
          sessionStorage.getItem("stnd-sections") || "{}",
        );
        if (Object.keys(savedSections).length > 0) {
          sectionsOpen = { ...sectionsOpen, ...savedSections };
        }
      } catch {
        /* noop */
      }

      // Restore overrides
      try {
        const savedOverrides = JSON.parse(
          sessionStorage.getItem("stnd-overrides") || "{}",
        );
        if (savedOverrides["--font-size"]) {
          delete savedOverrides["--font-size"];
          document.documentElement.style.removeProperty("--font-size");
          try {
            sessionStorage.setItem("stnd-overrides", JSON.stringify(savedOverrides));
          } catch {
            /* noop */
          }
        }
        if (Object.keys(savedOverrides).length > 0) {
          for (const [token, value] of Object.entries(savedOverrides)) {
            document.documentElement.style.setProperty(token, value);
          }
          modified = new Set([...Object.keys(savedOverrides)]);
        } else {
          modified = new Set();
        }
      } catch {
        /* noop */
      }

      // Read current values from cascade
      syncFromDOM();
      storeDefaults();
      syncDebugOverlays(
        document.documentElement.classList.contains("stnd-debug"),
      );
    };

    restoreWorkshopState();
    syncHandlerVisibility();
    if (open) view = "open";
    if (pin) pinned = true;
    document.addEventListener("astro:after-swap", () => {
      restoreWorkshopState();
      syncHandlerVisibility();
    });

    // Global API for dev toolbar compatibility
    window.StandardWorkshop = {
      get state() {
        return view;
      },
      open() {
        view = "open";
      },
      close() {
        view = "dormant";
      },
      toggle() {
        view = view === "dormant" ? "open" : "dormant";
      },
      pin() {
        pinned = true;
      },
      unpin() {
        pinned = false;
      },
      refresh: syncFromDOM,
    };

    // Keyboard shortcuts
    function onKey(e) {
      const mod = navigator.platform.includes("Mac") ? e.metaKey : e.ctrlKey;
      const el = document.activeElement;
      const typing =
        !!el && (["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName) || el.isContentEditable);

      // Right-sidebar shortcut `]` when not typing
      if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey && e.key === "]") {
        e.preventDefault();
        if (view === "dormant") {
          view = "open";
          pinned = true;
        } else if (!pinned) {
          pinned = true;
        } else {
          collapseWorkshop();
        }
        return;
      }

      // Toggle workshop with Cmd/Ctrl+S (override default save shortcut)
      if (mod && !e.shiftKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        view = view === "dormant" ? "open" : "dormant";
        if (view === "open") pinned = true;
      }

      if (e.shiftKey && mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        view = view === "dormant" ? "open" : "dormant";
        if (view === "open") pinned = true;
      }
      if (mod && !e.shiftKey && e.key.toLowerCase() === "d") {
        e.preventDefault();
        view = view === "dormant" ? "open" : "dormant";
        if (view === "open") pinned = true;
      }
      if (e.shiftKey && mod && e.key.toLowerCase() === "d") {
        e.preventDefault();
        debug = !debug;
        document.documentElement.classList.toggle("stnd-debug", debug);
        sessionStorage.setItem("stnd-debug-mode", String(debug));
        syncDebugOverlays(debug);
        window.toast?.(`Debug ${debug ? "on" : "off"}`, "info");
      }
      if (e.key === "Escape" && view !== "dormant") {
        view = "dormant";
      }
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
        e.target.closest?.(".workshop-open-btn") ||
        e.target.closest?.("[data-workshop-toggle]") ||
        e.target.closest?.(".workshop-handler") ||
        e.target.closest?.(".workshop-handler-top")
      )
        return;
      view = "dormant";
    }

    function onTriggerClick(e) {
      if (e.target.closest?.("[data-workshop-toggle]")) {
        e.preventDefault();
        view = view === "dormant" ? "open" : "dormant";
        if (view === "open") pinned = true;
      }
    }
    window.addEventListener("click", onTriggerClick);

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
      window.removeEventListener("click", onTriggerClick);
      document.removeEventListener("astro:after-swap", restoreWorkshopState);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll);
      mql.removeEventListener("change", onSchemeChange);
      delete window.StandardWorkshop;
      delete window.__stndWorkshopClaimed;
    };
  });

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
    if (view === "dormant") {
      sessionStorage.removeItem("stnd-panel-state");
    } else {
      sessionStorage.setItem("stnd-panel-state", view);
    }
    try {
      window.dispatchEvent(
        new CustomEvent("standardlab:state", { detail: { state: view } }),
      );
    } catch {
      /* SSR guard */
    }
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

    // Clear ALL inline token overrides so the new theme's cascade wins
    const tokensToClear = [
      "--color-light-background",
      "--color-light-foreground",
      "--color-dark-background",
      "--color-dark-foreground",
      "--color-light-accent",
      "--color-dark-accent",
      "--font-text",
      "--font-header",
      "--font-interface",
      "--font-monospace",
      "--font-text-size",
      "--font-size",
      "--density",
      "--ratio",
      "--line-height",
      "--optical-ratio",
      "--page-padding",
      "--reading-width",
      "--rhythm-block-scale",
      "--rhythm-gap-new-line",
      "--radius",
    ];
    for (const tok of tokensToClear) {
      document.documentElement.style.removeProperty(tok);
    }
    modified = new Set();

    if (t) {
      document.documentElement.setAttribute("data-theme", t);
      try {
        document.cookie = `stnd_theme=${encodeURIComponent(t)}; Path=/; Max-Age=31536000; SameSite=Lax`;
        localStorage.setItem("std_theme", t);
      } catch (e) {}
    } else {
      document.documentElement.removeAttribute("data-theme");
      try {
        document.cookie = `stnd_theme=; Path=/; Max-Age=0; SameSite=Lax`;
        localStorage.removeItem("std_theme");
      } catch (e) {}
    }
    sessionStorage.setItem("stnd-theme", t);

    // Re-read all values after cascade settles
    requestAnimationFrame(() => {
      syncFromDOM();
      storeDefaults();
    });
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

    const token = tokenOf(role);

    if (role === "bg") {
      bgOklch = { L, C, h };
      seedBg = formatted;
      seedBgHex = hex;
    } else if (role === "fg") {
      fgOklch = { L, C, h };
      seedFg = formatted;
      seedFgHex = hex;
    } else {
      accentOklch = { L, C, h };
      seedAccent = formatted;
      seedAccentHex = hex;
    }

    writeVar(token, formatted);
  }

  function onColorText(role, e) {
    const val = e.target.value;
    const token = tokenOf(role);
    const target = getThemeTargetElement();
    const parsed = parseCssColor(val, target);

    if (role === "bg") {
      seedBg = val;
      seedBgHex = parsed.hex;
      bgOklch = { L: parsed.L, C: parsed.C, h: parsed.h };
    } else if (role === "fg") {
      seedFg = val;
      seedFgHex = parsed.hex;
      fgOklch = { L: parsed.L, C: parsed.C, h: parsed.h };
    } else {
      seedAccent = val;
      seedAccentHex = parsed.hex;
      accentOklch = { L: parsed.L, C: parsed.C, h: parsed.h };
    }
    writeVar(token, val);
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
    const target = getThemeTargetElement();
    const parsed = parseCssColor(val, target);
    updateColorFromOklch(role, parsed);
  }

  // =========================================================================
  // HANDLERS — Scale
  // =========================================================================
  function onFontSizeInput(e) {
    fontSize = parseFloat(e.target.value);
    document.documentElement.style.removeProperty("--font-size");
    if (document.body?.hasAttribute("data-theme")) {
      document.body.style.removeProperty("--font-size");
    }
    writeVar("--font-text-size", `${fontSize}rem`);
  }

  function onLineHeightInput(e) {
    lineHeight = parseFloat(e.target.value);
    writeVar("--density", String(lineHeight));
    writeVar("--line-height", String(lineHeight));
  }

  function onRatioInput(e) {
    ratio = parseFloat(e.target.value);
    writeVar("--ratio", String(ratio));
    writeVar("--optical-ratio", String(ratio));
  }

  function onGapInput(e) {
    gapBody = parseFloat(e.target.value);
    writeVar("--page-padding", `calc(var(--space) * ${gapBody})`);
  }

  function onRhythmGapInput(e) {
    rhythmGap = parseFloat(e.target.value);
    writeVar("--rhythm-block-scale", String(rhythmGap));
  }

  function onRadiusInput(e) {
    radius = parseFloat(e.target.value);
    writeVar("--radius", `calc(var(--space) * ${radius})`);
  }

  // =========================================================================
  // HANDLERS — Debug
  // =========================================================================
  function onDebugToggle(e) {
    debug = e.target.checked;
    document.documentElement.classList.toggle("stnd-debug", debug);
    sessionStorage.setItem("stnd-debug-mode", String(debug));
    syncDebugOverlays(debug);
    window.toast?.(`Debug ${debug ? "on" : "off"}`, "info");
  }

  function onEinkToggle(e) {
    eink = e.target.checked;
    document.documentElement.classList.toggle("standard-eink", eink);
    // E-ink state is often auto-detected or managed by client/eink.js
    // but here we allow manual override. We don't persist it to session
    // to avoid conflict with auto-detection on reload, or we could if desired.
    // For now, let's treat it as a temporary override in the Workshop.
    window.toast?.(`E-Ink Mode ${eink ? "on" : "off"}`, "info");
  }

  /** Toggle a global debug class and persist to sessionStorage */
  function onClassToggle(className, storageKey, e) {
    const checked = e.target.checked;
    // Update corresponding local state
    if (className === "ink") ink = checked;
    else if (className === "texture") texture = checked;
    else if (className === "stnd-1") stnd1 = checked;
    else if (className === "stnd-2") stnd2 = checked;
    else if (className === "stnd-3") stnd3 = checked;

    document.documentElement.classList.toggle(className, checked);
    try {
      sessionStorage.setItem(storageKey, String(checked));
    } catch {
      /* noop */
    }
    window.toast?.(`${className} ${checked ? "on" : "off"}`, "info");
  }

  // =========================================================================
  // HANDLERS — Reset
  // =========================================================================
  async function resetAll() {
    console.log("[Workshop] Resetting all preferences...");
    document.documentElement.removeAttribute("style");
    document.documentElement.removeAttribute("data-theme");
    document.documentElement.classList.remove("stnd-debug");
    sessionStorage.removeItem("stnd-theme");
    sessionStorage.removeItem("stnd-debug-mode");
    sessionStorage.removeItem("stnd-panel-state");
    sessionStorage.removeItem("stnd-overrides");
    sessionStorage.removeItem("stnd-sections");
    // Clear theme preferences from storage
    localStorage.removeItem("stnd-theme-global"); // theme-utils persistence
    console.log(
      "[Workshop] localStorage after clear:",
      localStorage.getItem("stnd-theme-global"),
    );
    document.cookie =
      "std_prefs=; path=/; expires=Thu, 01 Jan 1970 00:00:00 UTC;";
    document.documentElement.removeAttribute("data-color-mode");
    userScheme = "auto";
    // Reset server-side colorMode preference so page reloads don't re-apply it
    try {
      const { actions } = await import("astro:actions");
      await actions.updatePreferences({ colorMode: "auto" });
    } catch {}
    modified = new Set();
    theme = "";
    debug = false;
    syncDebugOverlays(false);
    requestAnimationFrame(() => {
      syncFromDOM();
      storeDefaults();
    });
    window.toast?.info("All tokens reset");
    console.log("[Workshop] Reset complete");
  }

  function toggleSection(key) {
    sectionsOpen = { ...sectionsOpen, [key]: !sectionsOpen[key] };
  }

  // =========================================================================
  // DERIVED
  // =========================================================================
  let modCount = $derived(modified.size);
</script>

{#if !duplicate}
<!-- ======================================================================
     TOP-RIGHT STICKY FLASK TRIGGER (Right Sidebar Minimized Mode)
     ====================================================================== -->
{#if handlerVisible && view === "dormant"}
<button
  type="button"
  class="item workshop-open-btn m-0"
  class:modified={modCount > 0}
  aria-label="Open Design Workshop"
  title="Open Design Workshop ( ] )"
  onpointerenter={hoverOpenWorkshop}
  onpointerleave={requestCloseWorkshop}
  onclick={() => {
    clearTimeout(openTimer);
    view = "open";
    pinned = true;
    try {
      sessionStorage.setItem("stnd-pinned", "true");
    } catch {}
  }}
>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="1.25em"
    height="1.25em"
    viewBox="0 0 256 256"
    fill="currentColor"
    aria-hidden="true"
  >
    <path
      d="M221.6,199.77,160,96.92V40h8a8,8,0,0,0,0-16H88a8,8,0,0,0,0,16h8V96.92L34.4,199.77A16,16,0,0,0,48.13,224H207.87a16,16,0,0,0,13.73-24.23ZM110.86,103.25A7.93,7.93,0,0,0,112,99.14V40h32V99.14a7.93,7.93,0,0,0,1.14,4.11L183.36,167c-12.19,2.31-26.07-.37-41.19-8.19-19-9.82-35.87-12.48-50.25-8.23ZM48.13,208l24.51-40.91c11.79-4.76,25.75-2.66,43.1,6.31,15.65,8.09,30.12,11.66,43.18,10.67a63.36,63.36,0,0,0,15.46-3L207.87,208Z"
    />
  </svg>
  {#if modCount > 0}
    <span class="workshop-mod-dot" title="{modCount} active override(s)"></span>
  {/if}
</button>
{/if}

<!-- ======================================================================
     RIGHT SIDEBAR PANE
     ====================================================================== -->
{#if view === "open"}
  <div
    bind:this={sidebarEl}
    transition:fly={{
      x: 340,
      duration: sidebarDuration,
      easing: customEasing,
      opacity: false,
    }}
    class="panel workshop-sidebar no-rhythm mt-0"
    data-position="right"
    data-panel
    data-pinned={pinned ? "" : undefined}
    role="dialog"
    tabindex="-1"
    aria-label="Design Workshop"
    onpointerenter={cancelCloseWorkshop}
    onpointerleave={requestCloseWorkshop}
  >
    <!-- ═══════════ HEADER ═══════════ -->
    <header class="panel-head">
      <div class="workshop-header-title">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="1.15em"
          height="1.15em"
          viewBox="0 0 256 256"
          fill="currentColor"
          class="workshop-flask-mark"
          aria-hidden="true"
        >
          <path
            d="M221.6,199.77,160,96.92V40h8a8,8,0,0,0,0-16H88a8,8,0,0,0,0,16h8V96.92L34.4,199.77A16,16,0,0,0,48.13,224H207.87a16,16,0,0,0,13.73-24.23ZM110.86,103.25A7.93,7.93,0,0,0,112,99.14V40h32V99.14a7.93,7.93,0,0,0,1.14,4.11L183.36,167c-12.19,2.31-26.07-.37-41.19-8.19-19-9.82-35.87-12.48-50.25-8.23ZM48.13,208l24.51-40.91c11.79-4.76,25.75-2.66,43.1,6.31,15.65,8.09,30.12,11.66,43.18,10.67a63.36,63.36,0,0,0,15.46-3L207.87,208Z"
          />
        </svg>
        <h2 class="panel-brand font-bold text-sm">stnd workshop</h2>
        {#if version}<span class="workshop-version">v{version}</span>{/if}
      </div>
      <div class="workshop-header-meta">
        <span class="badge ghost small text-subtle" title="Viewport Width">
          {viewportW}px
        </span>
        <span class="badge ghost small text-subtle"
          >{getBreakpoint(viewportW)}</span
        >
        <button
          class="smaller ghost"
          onclick={() => {
            const modes = ["auto", "light", "dark"];
            userScheme = modes[(modes.indexOf(userScheme) + 1) % modes.length];
          }}
          title="Toggle Theme (Auto / Light / Dark)"
        >
          {userScheme === "auto" ? "auto" : scheme}
        </button>

        <button
          class="smaller icon ghost"
          onclick={togglePinned}
          aria-label={pinned ? "Unpin Workshop (hover peek mode)" : "Pin Workshop open"}
          title={pinned ? "Pinned open — click to switch to hover peek" : "Hover peek — click to pin open"}
        >
          {pinned ? "●" : "○"}
        </button>
        <button
          class="smaller icon ghost"
          onclick={collapseWorkshop}
          aria-label="Minimize Workshop to top-right icon"
          title="Collapse Workshop ( ] )"
        >
          ✕
        </button>
      </div>
    </header>

    <!-- TAB BAR (Reveal-style segmented control) -->
    <div class="workshop-tab-bar btn-group" role="tablist" aria-label="Workshop sections">
      <button
        class="small"
        role="tab"
        aria-selected={activeTab === "colors"}
        onclick={() => setTab("colors")}
        title="Couleur & Thème"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="1.15em" height="1.15em" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M128,24a104,104,0,0,0,0,208c14.28,0,24-11.72,24-24a24.16,24.16,0,0,0-5.71-15.42,2.83,2.83,0,0,1-.53-.78c-2.48-4.22-3.76-8.52-3.76-12.8,0-13.23,10.77-24,24-24h18a48.05,48.05,0,0,0,48-48C232,58.83,185.38,24,128,24Zm0,192c-48.52,0-88-39.48-88-88s39.48-88,88-88,88,32.24,88,72a32,32,0,0,1-32,32H166c-22.06,0-40,17.94-40,40,0,7.1,2.16,14.26,6.23,20.73a8.12,8.12,0,0,1,1.77,5.27C134,213.28,131.28,216,128,216Z"/></svg>
        <span>Couleur</span>
      </button>
      <button
        class="small"
        role="tab"
        aria-selected={activeTab === "typography"}
        onclick={() => setTab("typography")}
        title="Typographie & Échelle"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="1.15em" height="1.15em" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M208,56V88a8,8,0,0,1-16,0V64H136V192h24a8,8,0,0,1,0,16H96a8,8,0,0,1,0-16h24V64H64V88a8,8,0,0,1-16,0V56a8,8,0,0,1,8-8H200A8,8,0,0,1,208,56Z"/></svg>
        <span>Typo</span>
      </button>
      <button
        class="small"
        role="tab"
        aria-selected={activeTab === "info"}
        onclick={() => setTab("info")}
        title="Info, Débogage & Liens"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="1.15em" height="1.15em" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm16-40a8,8,0,0,1-8,8,16,16,0,0,1-16-16V128a8,8,0,0,1,0-16,16,16,0,0,1,16,16v40A8,8,0,0,1,144,176ZM112,84a12,12,0,1,1,12,12A12,12,0,0,1,112,84Z"/></svg>
        <span>Info</span>
      </button>
    </div>

    <!-- ═══════════ SCROLLABLE BODY ═══════════ -->
    <div class="panel-scroll workshop-body">
      {#if activeTab === "colors"}
        <!-- ─── THEME ─── -->
      <section class="panel-group-block workshop-section">
        <button class="panel-group workshop-section-head" onclick={() => toggleSection("theme")}>
          <span class="workshop-section-arrow" class:open={sectionsOpen.theme}
            >▶</span
          >
          <span class="workshop-section-title">Theme</span>
        </button>
        {#if sectionsOpen.theme}
          <div class="workshop-section-body" transition:slide>
            <div class="workshop-field">
              <label class="workshop-field-label" for="workshop-preset">Preset</label>
              <select
                id="workshop-preset"
                class="small w-full"
                value={theme}
                onchange={onThemeChange}
              >
                {#each THEMES as t (t.value)}
                  <option value={t.value} selected={t.value === theme}
                    >{t.label}</option
                  >
                {/each}
              </select>
            </div>
          </div>
        {/if}
      </section>

      <!-- ─── COLORS ─── -->
      <section class="panel-group-block workshop-section">
        <button
          class="panel-group workshop-section-head"
          onclick={() => toggleSection("colors")}
        >
          <span class="workshop-section-arrow" class:open={sectionsOpen.colors}
            >▶</span
          >
          <span class="workshop-section-title">Colors</span>
        </button>
        {#if sectionsOpen.colors}
          <div class="workshop-section-body" transition:slide>
            <div class="workshop-field">
              <label class="workshop-field-label" for="workshop-bg-text">Background</label>
              <div class="workshop-color-row">
                <button
                  type="button"
                  class="workshop-swatch"
                  class:active={activePicker === "bg"}
                  style="background-color: {seedBgHex};"
                  title="Toggle OKLCH background picker"
                  onclick={() => toggleColorPicker("bg")}
                  aria-label="Pick background color"
                ></button>
                <input
                  id="workshop-bg-text"
                  type="text"
                  class="small w-full"
                  value={seedBg}
                  spellcheck="false"
                  placeholder="e.g. oklch(0.23 0.02 67)"
                  oninput={(e) => onColorText("bg", e)}
                />
              </div>
            </div>

            <div class="workshop-field">
              <label class="workshop-field-label" for="workshop-fg-text">Foreground</label>
              <div class="workshop-color-row">
                <button
                  type="button"
                  class="workshop-swatch"
                  class:active={activePicker === "fg"}
                  style="background-color: {seedFgHex};"
                  title="Toggle OKLCH foreground picker"
                  onclick={() => toggleColorPicker("fg")}
                  aria-label="Pick foreground color"
                ></button>
                <input
                  id="workshop-fg-text"
                  type="text"
                  class="small w-full"
                  value={seedFg}
                  spellcheck="false"
                  placeholder="e.g. #262626"
                  oninput={(e) => onColorText("fg", e)}
                />
              </div>
            </div>

            <div class="workshop-field">
              <label class="workshop-field-label" for="workshop-accent-text">Accent</label>
              <div class="workshop-color-row">
                <button
                  type="button"
                  class="workshop-swatch"
                  class:active={activePicker === "accent"}
                  style="background-color: {seedAccentHex};"
                  title="Toggle OKLCH accent picker"
                  onclick={() => toggleColorPicker("accent")}
                  aria-label="Pick accent color"
                ></button>
                <input
                  id="workshop-accent-text"
                  type="text"
                  class="small w-full"
                  value={seedAccent}
                  spellcheck="false"
                  placeholder="e.g. oklch(0.65 0.22 355)"
                  oninput={(e) => onColorText("accent", e)}
                />
              </div>
            </div>

            <!-- Custom OKLCH Color Picker Panel -->
            {#if activePicker}
              {@const curOklch = oklchOf(activePicker)}
              {@const curHex =
                activePicker === "bg"
                  ? seedBgHex
                  : activePicker === "fg"
                    ? seedFgHex
                    : seedAccentHex}
              {@const presets =
                activePicker === "bg"
                  ? BG_PRESETS
                  : activePicker === "fg"
                    ? FG_PRESETS
                    : ACCENT_PRESETS}
              <div class="workshop-picker-panel" transition:slide>
                <header>
                  <div class="workshop-picker-title">
                    <span class="workshop-picker-role"
                      >{ROLE_LABEL[activePicker]}</span
                    >
                    <span class="workshop-picker-hex">{curHex}</span>
                  </div>
                  <div class="workshop-picker-actions">
                    <button
                      type="button"
                      class="smaller ghost"
                      title="Toggle output format (OKLCH or Hex)"
                      onclick={() => {
                        pickerFormat =
                          pickerFormat === "oklch" ? "hex" : "oklch";
                        updateColorFromOklch(activePicker, curOklch);
                      }}
                    >
                      {pickerFormat.toUpperCase()}
                    </button>
                    {#if hasEyeDropper}
                      <button
                        type="button"
                        class="smaller icon ghost"
                        title="Pick color from screen"
                        onclick={() => pickWithEyeDropper(activePicker)}
                      >
                        <svg
                          width="1em"
                          height="1em"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          stroke-width="2"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                        >
                          <path
                            d="m14 7 3 3m-8.5 8.5L4 20l1.5-4.5L14 7l3 3L8.5 18.5Z"
                          ></path>
                        </svg>
                      </button>
                    {/if}
                    <button
                      type="button"
                      class="smaller icon ghost"
                      title="Close color picker"
                      onclick={() => (activePicker = null)}
                    >
                      ✕
                    </button>
                  </div>
                </header>

                <!-- 2D Lightness x Chroma Color Plane -->
                <div
                  class="workshop-plane-wrapper"
                  role="slider"
                  tabindex="0"
                  aria-label="Lightness and Chroma 2D plane"
                  aria-valuemin="0"
                  aria-valuemax="100"
                  aria-valuenow={Math.round(curOklch.L * 100)}
                  onpointerdown={onPlanePointerDown}
                  onpointermove={onPlanePointerMove}
                  onpointerup={onPlanePointerUp}
                >
                  <canvas
                    bind:this={pickerCanvasEl}
                    width="240"
                    height="110"
                    class="workshop-plane-canvas"
                  ></canvas>
                  <div
                    class="workshop-plane-thumb"
                    style="left: {(curOklch.C / MAX_CHROMA) *
                      100}%; top: {(1 - curOklch.L) *
                      100}%; background-color: {curHex};"
                  ></div>
                </div>

                <!-- Perceptual OKLCH Sliders -->
                <div class="workshop-picker-sliders">
                  <!-- Lightness Slider -->
                  <div class="workshop-picker-slider-row">
                    <span class="workshop-slider-label">L</span>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.005"
                      value={curOklch.L}
                      style="background: linear-gradient(to right, oklch(0 {curOklch.C} {curOklch.h}), oklch(0.5 {curOklch.C} {curOklch.h}), oklch(1 {curOklch.C} {curOklch.h}));"
                      oninput={(e) => onSliderInput(activePicker, "L", e)}
                    />
                    <span class="workshop-slider-val"
                      >{Math.round(curOklch.L * 100)}%</span
                    >
                  </div>

                  <!-- Chroma Slider -->
                  <div class="workshop-picker-slider-row">
                    <span class="workshop-slider-label">C</span>
                    <input
                      type="range"
                      min="0"
                      max={MAX_CHROMA}
                      step="0.002"
                      value={curOklch.C}
                      style="background: linear-gradient(to right, oklch({curOklch.L} 0 {curOklch.h}), oklch({curOklch.L} {MAX_CHROMA *
                        0.5} {curOklch.h}), oklch({curOklch.L} {MAX_CHROMA} {curOklch.h}));"
                      oninput={(e) => onSliderInput(activePicker, "C", e)}
                    />
                    <span class="workshop-slider-val">{curOklch.C.toFixed(3)}</span>
                  </div>

                  <!-- Hue Slider -->
                  <div class="workshop-picker-slider-row">
                    <span class="workshop-slider-label">H</span>
                    <input
                      type="range"
                      class="workshop-range-h"
                      min="0"
                      max="360"
                      step="1"
                      value={curOklch.h}
                      oninput={(e) => onSliderInput(activePicker, "h", e)}
                    />
                    <span class="workshop-slider-val">{Math.round(curOklch.h)}°</span>
                  </div>
                </div>

                <!-- Palette Presets -->
                <div class="workshop-picker-presets">
                  {#each presets as p}
                    <button
                      type="button"
                      class="workshop-preset-dot"
                      title={p.label}
                      style="background-color: {p.value};"
                      onclick={() => applyPreset(activePicker, p.value)}
                    ></button>
                  {/each}
                </div>
              </div>
            {/if}
          </div>
        {/if}
      </section>
      {:else if activeTab === "typography"}
      <!-- ─── TYPOGRAPHY ─── -->
      <section class="panel-group-block workshop-section">
        <button
          class="panel-group workshop-section-head"
          onclick={() => toggleSection("typography")}
        >
          <span class="workshop-section-arrow" class:open={sectionsOpen.typography}
            >▶</span
          >
          <span class="workshop-section-title">Typography</span>
        </button>
        {#if sectionsOpen.typography}
          <div class="workshop-section-body" transition:slide>
            {#snippet fontField(inputId, labelText, token, currentValue)}
              <div class="workshop-field workshop-font-field">
                <label class="workshop-field-label" for={inputId}>{labelText}</label>

                <Combobox
                  options={FONTS.map((f) => ({ label: f, value: f }))}
                  value={(currentValue || "")
                    .split(",")[0]
                    .trim()
                    .replace(/^"|"$/g, "")}
                  placeholder="Font family or Google Font"
                  searchPlaceholder="Search fonts..."
                  emptyText="No fonts found."
                  allowCustom={true}
                  preview={true}
                  previewDebounce={60}
                  loadFont={(name) => loadGoogleFont(name)}
                  class="workshop-font-combobox"
                  aria-controls={inputId}
                  onpreview={(e) =>
                    previewFont(token, e.detail?.value, currentValue)}
                  onchange={(e) => {
                    selectFont(token, e.detail?.value);
                  }}
                />
              </div>
            {/snippet}

            {@render fontField(
              "workshop-font-body",
              "Body",
              "--font-text",
              fontText,
            )}
            {@render fontField(
              "workshop-font-head",
              "Headings",
              "--font-header",
              fontHeader,
            )}
            {@render fontField(
              "workshop-font-ui",
              "Interface",
              "--font-interface",
              fontInterface,
            )}
            {@render fontField(
              "workshop-font-mono",
              "Monospace",
              "--font-monospace",
              fontMono,
            )}
            <div class="workshop-field">
              <label class="workshop-field-label" for="workshop-font-size"
                >Font Size</label
              >
              <div class="workshop-slider-wrapper">
                <input
                  id="workshop-font-size"
                  type="range"
                  value={fontSize}
                  min="0.75"
                  max="1.5"
                  step="0.05"
                  style="--slider-value: {((fontSize - 0.75) / (1.5 - 0.75)) * 100}%;"
                  oninput={onFontSizeInput}
                />
                <span class="workshop-readout">{fontSize.toFixed(2)}rem</span>
              </div>
            </div>
            <div class="workshop-field">
              <label class="workshop-field-label" for="workshop-line-height"
                >Density</label
              >
              <div class="workshop-slider-wrapper">
                <input
                  id="workshop-line-height" title="--density: sets vertical cadence and line-height (1.35 to 1.75)"
                  type="range"
                  value={lineHeight}
                  min="1.35"
                  max="1.75"
                  step="0.05"
                  style="--slider-value: {((lineHeight - 1.35) / (1.75 - 1.35)) * 100}%;"
                  oninput={onLineHeightInput}
                />
                <span class="workshop-readout">{lineHeight.toFixed(2)}</span>
              </div>
            </div>
            <div class="workshop-field">
              <label class="workshop-field-label" for="workshop-ratio"
                >Ratio</label
              >
              <div class="workshop-slider-wrapper">
                <input
                  id="workshop-ratio" title="--ratio: modular scale factor"
                  type="range"
                  value={ratio}
                  min="1"
                  max="2"
                  step="0.01"
                  style="--slider-value: {((ratio - 1) / (2 - 1)) * 100}%;"
                  oninput={onRatioInput}
                />
                <span class="workshop-readout">{ratio.toFixed(2)}</span>
              </div>
            </div>
            <div class="workshop-field">
              <label class="workshop-field-label" for="workshop-gap-body">Body Gap</label>
              <div class="workshop-slider-wrapper">
                <input
                  id="workshop-gap-body"
                  type="range"
                  value={gapBody}
                  min="0"
                  max="4"
                  step="0.25"
                  style="--slider-value: {((gapBody - 0) / (4 - 0)) * 100}%;"
                  oninput={onGapInput}
                />
                <span class="workshop-readout">{gapBody.toFixed(2)}x</span>
              </div>
            </div>
            <div class="workshop-field">
              <label class="workshop-field-label" for="workshop-rhythm-gap"
                >Block rhythm</label
              >
              <div class="workshop-slider-wrapper">
                <input
                  id="workshop-rhythm-gap" title="--rhythm-block-scale: the space around tables, cards and figures, as a multiple of the text gap"
                  type="range"
                  value={rhythmGap}
                  min="1"
                  max="4"
                  step="0.25"
                  style="--slider-value: {((rhythmGap - 1) / (4 - 1)) * 100}%;"
                  oninput={onRhythmGapInput}
                />
                <span class="workshop-readout">{rhythmGap.toFixed(2)}x</span>
              </div>
            </div>
            <div class="workshop-field">
              <label class="workshop-field-label" for="workshop-radius">Radius</label>
              <div class="workshop-slider-wrapper">
                <input
                  id="workshop-radius"
                  type="range"
                  value={radius}
                  min="0"
                  max="4"
                  step="0.25"
                  style="--slider-value: {((radius - 0) / (4 - 0)) * 100}%;"
                  oninput={onRadiusInput}
                />
                <span class="workshop-readout">{radius.toFixed(2)}x</span>
              </div>
            </div>
          </div>
        {/if}
      </section>
      {:else if activeTab === "info"}
      <!-- ─── DEBUG ─── -->
      <section class="panel-group-block workshop-section">
        <button class="panel-group workshop-section-head" onclick={() => toggleSection("debug")}>
          <span class="workshop-section-arrow" class:open={sectionsOpen.debug}
            >▶</span
          >
          <span class="workshop-section-title">Debug</span>
        </button>
        {#if sectionsOpen.debug}
          <div class="workshop-section-body" transition:slide>
            <label class="workshop-toggle" for="workshop-debug-overlays">
              <input
                id="workshop-debug-overlays"
                type="checkbox"
                checked={debug}
                onchange={onDebugToggle}
              />
              <span>Debug Overlays</span>
              <kbd>⇧⌘D</kbd>
            </label>
            <div class="workshop-field mt-half">
              <button
                class="small secondary w-full"
                onclick={() => {
                  document.cookie = "std_prefs=; Max-Age=0; path=/";
                  sessionStorage.removeItem("stnd-theme");
                  sessionStorage.removeItem("stnd-scheme");
                  sessionStorage.removeItem("stnd-overrides");
                  localStorage.removeItem("stnd-theme-global");
                  theme = "";
                  userScheme = "auto";
                  modified = new Set();
                  document.documentElement.removeAttribute("data-theme");
                  document.documentElement.removeAttribute("data-workshop-scheme");
                  document.documentElement.removeAttribute("style");
                  requestAnimationFrame(syncFromDOM);
                  window.toast?.("Preferences cleared", "info");
                }}
              >
                Clear Preferences
              </button>
            </div>
          </div>
        {/if}
      </section>

      <!-- ─── LINKS ─── -->
      <section class="panel-group-block workshop-section">
        <button class="panel-group workshop-section-head" onclick={() => toggleSection("links")}>
          <span class="workshop-section-arrow" class:open={sectionsOpen.links}
            >▶</span
          >
          <span class="workshop-section-title">Links</span>
        </button>
        {#if sectionsOpen.links}
          <div class="workshop-section-body" transition:slide>
            <ul class="list no-rhythm">
              <li>
                <a
                  href="https://stnd.build/playground"
                  target="_blank"
                  rel="noopener"
                  class="item"
                >
                  ↗ Playground
                </a>
              </li>
              <li>
                <a
                  href="https://stnd.build"
                  target="_blank"
                  rel="noopener"
                  class="item"
                >
                  ↗ Manual
                </a>
              </li>
              <li>
                <a
                  href="https://stnd.build/icons"
                  target="_blank"
                  rel="noopener"
                  class="item"
                >
                  ↗ Icons
                </a>
              </li>
            </ul>
          </div>
        {/if}
      </section>
      {/if}
    </div>

    <!-- ═══════════ FOOTER ═══════════ -->
    <footer class="panel-foot">
      <button class="small secondary" onclick={resetAll}>
        Reset{modCount > 0 ? ` (${modCount})` : ""}
      </button>
      <button class="small primary" onclick={copyCSS}>
        Copy CSS
      </button>
    </footer>
  </div>
{/if}
{/if}

<!-- ======================================================================
     STYLES — Fully scoped, isolated from design tokens
     ====================================================================== -->
<style>
  /* ═══════════ DESIGN CONSTANTS ═══════════ */
  :root {
    --workshop-font-size: 12px;
    --workshop-sidebar-w: 304px;
  }

  /* ═══════════ TOP-RIGHT STICKY FLASK TRIGGER ═══════════ */
  :global(:root[data-workshop-handler="false"]) .workshop-open-btn,
  :global(:root[data-workshop-no-handler]) .workshop-open-btn {
    display: none !important;
    pointer-events: none !important;
  }

  .workshop-open-btn {
    position: fixed;
    z-index: var(--z-header, 900);
    top: calc(var(--window-inset, 8px) + env(safe-area-inset-top, 0px));
    right: calc(var(--window-inset, 8px) + env(safe-area-inset-right, 0px));
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: calc(var(--space) + var(--space-half));
    height: calc(var(--space) + var(--space-half));
    padding: 0;
    border: none;
    border-radius: var(--radius-sm);
    background: var(--color-surface-raised);
    color: var(--color-muted);
    box-shadow: var(--shadow), var(--panel-edge);
    cursor: pointer;
    transition:
      color var(--transition-fast),
      background var(--transition-fast),
      transform var(--transition-fast),
      box-shadow var(--transition-fast);
  }
  .workshop-open-btn:hover {
    color: var(--color-foreground);
    background: var(--color-surface-overlay);
    box-shadow: var(--shadow-lg), var(--panel-edge);
  }
  .workshop-open-btn.modified {
    color: var(--color-accent);
  }
  .workshop-mod-dot {
    position: absolute;
    top: 4px;
    right: 4px;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--color-accent);
  }

  /* ═══════════ RIGHT SIDEBAR PANE (Native .panel primitive) ═══════════ */
  .workshop-sidebar {
    --panel-width: var(--workshop-sidebar-w, 304px);
    width: var(--workshop-sidebar-w, 304px);
    /* Ensure the sidebar stays fully opaque and never animates opacity */
    opacity: 1 !important;

    h2 {
      margin: 0 !important;
    }
  }

  .workshop-sidebar * {
    box-sizing: border-box;
    transition: opacity 0s !important;
  }

  /* ═══════════ HEADER ═══════════ */
  .panel-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: calc(var(--space) + var(--space-half));
    gap: var(--space-d4);
    flex-shrink: 0;
    padding-bottom: var(--space-d4);
    border-bottom: 1px solid var(--color-border);
  }
  .workshop-header-title {
    display: flex;
    align-items: center;
    gap: var(--space-d5);
    flex: 1;
    min-width: 0;
  }
  .workshop-flask-mark {
    color: var(--color-accent);
    flex-shrink: 0;
  }
  .workshop-header-title h2 {
    font-family: var(--font-interface);
    font-size: var(--scale-d2);
    font-weight: var(--font-weight-bold);
    color: var(--color-foreground);
    margin: 0;
    line-height: 1;
  }
  .workshop-version {
    font-size: var(--scale-d3);
    color: var(--color-subtle);
    font-family: var(--font-monospace);
  }
  .workshop-header-meta {
    display: flex;
    align-items: center;
    gap: var(--space-d4);
  }

  /* ═══════════ TAB BAR (Reveal-style Segmented Control) ═══════════ */
  .workshop-tab-bar {
    display: flex;
    width: 100%;
    margin-top: var(--space-d4);
    margin-bottom: var(--space-d4);
    flex-shrink: 0;
  }
  .workshop-tab-bar > button {
    flex: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-d4);
    font-size: var(--scale-d3, 11px);
    font-weight: 600;
    min-height: var(--control-h, 28px);
    padding: var(--space-d6) var(--space-d2);
  }

  /* ═══════════ SCROLLABLE BODY ═══════════ */
  .panel-scroll.workshop-body {
    flex: 1;
    overflow-y: auto;
    overflow-x: hidden;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-d4);
    padding: var(--space-d4) 0;
    -webkit-overflow-scrolling: touch;
  }
  .panel-scroll.workshop-body::-webkit-scrollbar {
    width: 4px;
  }
  .panel-scroll.workshop-body::-webkit-scrollbar-track {
    background: transparent;
  }
  .panel-scroll.workshop-body::-webkit-scrollbar-thumb {
    background: color-mix(in srgb, var(--color-foreground) 15%, transparent);
    border-radius: 2px;
  }

  /* ═══════════ SECTIONS (Reveal Collapsible Group style) ═══════════ */
  .workshop-section {
    display: flex;
    flex-direction: column;
    gap: 0;
  }
  .workshop-section-head {
    all: unset;
    display: flex;
    align-items: center;
    gap: var(--space-d3);
    width: 100%;
    padding: var(--space-d4) 0;
    box-sizing: border-box;
    cursor: pointer;
    user-select: none;
    font-family: var(--font-interface);
    font-size: var(--scale-d3);
    font-weight: var(--font-weight-bold);
    letter-spacing: var(--tracking-open);
    text-transform: uppercase;
    color: var(--color-subtle);
    background: transparent;
    transition: color var(--transition-fast);
  }
  .workshop-section-head:hover {
    color: var(--color-foreground);
  }
  .workshop-section-head::after {
    content: "";
    flex: 1;
    height: 1px;
    background: var(--color-border);
    opacity: 0.6;
    margin-left: var(--space-d2);
  }

  .workshop-section-arrow {
    font-size: var(--scale-d4);
    color: var(--color-subtle);
    transition: transform var(--transition-fast);
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .workshop-section-arrow.open {
    transform: rotate(90deg);
  }

  .workshop-section-title {
    font-size: inherit;
    font-weight: inherit;
    letter-spacing: inherit;
    text-transform: inherit;
    white-space: nowrap;
  }

  .workshop-section-body {
    padding: var(--space-d3) 0 var(--space-d2) var(--space-d2);
    display: flex;
    flex-direction: column;
    gap: var(--space-d3);
  }

  /* ═══════════ FIELDS (Reveal SliderRow style) ═══════════ */
  .workshop-field {
    display: flex;
    align-items: center;
    gap: var(--space-d3);
    min-height: 24px;
    margin-bottom: var(--space-d4);
  }
  .workshop-field:last-child {
    margin-bottom: 0;
  }

  .workshop-field-label {
    width: 5.5rem;
    flex-shrink: 0;
    font-size: var(--scale-d4);
    color: var(--color-subtle);
    text-transform: uppercase;
    letter-spacing: var(--tracking-open);
    font-weight: var(--font-weight-bold);
    line-height: 1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  /* ═══════════ COLOR ROW & SWATCH ═══════════ */
  .workshop-color-row {
    display: flex;
    align-items: center;
    gap: var(--space-d3);
    flex: 1;
    min-width: 0;
  }
  .workshop-color-row input {
    flex: 1;
    min-width: 0;
  }
  .workshop-swatch {
    all: unset;
    width: var(--space);
    height: var(--space);
    border: var(--border);
    border-radius: var(--radius);
    cursor: pointer;
    box-shadow: var(--shadow);
    flex-shrink: 0;
    box-sizing: border-box;
    transition: box-shadow var(--transition-fast), transform var(--transition-fast);
  }
  .workshop-swatch:hover {
    transform: scale(1.05);
  }
  .workshop-swatch.active {
    box-shadow: 0 0 0 2px var(--color-accent);
  }

  /* ═══════════ OKLCH COLOR PICKER ═══════════ */
  .workshop-picker-panel {
    margin-top: var(--space-d2);
    margin-bottom: var(--space-d2);
    padding: var(--space-d3);
    background: var(--color-surface-sunken);
    border: var(--border);
    border-radius: var(--radius);
    box-shadow: var(--shadow-inset);
    display: flex;
    flex-direction: column;
    gap: var(--space-d3);
  }

  .workshop-picker-panel header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-d4);
  }

  .workshop-picker-title {
    display: flex;
    align-items: baseline;
    gap: var(--space-d4);
  }

  .workshop-picker-role {
    font-size: var(--scale-d4);
    font-weight: 600;
    text-transform: uppercase;
    color: var(--color-muted);
  }

  .workshop-picker-hex {
    font-size: var(--scale-d4);
    color: var(--color-foreground);
    font-family: var(--font-monospace);
  }

  .workshop-picker-actions {
    display: flex;
    align-items: center;
    gap: var(--space-d6);
  }

  .workshop-plane-wrapper {
    position: relative;
    width: 100%;
    height: 110px;
    border-radius: var(--radius-sm);
    overflow: hidden;
    cursor: crosshair;
    user-select: none;
    touch-action: none;
    box-shadow: var(--shadow-inset);
    border: var(--border);
  }

  .workshop-plane-canvas {
    width: 100%;
    height: 100%;
    display: block;
  }

  .workshop-plane-thumb {
    position: absolute;
    width: var(--space-d2);
    height: var(--space-d2);
    border-radius: 50%;
    border: 2px solid white;
    box-shadow: 0 0 2px black;
    transform: translate(-50%, -50%);
    pointer-events: none;
  }

  .workshop-picker-sliders {
    display: flex;
    flex-direction: column;
    gap: var(--space-d4);
  }

  .workshop-picker-slider-row {
    display: grid;
    grid-template-columns: var(--space-d2) 1fr var(--space-2);
    align-items: center;
    gap: var(--space-d4);
  }

  .workshop-slider-label {
    font-size: var(--scale-d4);
    font-weight: 600;
    color: var(--color-muted);
    text-align: center;
  }

  .workshop-slider-val {
    font-size: var(--scale-d4);
    color: var(--color-foreground);
    text-align: right;
    font-family: var(--font-monospace);
  }

  .workshop-range-h {
    background: linear-gradient(
      to right,
      oklch(0.7 0.18 0),
      oklch(0.7 0.18 60),
      oklch(0.7 0.18 120),
      oklch(0.7 0.18 180),
      oklch(0.7 0.18 240),
      oklch(0.7 0.18 300),
      oklch(0.7 0.18 360)
    );
  }


  .workshop-picker-presets {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-d4);
    padding-top: var(--space-d6);
    border-top: var(--border);
  }

  .workshop-preset-dot {
    all: unset;
    width: var(--space-d2);
    height: var(--space-d2);
    border-radius: var(--radius-sm);
    border: var(--border);
    cursor: pointer;
    box-shadow: var(--shadow);
    transition: transform var(--transition-fast);
    box-sizing: border-box;
  }

  .workshop-preset-dot:hover {
    transform: scale(1.15);
  }

  /* ═══════════ SLIDERS & READOUT ═══════════ */
  .workshop-readout {
    font-family: var(--font-monospace);
    font-size: var(--scale-d3);
    color: var(--color-subtle);
    min-width: 5ch;
    text-align: right;
  }

  /* ═══════════ FONT DROPDOWN ═══════════ */
  .workshop-font-field {
    position: relative;
  }

  .workshop-slider-wrapper {
    display: flex;
    align-items: center;
    gap: var(--space-d3);
    flex: 1;
    min-width: 0;
  }
  .workshop-slider-wrapper input[type="range"] {
    flex: 1;
    min-width: 0;
  }

  /* ═══════════ FOOTER ═══════════ */
  .panel-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-half);
    padding-top: var(--space-d4);
    border-top: var(--border);
    flex-shrink: 0;
  }
  .panel-foot button {
    flex: 1;
  }

  /* ═══════════ RESPONSIVE ═══════════ */
  @media (max-width: 480px) {
    .workshop-sidebar {
      top: 0;
      right: 0;
      width: 100vw;
      height: 100dvh;
      border-radius: 0;
    }
  }
  @media print {
    .workshop-open-btn,
    .workshop-sidebar {
      display: none !important;
    }
  }

  /* ═══════════ GLOBAL SCHEME OVERRIDES ═══════════ */
  :global(:root[data-workshop-scheme="dark"]) {
    color-scheme: dark;
  }
  :global(:root[data-workshop-scheme="light"]) {
    color-scheme: light;
  }
  /* Combobox styles tuned for the Workshop panel — make the combobox visually match workshop inputs */
  :global(.workshop-font-combobox .std-combobox-trigger) {
    width: 100%;
    padding: calc(var(--space-d3) - 2px) var(--space-d4);
    font-size: var(--scale-d4);
    line-height: 1;
    background: transparent;
    border: var(--border);
    border-radius: var(--radius);
    color: var(--color-foreground);
    box-shadow: var(--shadow);
    text-align: left;
    display: inline-flex;
    align-items: center;
    justify-content: space-between;
  }

  :global(.workshop-font-combobox .std-combobox-trigger .truncate) {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  :global(.workshop-font-combobox .std-combobox-popover) {
    left: 0;
    right: 0;
    min-width: 100%;
    max-width: none;
    margin-top: var(--space-d2);
    border: var(--border);
    border-radius: var(--radius);
    box-shadow: var(--shadow-xl), var(--shadow-ring);
    background: var(--color-surface, var(--color-background));
    z-index: 120;
  }

  /* Make the search input inside the popover feel compact like workshop inputs */
  :global(.workshop-font-combobox .std-combobox-header) {
    padding: 0 var(--space-d4) var(--space-d3);
    margin-bottom: var(--space-d2);
  }
  :global(.workshop-font-combobox .std-combobox-header input) {
    font-size: var(--scale-d2);
    padding: var(--space-half) 0;
    width: 100%;
    background: transparent;
    border: none;
    outline: none;
  }

  /* Ensure options are comfortably spaced in the Workshop */
  :global(.workshop-font-combobox .std-combobox-listbox .std-menu-item) {
    padding: var(--space-d2) var(--space-d4);
    font-size: var(--scale-d2);
  }

  /* Preserve the rest of the stylesheet closing tag */
</style>
