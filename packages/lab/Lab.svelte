<script>
  /**
   * @stnd/lab — The Design Lab
   *
   * Svelte 5 island that replaces the vanilla StandardLab.
   * Provides a floating badge + quick design panel for live-editing
   * the seed-first color system, typography, and scale tokens.
   *
   * Integration: <Lab client:load /> inside a transition:persist zone.
   * Keyboard: ⇧⌘S toggle · ⇧⌘D debug · Esc close
   */
  import { onMount } from "svelte";

  // =========================================================================
  // THEMES
  // =========================================================================
  const THEMES = [
    { value: "", label: "None" },
    { value: "default", label: "Default" },
    { value: "system", label: "System" },
    { value: "claude", label: "Claude" },
    { value: "paper", label: "Paper" },
    { value: "swiss", label: "Swiss" },
    { value: "forest", label: "Forest" },
    { value: "book", label: "Book" },
    { value: "kernel", label: "Kernel" },
    { value: "frank", label: "Frank" },
    { value: "clean", label: "Clean" },
    { value: "blueprint", label: "Blueprint" },
    { value: "newspaper", label: "Newspaper" },
    { value: "venetian", label: "Venetian" },
    { value: "baroque", label: "Baroque" },
    { value: "botanist", label: "Botanist" },
    { value: "chalky", label: "Chalky" },
    { value: "occult", label: "Occult" },
    { value: "eink", label: "E-Ink" },
    { value: "gallery", label: "Gallery" },
    { value: "editorial", label: "Editorial" },
    { value: "academic", label: "Academic" },
    { value: "humanist", label: "Humanist" },
    { value: "international", label: "International" },
    { value: "technical", label: "Technical" },
  ];

  // =========================================================================
  // STATE
  // =========================================================================
  let view = $state("dormant"); // dormant | quick
  let pos = $state({ bottom: 16, right: 16 });
  let modified = $state(new Set());
  let version = $state("");
  let viewportW = $state(0);

  // Color scheme detection
  let scheme = $state(
    typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light",
  );
  let bgToken = $derived(
    scheme === "dark" ? "--color-dark-background" : "--color-light-background",
  );
  let fgToken = $derived(
    scheme === "dark" ? "--color-dark-foreground" : "--color-light-foreground",
  );

  // Quick panel seeds (scheme-aware)
  let seedBg = $state("");
  let seedFg = $state("");
  let seedBgHex = $state("#ffffff");
  let seedFgHex = $state("#262626");
  let fontText = $state("");
  let fontHeader = $state("");
  let fontInterface = $state("");
  let fontMono = $state("");
  let fontSize = $state(1);
  let lineHeight = $state(1.414);
  let rhythmGap = $state(1);
  let ratio = $state(1.414);
  let gapBody = $state(1);
  let debug = $state(false);
  let theme = $state("");

  // Drag state
  let dragging = false;
  let dragOrigin = { x: 0, y: 0, bottom: 0, right: 0 };

  // Google Fonts tracking
  const fontsLoaded = new Set();

  // Stored defaults for reset
  let defaults = {};

  // =========================================================================
  // HELPERS
  // =========================================================================

  /** Read a CSS custom property, resolving one level of var() */
  function readVar(token) {
    const raw = getComputedStyle(document.documentElement)
      .getPropertyValue(token)
      .trim();
    if (!raw) return "";
    const m = raw.match(/^var\(--([\w-]+)\)$/);
    return m
      ? getComputedStyle(document.documentElement)
          .getPropertyValue(`--${m[1]}`)
          .trim()
      : raw;
  }

  /** Write an inline override and mark as modified */
  function writeVar(token, value) {
    document.documentElement.style.setProperty(token, value);
    modified = new Set([...modified, token]);
  }

  /** Convert any CSS color to #hex for <input type="color"> */
  function toHex(css) {
    if (!css) return "#000000";
    if (/^#[0-9a-f]{6}$/i.test(css.trim())) return css.trim();
    if (css.trim().toLowerCase() === "white") return "#ffffff";
    if (css.trim().toLowerCase() === "black") return "#000000";

    // Use a temp element to resolve any CSS color format
    try {
      const el = document.createElement("div");
      el.style.color = css;
      document.body.appendChild(el);
      const resolved = getComputedStyle(el).color;
      el.remove();
      const m = resolved.match(/(\d+)/g);
      if (m && m.length >= 3) {
        return (
          "#" +
          m
            .slice(0, 3)
            .map((n) => parseInt(n).toString(16).padStart(2, "0"))
            .join("")
        );
      }
    } catch {
      /* noop */
    }
    return "#000000";
  }

  /** Sync all state from computed styles (after theme change or mount) */
  function syncFromDOM() {
    // Detect current scheme
    scheme = window.matchMedia?.("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";

    // Read the active scheme's seeds
    seedBg = readVar(bgToken);
    seedFg = readVar(fgToken);
    seedBgHex = toHex(seedBg);
    seedFgHex = toHex(seedFg);
    fontText = readVar("--font-text");
    fontHeader = readVar("--font-header");
    fontInterface = readVar("--font-interface");
    fontMono = readVar("--font-monospace");
    fontSize = parseFloat(readVar("--font-size")) || 1;
    lineHeight = parseFloat(readVar("--line-height")) || 1.414;
    ratio = parseFloat(readVar("--optical-ratio")) || 1.414;

    const rawGap = readVar("--gap-body");
    gapBody = parseFloat(rawGap) || 1;

    const rawRhythm = readVar("--rhythm-gap");
    rhythmGap = parseFloat(rawRhythm) || 1;

    debug = document.documentElement.classList.contains("stnd-debug");
    theme = document.documentElement.getAttribute("data-theme") || "";
    viewportW = window.innerWidth;
  }

  /** Store current computed values as defaults for reset */
  function storeDefaults() {
    const tokens = [
      "--color-light-background",
      "--color-light-foreground",
      "--color-dark-background",
      "--color-dark-foreground",
      "--font-text",
      "--font-header",
      "--font-interface",
      "--font-monospace",
      "--font-size",
      "--line-height",
      "--optical-ratio",
      "--gap-body",
      "--rhythm-gap",
    ];
    for (const t of tokens) {
      defaults[t] = readVar(t);
    }
  }

  /** Load a Google Font by name */
  function loadGoogleFont(name) {
    const clean = name.split(",")[0].trim().replace(/['"]/g, "");
    const system = [
      "system-ui",
      "sans-serif",
      "serif",
      "monospace",
      "cursive",
      "-apple-system",
      "BlinkMacSystemFont",
    ];
    if (system.includes(clean) || fontsLoaded.has(clean) || !clean) return;

    const encoded = clean.replace(/ /g, "+");
    if (!document.querySelector(`link[href*="${encoded}"]`)) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = `https://fonts.googleapis.com/css2?family=${encoded}:wght@300;400;500;600;700;900&display=swap`;
      document.head.appendChild(link);
      fontsLoaded.add(clean);
    }
  }

  /** Copy current seed values as CSS */
  function copyCSS() {
    const tokens = [
      "--color-light-background",
      "--color-light-foreground",
      "--color-dark-background",
      "--color-dark-foreground",
      "--font-text",
      "--font-header",
      "--font-interface",
      "--font-monospace",
      "--font-size",
      "--line-height",
      "--optical-ratio",
      "--gap-body",
      "--rhythm-gap",
    ];
    const css = `:root {\n${tokens.map((t) => `  ${t}: ${readVar(t)};`).join("\n")}\n}`;
    navigator.clipboard.writeText(css).then(
      () => window.toast?.success("CSS copied!"),
      () => window.toast?.error("Copy failed"),
    );
  }

  /** Inject / remove debug overlays in .prose containers */
  function syncDebugOverlays(enabled) {
    if (enabled) {
      document.querySelectorAll(".prose").forEach((prose) => {
        if (prose.querySelector(".grid-debug-overlay")) return;
        const overlay = document.createElement("div");
        overlay.className = "grid-debug-overlay";
        overlay.setAttribute("aria-hidden", "true");
        for (let i = 0; i < 7; i++)
          overlay.appendChild(document.createElement("span"));
        prose.insertBefore(overlay, prose.firstChild);
      });
    } else {
      document
        .querySelectorAll(".grid-debug-overlay")
        .forEach((el) => el.remove());
    }
  }

  // =========================================================================
  // LIFECYCLE
  // =========================================================================
  onMount(() => {
    version = document.documentElement.dataset.standardVersion || "";
    viewportW = window.innerWidth;

    // Listen for system color scheme changes
    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    const onSchemeChange = (e) => {
      scheme = e.matches ? "dark" : "light";
      requestAnimationFrame(syncFromDOM);
    };
    mql.addEventListener("change", onSchemeChange);

    // Restore session state
    const savedTheme = sessionStorage.getItem("stnd-theme");
    if (savedTheme)
      document.documentElement.setAttribute("data-theme", savedTheme);

    const savedDebug = sessionStorage.getItem("stnd-debug-mode");
    if (savedDebug === "true")
      document.documentElement.classList.add("stnd-debug");

    try {
      const savedPos = localStorage.getItem("standard-lab-position");
      if (savedPos) pos = JSON.parse(savedPos);
    } catch {
      /* ignore */
    }

    const savedPanel = sessionStorage.getItem("stnd-panel-state");
    if (savedPanel === "quick") view = "quick";

    // Read current values from cascade
    syncFromDOM();
    storeDefaults();

    // Sync debug overlays
    if (document.documentElement.classList.contains("stnd-debug")) {
      syncDebugOverlays(true);
    }

    // Global API for dev toolbar compatibility
    window.StandardLab = {
      get state() {
        return view;
      },
      openQuick() {
        view = "quick";
      },
      close() {
        view = "dormant";
      },
      refresh: syncFromDOM,
    };

    // Keyboard shortcuts
    function onKey(e) {
      const mod = navigator.platform.includes("Mac") ? e.metaKey : e.ctrlKey;

      if (e.shiftKey && mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        view = view === "dormant" ? "quick" : "dormant";
      }
      if (e.shiftKey && mod && e.key.toLowerCase() === "d") {
        e.preventDefault();
        debug = !debug;
        document.documentElement.classList.toggle("stnd-debug", debug);
        sessionStorage.setItem("stnd-debug-mode", String(debug));
        syncDebugOverlays(debug);
        window.toast?.info(`Debug ${debug ? "on" : "off"}`);
      }
      if (e.key === "Escape" && view !== "dormant") {
        view = "dormant";
      }
    }

    function onResize() {
      viewportW = window.innerWidth;
    }

    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);

    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
      mql.removeEventListener("change", onSchemeChange);
      delete window.StandardLab;
    };
  });

  // =========================================================================
  // EFFECTS
  // =========================================================================

  // Persist panel state + dispatch event for dev toolbar
  $effect(() => {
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

  // Persist badge position
  $effect(() => {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem("standard-lab-position", JSON.stringify(pos));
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
      "--font-text",
      "--font-header",
      "--font-interface",
      "--font-monospace",
      "--font-size",
      "--line-height",
      "--optical-ratio",
      "--gap-body",
      "--rhythm-gap",
    ];
    for (const tok of tokensToClear) {
      document.documentElement.style.removeProperty(tok);
    }
    modified = new Set();

    if (t) {
      document.documentElement.setAttribute("data-theme", t);
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
    sessionStorage.setItem("stnd-theme", t);

    // Blueprint theme auto-enables debug overlays
    if (t === "blueprint") {
      syncDebugOverlays(true);
    } else if (!debug) {
      syncDebugOverlays(false);
    }

    // Re-read all values after cascade settles
    requestAnimationFrame(() => {
      syncFromDOM();
      storeDefaults();
    });
    window.toast?.info(`Theme: ${t || "None"}`);
  }

  // =========================================================================
  // HANDLERS — Seed Colors
  // =========================================================================
  function onColorSwatch(role, e) {
    const hex = e.target.value;
    const token = role === "bg" ? bgToken : fgToken;
    if (role === "bg") {
      seedBg = hex;
      seedBgHex = hex;
    } else {
      seedFg = hex;
      seedFgHex = hex;
    }
    writeVar(token, hex);
  }

  function onColorText(role, e) {
    const val = e.target.value;
    const token = role === "bg" ? bgToken : fgToken;
    if (role === "bg") {
      seedBg = val;
      seedBgHex = toHex(val);
    } else {
      seedFg = val;
      seedFgHex = toHex(val);
    }
    writeVar(token, val);
  }

  // =========================================================================
  // HANDLERS — Fonts
  // =========================================================================
  function onFontInput(token, e) {
    const val = e.target.value;
    if (token === "--font-text") fontText = val;
    else if (token === "--font-header") fontHeader = val;
    else if (token === "--font-interface") fontInterface = val;
    else if (token === "--font-monospace") fontMono = val;
    writeVar(token, val);
    loadGoogleFont(val);
  }

  // =========================================================================
  // HANDLERS — Sliders
  // =========================================================================
  function onFontSizeInput(e) {
    fontSize = parseFloat(e.target.value);
    writeVar("--font-size", `${fontSize}rem`);
  }

  function onLineHeightInput(e) {
    lineHeight = parseFloat(e.target.value);
    writeVar("--line-height", String(lineHeight));
  }

  function onRatioInput(e) {
    ratio = parseFloat(e.target.value);
    writeVar("--optical-ratio", String(ratio));
  }

  function onGapInput(e) {
    gapBody = parseFloat(e.target.value);
    writeVar("--gap-body", `${gapBody}rem`);
  }

  function onRhythmGapInput(e) {
    rhythmGap = parseFloat(e.target.value);
    writeVar("--rhythm-gap", `${rhythmGap}rem`);
  }

  // =========================================================================
  // HANDLERS — Debug
  // =========================================================================
  function onDebugToggle(e) {
    debug = e.target.checked;
    document.documentElement.classList.toggle("stnd-debug", debug);
    sessionStorage.setItem("stnd-debug-mode", String(debug));
    syncDebugOverlays(debug);
    window.toast?.info(`Debug ${debug ? "on" : "off"}`);
  }

  // =========================================================================
  // HANDLERS — Reset
  // =========================================================================
  function resetAll() {
    document.documentElement.removeAttribute("style");
    modified = new Set();
    requestAnimationFrame(() => {
      syncFromDOM();
      storeDefaults();
    });
    window.toast?.info("All tokens reset");
  }

  // =========================================================================
  // HANDLERS — Badge Drag
  // =========================================================================
  function onBadgeDown(e) {
    dragging = true;
    const rect = e.currentTarget.getBoundingClientRect();
    dragOrigin = {
      x: e.clientX,
      y: e.clientY,
      bottom: window.innerHeight - rect.bottom,
      right: window.innerWidth - rect.right,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onBadgeMove(e) {
    if (!dragging) return;
    pos = {
      right: Math.max(0, dragOrigin.right + (dragOrigin.x - e.clientX)),
      bottom: Math.max(0, dragOrigin.bottom - (e.clientY - dragOrigin.y)),
    };
  }

  function onBadgeUp(e) {
    if (!dragging) return;
    dragging = false;
    // If barely moved, treat as click
    const dx = Math.abs(e.clientX - dragOrigin.x);
    const dy = Math.abs(e.clientY - dragOrigin.y);
    if (dx < 4 && dy < 4) {
      view = view === "dormant" ? "quick" : "dormant";
    }
  }

  // =========================================================================
  // DERIVED
  // =========================================================================
  let modCount = $derived(modified.size);
</script>

<!-- ======================================================================
     BADGE
     ====================================================================== -->
<button
  class="lab-badge"
  style:bottom="{pos.bottom}px"
  style:right="{pos.right}px"
  title="Standard Lab (⇧⌘S)"
  aria-label="Toggle Standard Lab"
  onpointerdown={onBadgeDown}
  onpointermove={onBadgeMove}
  onpointerup={onBadgeUp}
>
  {#if modCount > 0}
    <span class="lab-badge-count">{modCount}</span>
  {/if}
</button>

<!-- ======================================================================
     QUICK PANEL
     ====================================================================== -->
{#if view === "quick"}
  <div
    class="lab-panel"
    style:bottom="calc({pos.bottom}px + 2.5rem)"
    style:right="{pos.right}px"
  >
    <!-- Header -->
    <header class="lab-header">
      <div class="lab-header-left">
        <h2>Lab</h2>
        <span class="lab-dim">{version ? `v${version}` : ""}</span>
        <span class="lab-dim">{viewportW}px</span>
      </div>
      <button
        class="lab-icon-btn"
        onclick={() => (view = "dormant")}
        title="Close (Esc)"
        aria-label="Close panel"
      >
        ×
      </button>
    </header>

    <!-- Theme -->
    <section class="lab-section">
      <label class="lab-label">Theme</label>
      <select class="lab-select" value={theme} onchange={onThemeChange}>
        {#each THEMES as t (t.value)}
          <option value={t.value} selected={t.value === theme}>{t.label}</option
          >
        {/each}
      </select>
    </section>

    <!-- Colors -->
    <section class="lab-section">
      <label class="lab-label"
        >Colors <span class="lab-scheme-badge">{scheme}</span></label
      >
      <div class="lab-seed-row">
        <input
          type="color"
          class="lab-swatch"
          value={seedBgHex}
          title="{scheme} background seed"
          oninput={(e) => onColorSwatch("bg", e)}
        />
        <input
          type="text"
          class="lab-input"
          value={seedBg}
          spellcheck="false"
          placeholder="background"
          oninput={(e) => onColorText("bg", e)}
        />
        <span class="lab-tag">bg</span>
      </div>
      <div class="lab-seed-row">
        <input
          type="color"
          class="lab-swatch"
          value={seedFgHex}
          title="{scheme} foreground seed"
          oninput={(e) => onColorSwatch("fg", e)}
        />
        <input
          type="text"
          class="lab-input"
          value={seedFg}
          spellcheck="false"
          placeholder="foreground"
          oninput={(e) => onColorText("fg", e)}
        />
        <span class="lab-tag">fg</span>
      </div>
    </section>

    <!-- Typography -->
    <section class="lab-section">
      <label class="lab-label">Typography</label>
      <div class="lab-font-row">
        <span class="lab-tag wide">Body</span>
        <input
          type="text"
          class="lab-input"
          value={fontText}
          spellcheck="false"
          placeholder="Font family"
          oninput={(e) => onFontInput("--font-text", e)}
        />
      </div>
      <div class="lab-font-row">
        <span class="lab-tag wide">Head</span>
        <input
          type="text"
          class="lab-input"
          value={fontHeader}
          spellcheck="false"
          placeholder="Font family"
          oninput={(e) => onFontInput("--font-header", e)}
        />
      </div>
      <div class="lab-font-row">
        <span class="lab-tag wide">UI</span>
        <input
          type="text"
          class="lab-input"
          value={fontInterface}
          spellcheck="false"
          placeholder="Interface font"
          oninput={(e) => onFontInput("--font-interface", e)}
        />
      </div>
      <div class="lab-font-row">
        <span class="lab-tag wide">Mono</span>
        <input
          type="text"
          class="lab-input"
          value={fontMono}
          spellcheck="false"
          placeholder="Monospace font"
          oninput={(e) => onFontInput("--font-monospace", e)}
        />
      </div>
    </section>

    <!-- Scale -->
    <section class="lab-section">
      <label class="lab-label">Scale</label>
      <div class="lab-slider-row">
        <span class="lab-tag wide">Size</span>
        <input
          type="range"
          class="lab-range"
          value={fontSize}
          min="0.75"
          max="1.5"
          step="0.05"
          oninput={onFontSizeInput}
        />
        <span class="lab-readout">{fontSize.toFixed(2)}rem</span>
      </div>
      <div class="lab-slider-row">
        <span class="lab-tag wide">Lead</span>
        <input
          type="range"
          class="lab-range"
          value={lineHeight}
          min="1"
          max="2"
          step="0.05"
          oninput={onLineHeightInput}
        />
        <span class="lab-readout">{lineHeight.toFixed(2)}</span>
      </div>
      <div class="lab-slider-row">
        <span class="lab-tag wide">Ratio</span>
        <input
          type="range"
          class="lab-range"
          value={ratio}
          min="1"
          max="2"
          step="0.01"
          oninput={onRatioInput}
        />
        <span class="lab-readout">{ratio.toFixed(2)}</span>
      </div>
      <div class="lab-slider-row">
        <span class="lab-tag wide">Gap</span>
        <input
          type="range"
          class="lab-range"
          value={gapBody}
          min="0"
          max="4"
          step="0.25"
          oninput={onGapInput}
        />
        <span class="lab-readout">{gapBody}rem</span>
      </div>
      <div class="lab-slider-row">
        <span class="lab-tag wide">Rhythm</span>
        <input
          type="range"
          class="lab-range"
          value={rhythmGap}
          min="0"
          max="4"
          step="0.25"
          oninput={onRhythmGapInput}
        />
        <span class="lab-readout">{rhythmGap.toFixed(2)}rem</span>
      </div>
    </section>

    <!-- Debug -->
    <section class="lab-section">
      <label class="lab-toggle">
        <input type="checkbox" checked={debug} onchange={onDebugToggle} />
        <span>Debug Mode</span>
        <kbd>⇧⌘D</kbd>
      </label>
    </section>

    <!-- Actions -->
    <footer class="lab-actions">
      {#if modCount > 0}
        <button class="lab-btn secondary" onclick={resetAll}>
          Reset ({modCount})
        </button>
      {/if}
      <button class="lab-btn primary" onclick={copyCSS}>Copy CSS</button>
    </footer>
  </div>
{/if}

<!-- ======================================================================
     STYLES — Scoped, isolated from design tokens
     ====================================================================== -->
<style>
  /* === DESIGN CONSTANTS (not design tokens — isolated from the page) === */
  :root {
    --lab-bg: color-mix(
      in srgb,
      var(--color-dark-background, #1a1a1a) 92%,
      var(--color-dark-foreground, #ddd)
    );
    --lab-text: color-mix(
      in srgb,
      var(--color-dark-foreground, #ddd) 90%,
      var(--color-dark-background, #1a1a1a)
    );
    --lab-dim: color-mix(in srgb, var(--lab-text) 50%, transparent);
    --lab-accent: var(--color-accent, #6a9fca);
    --lab-border: 1px solid color-mix(in srgb, var(--lab-text) 12%, transparent);
    --lab-radius: 6px;
    --lab-font:
      ui-monospace, "SF Mono", "Cascadia Code", "Fira Code", monospace;
    --lab-font-size: 12px;
  }

  /* === BADGE === */
  .lab-badge {
    all: unset;
    position: fixed;
    z-index: 9990;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: var(--color-surface, rgba(0, 0, 0, 0.03));
    border: var(--lab-border);
    box-shadow: var(--shadow, 0 1px 3px rgba(0, 0, 0, 0.12));
    backdrop-filter: blur(8px);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    touch-action: none;
    transition:
      transform 0.15s ease,
      box-shadow 0.15s ease;
  }
  .lab-badge:hover {
    transform: scale(1.1);
    box-shadow: var(--shadow-lg, 0 4px 12px rgba(0, 0, 0, 0.15));
  }
  .lab-badge:active {
    transform: scale(0.95);
  }
  .lab-badge-count {
    position: absolute;
    top: -5px;
    right: -5px;
    min-width: 16px;
    height: 16px;
    border-radius: 8px;
    background: var(--lab-accent);
    color: var(--lab-bg);
    font: 600 10px/16px var(--lab-font);
    text-align: center;
    padding: 0 4px;
    border: var(--lab-border);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
    pointer-events: none;
  }

  /* === PANEL === */
  .lab-panel {
    position: fixed;
    z-index: 9991;
    width: 300px;
    max-height: 80vh;
    overflow-y: auto;
    background: var(--lab-bg);
    color: var(--lab-text);
    font: var(--lab-font-size) / 1.5 var(--lab-font);
    border: var(--lab-border);
    border-radius: var(--lab-radius);
    box-shadow:
      0 8px 30px rgba(0, 0, 0, 0.35),
      0 2px 8px rgba(0, 0, 0, 0.2);
    backdrop-filter: blur(12px);
    display: flex;
    flex-direction: column;
    animation: lab-slide-in 0.2s ease-out;
  }
  @keyframes lab-slide-in {
    from {
      opacity: 0;
      transform: translateY(8px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  /* Reset all children to Lab's own font */
  .lab-panel * {
    font-family: var(--lab-font) !important;
    font-size: inherit;
    line-height: 1.5;
    margin: 0;
    box-sizing: border-box;
  }

  /* === HEADER === */
  .lab-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 6px 8px;
    border-bottom: var(--lab-border);
  }
  .lab-header-left {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .lab-header h2 {
    font-size: 13px;
    font-weight: 700;
    letter-spacing: -0.02em;
  }
  .lab-dim {
    font-size: 11px;
    color: var(--lab-dim);
  }

  /* === ICON BUTTON === */
  .lab-icon-btn {
    all: unset;
    width: 22px;
    height: 22px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 18px;
    line-height: 1;
    border-radius: 4px;
    cursor: pointer;
    color: var(--lab-dim);
    transition:
      background 0.15s,
      color 0.15s;
  }
  .lab-icon-btn:hover {
    background: color-mix(in srgb, var(--lab-text) 10%, transparent);
    color: var(--lab-text);
  }

  /* === SECTION === */
  .lab-section {
    padding: 6px 8px;
    border-bottom: var(--lab-border);
  }
  .lab-section:last-of-type {
    border-bottom: none;
  }
  .lab-label {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 10px !important;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--lab-dim);
    padding: 0 8px;
    margin-bottom: 4px;
  }
  .lab-scheme-badge {
    font-size: 9px !important;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    padding: 1px 5px;
    border-radius: 3px;
    background: color-mix(in srgb, var(--lab-accent) 20%, transparent);
    color: var(--lab-accent);
  }

  /* === SEED ROW (color picker + text input) === */
  .lab-seed-row {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 4px;
  }
  .lab-seed-row:last-child {
    margin-bottom: 0;
  }

  /* === COLOR SWATCH === */
  .lab-swatch {
    width: 26px;
    height: 26px;
    border: var(--lab-border);
    border-radius: 4px;
    cursor: pointer;
    padding: 2px;
    background: color-mix(in srgb, var(--lab-text) 5%, transparent);
    flex-shrink: 0;
  }
  .lab-swatch::-webkit-color-swatch-wrapper {
    padding: 0;
  }
  .lab-swatch::-webkit-color-swatch {
    border: none;
    border-radius: 2px;
  }

  /* === TEXT INPUT === */
  .lab-input {
    flex: 1;
    min-width: 0;
    padding: 2px 4px;
    background: transparent;
    border: 1px solid transparent;
    border-radius: 4px;
    color: var(--lab-text);
    transition: border-color 0.15s;
  }
  .lab-input:focus {
    outline: none;
    background: color-mix(in srgb, var(--lab-text) 5%, transparent);
    border-color: var(--lab-accent);
  }

  /* === TAGS === */
  .lab-tag {
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--lab-dim);
    flex-shrink: 0;
    width: 18px;
    text-align: right;
  }
  .lab-tag.wide {
    width: 32px;
    text-align: left;
  }

  /* === FONT ROW === */
  .lab-font-row {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 4px;
  }
  .lab-font-row:last-child {
    margin-bottom: 0;
  }

  /* === SLIDER ROW === */
  .lab-slider-row {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 4px;
  }
  .lab-slider-row:last-child {
    margin-bottom: 0;
  }

  .lab-range {
    flex: 1;
    height: 4px;
    -webkit-appearance: none;
    appearance: none;
    background: color-mix(in srgb, var(--lab-text) 12%, transparent);
    border-radius: 2px;
    outline: none;
    cursor: pointer;
  }
  .lab-range::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 14px;
    height: 14px;
    background: var(--lab-accent);
    border-radius: 50%;
    cursor: grab;
    transition: transform 0.1s;
  }
  .lab-range::-webkit-slider-thumb:active {
    cursor: grabbing;
    transform: scale(1.25);
  }
  .lab-range::-moz-range-thumb {
    width: 14px;
    height: 14px;
    background: var(--lab-accent);
    border-radius: 50%;
    border: none;
    cursor: grab;
  }

  .lab-readout {
    font-size: 11px;
    color: var(--lab-dim);
    flex-shrink: 0;
    width: 44px;
    text-align: right;
  }

  /* === SELECT === */
  .lab-select {
    width: 100%;
    padding: 4px;
    background: var(--lab-bg);
    border: var(--lab-border);
    border-radius: 4px;
    color: var(--lab-text);
    cursor: pointer;
    font-size: 12px;
  }

  /* === TOGGLE === */
  .lab-toggle {
    display: flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    user-select: none;
  }
  .lab-toggle input[type="checkbox"] {
    width: 14px;
    height: 14px;
    cursor: pointer;
    margin: 0;
    accent-color: var(--lab-accent);
  }
  .lab-toggle span {
    flex: 1;
    font-size: 12px;
  }
  .lab-toggle kbd {
    font-size: 10px;
    color: var(--lab-dim);
    padding: 1px 5px;
    background: color-mix(in srgb, var(--lab-text) 8%, transparent);
    border-radius: 4px;
  }

  /* === ACTIONS === */
  .lab-actions {
    padding: 6px 8px;
    border-top: var(--lab-border);
    display: flex;
    gap: 6px;
  }

  .lab-btn {
    all: unset;
    flex: 1;
    text-align: center;
    padding: 5px 8px;
    border-radius: 4px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    transition:
      opacity 0.15s,
      background 0.15s;
  }
  .lab-btn:hover {
    opacity: 0.85;
  }
  .lab-btn:active {
    opacity: 0.7;
  }
  .lab-btn.primary {
    background: var(--lab-accent);
    color: var(--lab-bg);
  }
  .lab-btn.secondary {
    background: color-mix(in srgb, var(--lab-text) 10%, transparent);
    color: var(--lab-text);
  }

  /* === RESPONSIVE === */
  @media (max-width: 768px) {
    .lab-panel {
      width: calc(100vw - 32px);
      max-width: 340px;
    }
  }
  @media print {
    .lab-badge,
    .lab-panel {
      display: none !important;
    }
  }

  /* === SCROLLBAR === */
  .lab-panel::-webkit-scrollbar {
    width: 4px;
  }
  .lab-panel::-webkit-scrollbar-track {
    background: transparent;
  }
  .lab-panel::-webkit-scrollbar-thumb {
    background: color-mix(in srgb, var(--lab-text) 20%, transparent);
    border-radius: 2px;
  }
</style>
