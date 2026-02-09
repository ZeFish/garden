<script>
  /**
   * @stnd/launcher - The Universal Command Palette UI
   *
   * Integrated with the Standard Garden OS aesthetic.
   */
  import Icon from "@stnd/compo/ui/Icon.svelte";
  import {
    registry,
    palette,
    search,
    computeMatches,
    execute as engineExecute,
    launcherToggle,
    launcherView,
    launcherClose,
    initLauncher,
    setSize,
    activeView,
    windowSize,
  } from "./launcher";

  import { onMount, tick } from "svelte";
  import { blurFade, scaleBlurFade } from "./transitions.js";
  import Log from "@stnd/log";

  const log = Log({ scope: "Launcher" });

  // --- PROPS ---
  let {
    uiLang = "en",
    userStore = null,
    searchNotes = null,
    // Optional default component if none are provided by plugins
    WelcomeView = null,
    // Load specific commands/views only (string or array). If empty, loads all.
    load = null,
  } = $props();

  // --- STATE (Synced with Engine) ---
  let pState = $state({ open: false, view: "search", query: "", props: {} });
  let registryState = $state({ commands: [], views: {} });
  let searchResults = $state([]);
  let isSearching = $state(false);
  let activeIndex = $state(0);
  let inputEl = $state();
  let debounceTimer;
  let currentUser = $state(null);
  let dynamicSize = $state(null);
  // Remote state sync
  let coreActiveView = $state(null);
  let coreWindowSize = $state({ width: "standard", height: "standard" });

  // Safe subscription to userStore prop
  $effect(() => {
    if (userStore && typeof userStore.subscribe === "function") {
      const unsub = userStore.subscribe((u) => (currentUser = u));
      return unsub;
    } else {
      currentUser = null;
    }
  });

  // --- SYNC WITH ENGINE ---
  onMount(() => {
    // 1. Initialize engine with app-specific logic
    initLauncher({
      userStore,
      searchNotes,
      filter: resolveFilter(load),
    });

    // 2. Subscribe to palette state (open, view, query)
    const unsubPalette = palette.subscribe((v) => {
      pState = v;
      if (v.open) {
        // Focus input when opened
        tick().then(() => inputEl?.focus());
      }
    });

    const unsubRegistry = registry.subscribe((v) => {
      registryState = v;
    });

    const unsubAV = activeView.subscribe((v) => (coreActiveView = v));
    const unsubWS = windowSize.subscribe((v) => (coreWindowSize = v));

    // 4. Keyboard Shortcuts for internal navigation
    const handleInternalKey = (e) => {
      if (!pState.open) return;

      if (e.key === "Escape") {
        if (ActiveViewComponent && pState.view !== "search") {
          launcherView("search");
        } else {
          launcherClose();
        }
        return;
      }

      // Only handle arrows/enter if not in a custom view
      if (ActiveViewComponent) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        activeIndex = (activeIndex + 1) % matches.length;
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        activeIndex =
          (activeIndex - 1 + matches.length) % (matches.length || 1);
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (matches[activeIndex]) {
          execute(matches[activeIndex]);
        }
      }
    };

    window.addEventListener("keydown", handleInternalKey);

    // ===================================
    // GLOBAL EVENTS & DELEGATION
    // (Restored for legacy compatibility)
    // ===================================

    const toggleLauncherHandler = (e) => {
      const initialQuery = e.detail?.initialQuery || "";
      launcherToggle(initialQuery);
    };

    const launcherViewHandler = (e) => {
      const viewTrigger = e.detail?.viewTrigger;
      if (viewTrigger) {
        launcherView(viewTrigger);
      }
    };

    const executeLauncherHandler = (e) => {
      const command = e.detail?.command;
      if (command) {
        const cmd = registryState.commands.find((c) => c.trigger === command);
        if (cmd) {
          execute(cmd);
        }
      }
    };

    window.addEventListener("toggle-launcher", toggleLauncherHandler);
    window.addEventListener("open-launcher", launcherViewHandler);
    window.addEventListener("launcher-execute-command", executeLauncherHandler);

    // Global Click Delegation (data-launcher-*)
    const dataAttributeHandler = (e) => {
      // Find closest element with data-launcher attributes
      const viewTrigger = e.target.closest("[data-launcher-view]");
      const navTrigger = e.target.closest("[data-launcher-navigator]");
      const promptTrigger = e.target.closest("[data-launcher-prompt]");
      const toggleTrigger = e.target.closest("[data-launcher-toggle]");

      if (navTrigger) {
        e.preventDefault();
        const url = navTrigger.getAttribute("data-launcher-navigator");
        launcherView("::navigator", { url });
      } else if (viewTrigger) {
        e.preventDefault();
        const trigger = viewTrigger.getAttribute("data-launcher-view");

        // 1. Try to find a command first (might be an action)
        const item = registryState.commands.find((c) => c.trigger === trigger);
        if (item) {
          execute(item);
        } else {
          // 2. Fallback to opening view directly
          launcherView(trigger);
        }
      } else if (promptTrigger) {
        e.preventDefault();
        const promptText = promptTrigger.getAttribute("data-launcher-prompt");
        if (promptText) launcherToggle(promptText);
      } else if (toggleTrigger) {
        e.preventDefault();
        launcherToggle();
      }
    };

    document.addEventListener("click", dataAttributeHandler);

    // Close on navigation (Astro View Transitions)
    const closeOnNavigationHandler = () => {
      if (pState.open) {
        // Reset state on navigation
        palette.update((s) => ({
          ...s,
          open: false,
          query: "",
          view: "search",
          returnTo: null,
        }));
        // Also ensure body scroll is unlocked
        document.body.style.overflow = "";
      }
    };

    document.addEventListener("astro:before-swap", closeOnNavigationHandler);

    return () => {
      window.removeEventListener("keydown", handleInternalKey);
      window.removeEventListener("toggle-launcher", toggleLauncherHandler);
      window.removeEventListener("open-launcher", launcherViewHandler);
      window.removeEventListener(
        "launcher-execute-command",
        executeLauncherHandler,
      );
      document.removeEventListener("click", dataAttributeHandler);
      document.removeEventListener(
        "astro:before-swap",
        closeOnNavigationHandler,
      );
      unsubPalette();
      unsubRegistry();
      unsubAV();
      unsubWS();
    };
  });

  // --- DERIVED ---
  let matches = $derived(
    computeMatches(
      pState.query,
      registryState.commands,
      searchResults,
      currentUser,
    ),
  );

  let ActiveViewComponent = $derived.by(() => {
    // 1. Check if it's a plugin-provided view
    if (registryState.views[pState.view]) {
      return registryState.views[pState.view];
    }
    // 2. Fallback to WelcomeView for search home
    if (pState.view === "search" && !pState.query) {
      return WelcomeView;
    }
    return null;
  });

  // Determine view size from registry meta
  let activeViewSize = $derived.by(() => {
    // 1. Dynamic Override
    if (dynamicSize) return dynamicSize;

    // 2. Registry / Default
    if (!ActiveViewComponent) return { width: "standard", height: "standard" };
    const cmd = registryState.commands.find(
      (c) => c.component === ActiveViewComponent,
    );
    return (
      cmd?.meta?.size || cmd?.size || { width: "standard", height: "standard" }
    );
  });

  // Reset dynamic size when view changes
  $effect(() => {
    pState.view;
    dynamicSize = null;
  });

  // --- ACTIONS ---
  async function performSearch(q) {
    if (!q || q.startsWith("::")) {
      searchResults = [];
      return;
    }
    isSearching = true;
    searchResults = await search(q);
    isSearching = false;
    activeIndex = 0;
  }

  function execute(item) {
    engineExecute(item, {
      close: launcherClose,
      setView: launcherView,
      views: registryState.views,
    });
  }

  $effect(() => {
    clearTimeout(debounceTimer);
    if (pState.query && !pState.query.startsWith("::")) {
      debounceTimer = setTimeout(() => performSearch(pState.query), 200);
    } else {
      searchResults = [];
    }
  });

  // Reset index when query changes
  $effect(() => {
    pState.query;
    activeIndex = 0;
  });

  // Prevent body scroll when open
  $effect(() => {
    if (pState.open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
  });

  // Helper to resolve flexible filter prop to function
  function resolveFilter(f) {
    if (!f) return null;
    if (typeof f === "function") return f;

    // Allow-list mode (string or array)
    // "::navigator, ::search" or ["::navigator", "::search"]
    const allowed = Array.isArray(f) ? f : f.split(",").map((s) => s.trim());

    return (trigger) => allowed.includes(trigger);
  }
</script>

{#if pState.open}
  <div
    class="std-launcher-overlay"
    transition:blurFade={{ duration: 200, maxBlur: 8 }}
  >
    <!-- Backdrop -->
    <div
      class="std-launcher-backdrop"
      role="button"
      tabindex="0"
      aria-label="Close launcher"
      onclick={launcherClose}
      onkeydown={(e) => (e.key === "Enter" || e.key === " ") && launcherClose()}
    ></div>

    <!-- Main Window -->
    <div
      class="std-launcher {coreWindowSize.width}"
      transition:scaleBlurFade={{
        duration: 200,
        maxBlur: 8,
        start: 0.95,
      }}
    >
      <!-- Header -->
      <header class="std-launcher-header">
        <input
          bind:this={inputEl}
          value={pState.query}
          oninput={(e) =>
            palette.update((s) => ({
              ...s,
              query: e.target.value,
              view: e.target.value ? "search" : s.view,
            }))}
          class="std-launcher-input"
          placeholder="Type a command or search..."
          autocomplete="off"
          spellcheck="false"
        />
      </header>

      <!-- Body -->
      <div class="std-launcher-body {coreWindowSize.height}">
        {#if ActiveViewComponent}
          <div class="std-launcher-view" in:scaleBlurFade={{ duration: 400 }}>
            <ActiveViewComponent
              close={launcherClose}
              back={() => launcherView("search")}
              onStartTyping={(val) => {
                if (val) {
                  palette.update((s) => ({ ...s, query: val }));
                }
                inputEl?.focus();
              }}
              {...pState.props}
              {setSize}
            />
          </div>
        {:else if isSearching}
          <div class="std-launcher-empty">Searching signals...</div>
        {:else if matches.length > 0}
          {#each matches as item, i (item.id || item.trigger || i)}
            <button
              class="std-launcher-item ghost"
              class:active={i === activeIndex}
              onclick={() => execute(item)}
              onmouseenter={() => (activeIndex = i)}
            >
              <span class="std-launcher-item-icon">
                {#if item.icon}
                  <Icon icon={item.icon} />
                {:else}
                  <Icon icon="ph:terminal-window" />
                {/if}
              </span>

              <div class="std-launcher-item-content flex-far">
                <div class="std-launcher-item-title">
                  {item.title}
                </div>
                {#if item.desc}
                  <div class="std-launcher-item-desc">{item.desc}</div>
                {/if}
              </div>

              {#if item.username && item.type === "search-result"}
                <a
                  href="/@{item.username}"
                  class="std-launcher-item-username"
                  aria-label="View {item.username}'s profile"
                  onclick={(e) => e.stopPropagation()}
                >
                  @{item.username}
                </a>
              {/if}
            </button>
          {/each}
        {:else if pState.query}
          <div class="std-launcher-empty">No signals found in the garden.</div>
        {/if}
      </div>

      <!-- Footer -->
      <footer class="std-launcher-footer">
        <div>
          {#if currentUser && currentUser.id !== 1}
            <div class="std-launcher-user inline">
              <a href="/@{currentUser.username}" class="no-underline">
                {currentUser.email}
              </a>
            </div>
          {:else}
            <button
              class="no-underline smaller ghost"
              onclick={() => launcherView("::login")}
            >
              Login
            </button>
          {/if}
          <div class="std-launcher-mode smaller inline hidden">
            {ActiveViewComponent ? "SYSTEM VIEW" : "COMMAND MODE"}
          </div>
        </div>

        <div class="std-launcher-hints sm:hidden hidden">
          <span><kbd>↑</kbd> <kbd>↓</kbd> navigate</span>
          <span><kbd>esc</kbd> close</span>
        </div>
      </footer>
    </div>
  </div>
{/if}

<style>
  /* Overlay */
  .std-launcher-overlay {
    position: fixed;
    inset: 0;
    display: flex;
    align-items: flex-start;
    justify-content: center;
    z-index: 5000;
    padding-top: var(--launcher-top, 15vh);
    font-family: var(--font-interface, sans-serif);
  }

  .std-launcher-backdrop {
    position: absolute;
    inset: 0;
    background: var(--color-modal-background, rgba(0, 0, 0, 0.4));
    backdrop-filter: var(--blur, blur(4px));
    overflow: hidden;
  }

  .std-launcher-backdrop::after {
    content: "";
    position: absolute;
    inset: 0;
    background-image: var(--noise-overlay);
    background-repeat: repeat;
    background-position: 0 0;
    mix-blend-mode: var(--noise-overlay-blend, multiply);
    opacity: var(
      --noise-overlay-opacity-modal,
      calc(var(--noise-overlay-opacity, 0.08) * 0.5)
    );
    pointer-events: none;
    transform: translateZ(0);
    will-change: opacity;
  }

  /* Main Container */
  .std-launcher {
    position: relative;
    width: 100%;
    max-width: 600px;
    font-family: var(--font-interface, sans-serif);
    background: var(--color-background, #fff);
    border-radius: var(--radius, 12px);
    border: var(--border, 1px solid #eee);
    box-shadow: var(--shadow, 0 4px 6px rgba(0, 0, 0, 0.1));
    transition: all var(--transition, 0.2s);
    overflow: hidden;
  }

  /* Width Variants */
  .std-launcher.compact {
    max-width: 480px;
  }
  .std-launcher.wide {
    max-width: 800px;
  }

  /* Header */
  .std-launcher-header {
    display: flex;
    align-items: center;
    padding: var(--leading, 1rem) var(--space-half, 0.5rem);
    border-bottom: var(--border, 1px solid #eee);
  }

  .std-launcher-input {
    flex: 1;
    background: transparent;
    border: none;
    outline: none !important;
    font-family: var(--font-interface, sans-serif);
    font-size: var(--scale-d2, 1rem);
    color: var(--color-foreground, #111);
    caret-color: var(--color-accent, #007bff);
    margin: 0;
    padding: var(--trim, 0.25rem) 0;
    box-shadow: none;
  }

  /* Body */
  .std-launcher-body {
    min-height: auto;
    max-height: calc(var(--space) * 10);
    overflow-y: auto;
    padding: var(--leading, 1rem);
    transition: all var(--transition);
  }

  .std-launcher-body.tall {
    max-height: 80vh;
  }

  /* List Items */
  .std-launcher-item {
    display: flex;
    align-items: center;
    gap: var(--space-half, 0.5rem);
    width: 100%;
    padding: var(--leading, 1rem);
    background: transparent;
    margin: 0;
    border: none;
    border-radius: var(--radius, 8px);
    cursor: pointer;
    text-align: left;
    transition: all 0.1s;
  }

  .std-launcher-item + .std-launcher-item {
    margin-top: var(--trim, 0.25rem);
  }

  .std-launcher-item-title {
    color: var(--color-muted, #666);
    font-size: var(--scale-d2, 1rem);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .std-launcher-item-desc {
    font-size: var(--scale-d3, 0.85rem);
    color: var(--color-subtle, #999);
    text-align: right;
  }

  .std-launcher-item:hover,
  .std-launcher-item.active {
    background: var(--color-background-hover, #f5f5f5);
  }

  .std-launcher-item.active {
    background: var(--color-accent, #007bff);
    color: #fff;
  }

  .std-launcher-item.active .std-launcher-item-title,
  .std-launcher-item.active .std-launcher-item-desc {
    color: #fff;
  }

  .std-launcher-item-content {
    flex: 1;
    min-width: 0;
  }

  /* flex-far utility used in item content */
  :global(.flex-far) {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 1rem;
  }

  .std-launcher-item-username {
    color: var(--color-accent, #007bff);
    font-size: var(--scale-d3, 0.85rem);
    text-decoration: none;
    white-space: nowrap;
    flex-shrink: 0;
  }

  .std-launcher-item-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    min-width: 1.5rem;
    color: inherit;
  }

  .std-launcher-empty {
    padding: var(--space-2, 2rem) 0;
    text-align: center;
    color: var(--color-subtle, #999);
    font-style: italic;
    font-size: var(--scale-d2, 1rem);
  }

  /* Footer */
  .std-launcher-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: calc(var(--leading, 1rem) * 2) var(--space-half, 0.5rem);
    font-size: var(--scale-d4, 0.75rem);
    border-top: var(--border, 1px solid #eee);
    color: var(--color-muted, #666);
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  .std-launcher-user {
    color: var(--color-accent, #007bff);
  }

  .std-launcher-hints {
    display: flex;
    gap: 1rem;
  }

  /* Mobile: Bottom Sheet */
  @media (max-width: 640px) {
    .std-launcher-overlay {
      align-items: flex-start;
      padding-top: var(--launcher-mobile-top, 1rem);
    }
    .std-launcher {
      margin-inline: 1rem;
    }
  }
</style>
