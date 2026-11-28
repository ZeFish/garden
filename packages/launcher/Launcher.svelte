<script>
  /**
   * @component Launcher
   * @description The universal command palette. It lists the commands and views that modules
   * register (in `hooks["launcher:view"]` and through the launcher registry),
   * filters them as you type, moves with the arrow keys, runs one with Enter and
   * closes with Escape. A view is a full Svelte modal that gets `close`, `back`
   * and `setSize`; the footer, the welcome screen and the services the views use
   * (the signed-in user, for one) are wired through provide/inject rather than
   * props.
   *
   * @property {Component | null} [WelcomeView] - Shown on the empty search. Defaults to the
   *   `::welcome` view of the registry.
   * @property {Component | null} [FooterView] - A footer component. Defaults to the `::footer`
   *   view, then to `inject("launcher:footer")`.
   * @property {import('svelte').Snippet<[{ currentUser, pState, close }]>} [footer] - A footer,
   *   as a snippet.
   * @property {boolean | "always"} [showFooter] - Show the footer. "always" shows it even while
   *   a view is open.
   * @property {any} [load] - Accepted for backward compatibility; it has no effect.
   * @property {boolean} [hideLogin] - Accepted for backward compatibility; it has no effect.
   *
   * @example svelte
   * <Launcher showFooter />
   */
    import Icon from "@stnd/icon/Icon.svelte";
  import {
    registry,
    palette,
    search,
    computeMatches,
    execute as engineExecute,
    launcherToggle,
    launcherView,
    launcherClose,
    bootLauncher,
    setSize,
    activeView,
    windowSize,
  } from "./launcher.ts";

  import { onMount, tick } from "svelte";
  import { get } from "svelte/store";
  import { fade, blurFade, scaleBlurFade } from "@stnd/ui/transitions.js";
  import { quintOut } from "svelte/easing";
  import { inject, has } from "@stnd/store";
  import { registerShortcut } from "@stnd/client/keyboard";
  import Log from "@stnd/log";

  const log = Log({ scope: "Launcher" });

  // --- PROPS (all optional — the Launcher is fully self-booting) ---
  // Apps wire services via provide/inject (the Standard OS runtime store).
  // Props exist only for backward compat or one-off overrides.
  let {
    WelcomeView = null,
    FooterView = null,
    footer = null,
    showFooter = false,
    load = null,
    hideLogin = false,
  } = $props();

  // --- STATE (Synced with Engine) ---
  let pState = $state({
    open: false,
    view: "search",
    query: "",
    contexts: ["global"],
    props: {},
  });
  let registryState = $state({ commands: [], views: {} });
  let searchResults = $state([]);
  let isSearching = $state(false);
  let activeIndex = $state(0);
  let inputEl = $state();
  let launcherEl = $state();
  let itemsContainer = $state();
  let debounceTimer;
  let currentUser = $state(null);
  let dynamicSize = $state(null);
  // --- UI State for header hover ---
  let isHeaderHovered = $state(false);
  let isSearchHovered = $state(false);
  let isInputFocused = $state(false);
  let contentHeight = $state(0);

  // --- Derived: Current View Title ---
  let currentViewTitle = $derived.by(() => {
    if (pState.view === "search") return "";
    const view = registryState.views[pState.view];
    if (view && view.meta && view.meta.title) return view.meta.title;
    const cmd = registryState.commands.find((c) => c.trigger === pState.view);
    if (cmd && cmd.title) return cmd.title;
    return pState.view || "";
  });
  let showInput = $derived(
    !currentViewTitle || isSearchHovered || isInputFocused,
  );
  // Remote state sync
  let coreActiveView = $state(null);
  let coreWindowSize = $state({ width: "standard", height: "standard" });

  // Subscribe to user store from the Standard OS runtime store
  $effect(() => {
    const store = inject("user", false);
    if (store && typeof store.subscribe === "function") {
      const unsub = store.subscribe((u) => {
        currentUser = u;
      });
      return unsub;
    } else if (typeof window !== "undefined" && window.__INITIAL_USER__) {
      // Fallback: mutate plain object before assigning to avoid reading
      // the reactive $state proxy inside the effect (would cause a loop)
      const initialUser = window.__INITIAL_USER__;
      if (initialUser && initialUser.isAuthenticated === undefined) {
        initialUser.isAuthenticated = true;
      }
      currentUser = initialUser;
    } else {
      currentUser = null;
    }
  });

  // Scroll active item into view
  $effect(() => {
    // Dependency on activeIndex to trigger
    activeIndex;
    if (itemsContainer) {
      const activeEl = itemsContainer.querySelector(
        ".std-launcher-item[data-active]",
      );
      if (activeEl) {
        activeEl.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }
    }
  });

  // --- SYNC WITH ENGINE ---
  onMount(() => {
    // 1. Boot the engine — discovers extensions, registers commands/views.
    //    App-specific services (user store, search) are already available
    //    via inject() from the Standard OS runtime store.
    bootLauncher();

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

    // 3. Register Default Shortcuts
    const shortcuts = [
      registerShortcut({
        key: "k",
        meta: true,
        id: "launcher-toggle-cmd-k",
        action: () => launcherToggle(),
      }),
      registerShortcut({
        key: ":",
        shift: true,
        id: "launcher-toggle-command-mode",
        action: () => launcherToggle("::"),
      }),
      registerShortcut({
        key: "Escape",
        id: "launcher-escape",
        action: () => {
          // A step back in the history is the default. An app can take the key instead: the
          // event is cancelable, and cancelling it means the app has dealt with Esc.
          const handled = !window.dispatchEvent(new CustomEvent("stnd:escape", { cancelable: true }));
          if (!handled) window.history.back();
        },
      }),
    ];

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
        } else if (pState.query && !pState.query.startsWith("::")) {
          const q = encodeURIComponent(pState.query.trim());
          const targetUrl = `/search?q=${q}`;
          launcherClose();
          if (typeof window !== "undefined") {
            import("astro:transitions/client")
              .then((m) => m.navigate(targetUrl))
              .catch(() => {
                window.location.href = targetUrl;
              });
          }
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

    // Sync user state via events (in case of store collision or lazy init)
    const handleLogin = (e) => {
      currentUser = e.detail;
    };
    const handleLogout = () => {
      currentUser = null;
    };
    window.addEventListener("user-login", handleLogin);
    window.addEventListener("user-logout", handleLogout);
    window.addEventListener("visitor-login", () => {
      if (window.__INITIAL_USER__) {
        currentUser = window.__INITIAL_USER__;
        if (currentUser && currentUser.isAuthenticated === undefined) {
          currentUser.isAuthenticated = true;
        }
      }
    });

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
      // Always reset on navigation, regardless of open state
      palette.set({
        open: false,
        query: "",
        view: "search",
        returnTo: null,
        contexts: ["global"],
      });
      // Also ensure body scroll is unlocked
      document.body.style.overflow = "";
    };

    document.addEventListener("astro:before-swap", closeOnNavigationHandler);

    // Additional cleanup after swap completes
    const afterSwapHandler = () => {
      const current = get(palette);
      if (current.open) {
        palette.set({
          open: false,
          query: "",
          view: "search",
          returnTo: null,
          contexts: ["global"],
        });
      }
      document.body.style.overflow = "";
    };

    document.addEventListener("astro:after-swap", afterSwapHandler);

    // Close on a mousedown outside: this also covers iframes, which swallow click eventsk
    const handleOutsideMousedown = (e) => {
      if (!get(palette).open) return;

      // A click on one of the launcher's own triggers is left to that trigger,
      // to avoid a conflict (the toggle button, the sign-in button).
      const target = e.target;
      if (
        target &&
        typeof target.closest === "function" &&
        (target.closest("[data-launcher-toggle]") ||
          target.closest("[data-launcher-view]") ||
          target.closest("[data-launcher-navigator]") ||
          target.closest("[data-launcher-prompt]"))
      ) {
        return;
      }

      if (launcherEl && !launcherEl.contains(e.target)) {
        launcherClose();
      }
    };
    document.addEventListener("mousedown", handleOutsideMousedown);

    return () => {
      window.removeEventListener("keydown", handleInternalKey);
      window.removeEventListener("toggle-launcher", toggleLauncherHandler);
      window.removeEventListener("open-launcher", launcherViewHandler);
      window.removeEventListener(
        "launcher-execute-command",
        executeLauncherHandler,
      );
      window.removeEventListener("user-login", handleLogin);
      window.removeEventListener("user-logout", handleLogout);
      document.removeEventListener("click", dataAttributeHandler);
      document.removeEventListener("mousedown", handleOutsideMousedown);
      document.removeEventListener(
        "astro:before-swap",
        closeOnNavigationHandler,
      );
      document.removeEventListener("astro:after-swap", afterSwapHandler);
      unsubPalette();
      unsubRegistry();
      unsubAV();
      unsubWS();
      shortcuts.forEach((unsub) => unsub && unsub());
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

  let activeItem = $derived(matches[activeIndex] || null);
  let hasPreview = $derived(
    !ActiveViewComponent && matches.some((m) => Boolean(m.preview)),
  );
  let copiedPreviewId = $state(null);

  async function copyPreviewSnippet(item) {
    const text = item?.preview?.snippet;
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      copiedPreviewId = item.id || item.title;
      setTimeout(() => {
        if (copiedPreviewId === (item.id || item.title)) copiedPreviewId = null;
      }, 1500);
    } catch {
      // Clipboard may be unavailable in non-HTTPS contexts
    }
  }

  let ActiveViewComponent = $derived.by(() => {
    // 1. Check if it's a folio-provided view
    if (registryState.views[pState.view]) {
      return registryState.views[pState.view];
    }
    // 2. Fallback for search home: prop → ::welcome from registry → null
    if (pState.view === "search" && !pState.query) {
      return WelcomeView || registryState.views["::welcome"] || null;
    }
    return null;
  });

  // --- FOOTER RESOLUTION (Optional) ---
  let ActiveFooterComponent = $derived.by(() => {
    if (FooterView) return FooterView;
    if (registryState.views["::footer"]) return registryState.views["::footer"];
    return inject("launcher:footer", null);
  });

  let shouldRenderFooter = $derived.by(() => {
    if (footer || ActiveFooterComponent) return true;
    const show = showFooter || inject("launcher:showFooter", false);
    if (!show) return false;
    if (ActiveViewComponent && show !== "always") return false;
    return true;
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
    transition:blurFade={{ duration: 250, maxBlur: 20, saturate: 0.35, easing: quintOut }}
    onoutrostart={(e) => (e.currentTarget.style.pointerEvents = "none")}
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
      bind:this={launcherEl}
      class="std-launcher panel {coreWindowSize.width}"
      role="presentation"
      transition:scaleBlurFade={{
        duration: 250,
        maxBlur: 0,
        start: 0.98,
        easing: quintOut,
      }}
      onclick={(e) => e.stopPropagation()}
    >
      <!-- Header -->
      <header>
        <div
          class="std-launcher-header-inner"
          role="presentation"
          data-has-title={currentViewTitle ? "true" : "false"}
        >
          <div
            class="std-launcher-search-area"
            role="search"
            onmouseenter={() => (isSearchHovered = true)}
            onmouseleave={() => (isSearchHovered = false)}
            aria-label="Toggle launcher"
          >
            {#if !showInput}
              <button type="button" class="std-launcher-search-icon icon ghost" aria-label="Search">
                <Icon icon="search" class="text-xs" />
              </button>
            {/if}

            <input
              bind:this={inputEl}
              value={pState.query}
              oninput={(e) =>
                palette.update((s) => ({
                  ...s,
                  query: e.target.value,
                  view: e.target.value ? "search" : s.view,
                }))}
              onfocus={() => (isInputFocused = true)}
              onblur={() => (isInputFocused = false)}
              class="std-launcher-input"
              hidden={!showInput}
              placeholder="Search..."
              autocomplete="off"
              spellcheck="false"
              tabindex="0"
              enterkeyhint="search"
              aria-label="Search commands or signals"
            />
          </div>
          {#if currentViewTitle}
            <div
              class="std-launcher-title mt-0"
              role="heading"
              aria-level="1"
              class:opacity-0={showInput}
              in:fade={{ duration: 500 }}
              out:fade={{ duration: 500 }}
            >
              {currentViewTitle}
            </div>
          {/if}
          {#if pState.view !== "search"}
            <button type="button"
              class="std-launcher-back-btn smaller ghost icon text-subtle m-0"
              onclick={() => launcherView("search")}
              aria-label="Go back"
              transition:fade={{ duration: 500 }}
            >
              <Icon icon="back" />
            </button>
          {/if}
          <button type="button"
            class="std-launcher-close-btn smaller ghost icon mt-0 text-subtle"
            style="padding:var(--trim) !important;"
            onclick={launcherClose}
            aria-label="Close launcher"
            title="Close"
          >
            <Icon icon="close" />
          </button>
        </div>
      </header>

      <!-- Body -->
      <!-- Deliberately NOT a `.rhythm` container. Rhythm is a prose-flow system:
           it spaces sibling blocks in a document. This is chrome, and its child
           is a self-contained view. As a rhythm container it reached into view
           internals at any depth (the base rule is unscoped by design — see the
           audit note in _standard-05-rhythm.scss), handing margins to markup
           that never asked for them, and forced `display: flow-root` on the
           shell. Views that want prose flow declare `rhythm` themselves; ten of
           the twelve already did. -->
      <div
        bind:this={itemsContainer}
        class="std-launcher-body mt-0 {coreWindowSize.height}"
      >
        {#if ActiveViewComponent}
          <div
            class="std-launcher-view"
            in:scaleBlurFade={{ duration: 500, easing: quintOut }}
          >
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
          <div class="std-launcher-empty">Searching...</div>
        {:else if matches.length > 0}
          <div class:std-launcher-split={hasPreview}>
            <div class="std-launcher-results no-rhythm flex-col gap-0 p-trim">
              {#each matches as item, i (item.id || item.trigger || i)}
                {#if item.group && item.group !== matches[i - 1]?.group}
                  <div class="std-launcher-group">{item.group}</div>
                {/if}
                <button type="button"
                  class="std-launcher-item ghost"
                  data-active={i === activeIndex ? "" : undefined}
                  onclickcapture={() => execute(item)}
                  onmouseenter={() => (activeIndex = i)}
                >
                  <span class="std-launcher-item-icon">
                    {#if item.icon}
                      <Icon icon={item.icon} />
                    {:else}
                      <Icon icon="note" width="100%" height="100%" />
                    {/if}
                  </span>

                  <div class="std-launcher-item-content flex items-baseline gap-trim">
                    <div class="std-launcher-item-title">
                      {item.title}
                    </div>
                    {#if item.desc}
                      <div class="std-launcher-item-desc sm:hidden">
                        {item.desc}
                      </div>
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
            </div>

            {#if hasPreview && activeItem?.preview}
              <aside class="std-launcher-preview no-rhythm" aria-label="Preview">
                <div class="std-launcher-preview-head">
                  <strong>{activeItem.title}</strong>
                  {#if activeItem.preview.tag}
                    <span class="tag">{activeItem.preview.tag}</span>
                  {/if}
                </div>

                {#if activeItem.preview.description}
                  <p class="std-launcher-preview-desc">{activeItem.preview.description}</p>
                {/if}

                {#if activeItem.preview.swatch}
                  <div class="std-launcher-preview-swatch">
                    {#if activeItem.preview.swatch.kind === "color"}
                      <span
                        class="std-launcher-swatch-chip"
                        style={`background: ${activeItem.preview.swatch.cssVar};`}
                      ></span>
                    {:else if activeItem.preview.swatch.kind === "shadow"}
                      <span
                        class="std-launcher-swatch-chip"
                        style={`box-shadow: ${activeItem.preview.swatch.cssVar};`}
                      ></span>
                    {:else if activeItem.preview.swatch.kind === "radius"}
                      <span
                        class="std-launcher-swatch-chip"
                        style={`border-radius: ${activeItem.preview.swatch.cssVar};`}
                      ></span>
                    {:else if activeItem.preview.swatch.kind === "space"}
                      <span
                        class="std-launcher-swatch-bar"
                        style={`width: ${activeItem.preview.swatch.cssVar};`}
                      ></span>
                    {:else if activeItem.preview.swatch.kind === "font"}
                      <span
                        class="std-launcher-swatch-type"
                        style={`font-family: ${activeItem.preview.swatch.cssVar};`}
                      >
                        Aa Bb Cc 123
                      </span>
                    {:else if activeItem.preview.swatch.kind === "text"}
                      <span
                        class="std-launcher-swatch-type"
                        style={activeItem.title.startsWith("--line-height")
                          ? `line-height: ${activeItem.preview.swatch.cssVar};`
                          : `font-size: ${activeItem.preview.swatch.cssVar};`}
                      >
                        Aa Bb Cc
                      </span>
                    {/if}
                    <code>{activeItem.preview.swatch.cssVar}</code>
                  </div>
                {/if}

                {#if activeItem.preview.meta && (activeItem.preview.meta.defaultValue || activeItem.preview.meta.sourceFile)}
                  <dl class="std-launcher-preview-meta">
                    {#if activeItem.preview.meta.defaultValue}
                      <div>
                        <dt>Default</dt>
                        <dd><code>{activeItem.preview.meta.defaultValue}</code></dd>
                      </div>
                    {/if}
                    {#if activeItem.preview.meta.sourceFile}
                      <div>
                        <dt>Source</dt>
                        <dd><code>{activeItem.preview.meta.sourceFile}</code></dd>
                      </div>
                    {/if}
                  </dl>
                {/if}

                {#if activeItem.preview.snippet}
                  <pre class="std-launcher-preview-code"><code>{activeItem.preview.snippet}</code></pre>
                {/if}

                {#if activeItem.preview.snippet}
                  <div class="std-launcher-preview-actions">
                    <button
                      type="button"
                      class="ghost smaller"
                      onclick={() => copyPreviewSnippet(activeItem)}
                    >
                      {copiedPreviewId === (activeItem.id || activeItem.title)
                        ? "Copied"
                        : "Copy"}
                    </button>
                  </div>
                {/if}
              </aside>
            {/if}
          </div>
        {:else if pState.query}
          <div class="std-launcher-empty flex flex-col items-center gap-trim">
            <span>Nothing came up.</span>
            <button
              type="button"
              class="ghost small text-accent"
              onclick={() => {
                const q = encodeURIComponent(pState.query.trim());
                launcherClose();
                window.location.href = `/search?q=${q}`;
              }}
            >
              Search for "{pState.query.trim()}" &rarr;
            </button>
          </div>
        {/if}
      </div>

      <!-- Optional Launcher Footer -->
      {#if shouldRenderFooter}
        <footer>
          {#if footer}
            {@render footer({ currentUser, pState, close: launcherClose })}
          {:else if ActiveFooterComponent}
            <ActiveFooterComponent {currentUser} {pState} close={launcherClose} />
          {:else}
            <!-- Default Navigation Hints & Info -->
            <div class="std-launcher-footer-left">
              {#if currentUser && currentUser.isAuthenticated}
                <div
                  class="std-launcher-user"
                  role="button"
                  tabindex="0"
                  onclick={() => {
                    if (registryState.views["::account-settings"]) {
                      launcherView("::account-settings");
                    } else if (registryState.views["::settings"]) {
                      launcherView("::settings");
                    } else {
                      launcherView("::my-space");
                    }
                  }}
                  onkeydown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      if (registryState.views["::account-settings"]) {
                        launcherView("::account-settings");
                      } else if (registryState.views["::settings"]) {
                        launcherView("::settings");
                      } else {
                        launcherView("::my-space");
                      }
                    }
                  }}
                >
                  <span class="smaller muted">
                    {currentUser.name || currentUser.username || currentUser.email}
                  </span>
                </div>
              {/if}
            </div>

            <div class="std-launcher-hints">
              <span><kbd>↑</kbd> <kbd>↓</kbd> navigate</span>
              <span><kbd>esc</kbd> close</span>
            </div>
          {/if}
        </footer>
      {/if}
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
    z-index: var(--z-palette);
    margin: 0;
    padding-top: var(--launcher-top, 15vh);
    font-family: var(--font-interface);
    &:has(.std-launcher-body.fill) {
      padding-top: var(--page-padding);
    }
  }

  /* Backdrop with Reveal focus blur & desaturation */
  .std-launcher-backdrop {
    position: absolute;
    inset: 0;
    background: color-mix(in srgb, var(--color-scrim) 45%, transparent);
    backdrop-filter: var(--filter-glass) saturate(0.35);
    -webkit-backdrop-filter: var(--filter-glass) saturate(0.35);
    overflow: hidden;
  }

  /* Main Container — Floating .panel primitive */
  .std-launcher {
    --panel-inset: var(--window-inset);
    --panel-radius: calc(var(--window-radius) - var(--panel-inset));
    --panel-edge: inset 0 0 0 1px var(--color-highlight);

    position: relative;
    width: 100%;
    max-width: 60vw;
    font-family: var(--font-interface);
    font-size: var(--scale-d2);
    background: var(--color-surface-raised);
    border-radius: var(--panel-radius);
    border: none;
    box-shadow: var(--shadow-overlay), var(--panel-edge);
    padding: 0;
    margin: 0;
    transition: all var(--transition-fast);
    overflow: hidden;

    * {
      text-shadow: none !important;
    }

    &.compact {
      max-width: 50vw;
    }
    &.large {
      max-width: 70vw;
    }
    &.fill {
      max-width: calc(100% - (var(--page-padding) * 2));
    }
  }

  /* Header */
  header {
    padding: 0 var(--space-d2);
    border-block-end: var(--border);
    position: relative;
    z-index: var(--z-base);
    transition: all var(--transition-fast);
  }

  .std-launcher-header-inner {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    position: relative;
    width: 100%;
    min-height: calc(var(--space) + var(--space-half));
  }

  .std-launcher-back-btn {
    position: absolute;
    right: calc(var(--space) + var(--space-d4));
    top: 50%;
    transform: translateY(-50%);
    background: transparent;
    border: none;
    color: var(--color-muted);
    cursor: pointer;
    padding: var(--space-d4);
    border-radius: var(--radius-sm);
    display: flex;
    align-items: center;
    justify-content: center;
    transition:
      background var(--duration-instant) var(--ease-soft),
      color var(--duration-instant) var(--ease-soft);
    z-index: calc(var(--z-base) + 3);
  }
  .std-launcher-back-btn:hover {
    color: var(--color-foreground);
    background: var(--color-hover);
  }

  .std-launcher-search-area {
    display: flex;
    flex: 1;
    align-items: center;
    position: relative;
    z-index: calc(var(--z-base) + 2);
    /* Ensure it takes full height to capture hover */
    align-self: stretch;
  }

  .std-launcher-input[hidden] {
    display: none;
  }

  .opacity-0 {
    opacity: 0;
    pointer-events: none;
    transition: opacity var(--transition-fast);
  }

  .std-launcher-title {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    font-size: var(--scale-d2);
    color: var(--color-foreground);
    font-weight: 600;
    font-family: var(--font-interface);
    pointer-events: none;
    white-space: nowrap;
    z-index: calc(var(--z-base) + 1);
    transition: opacity var(--transition-fast);
  }

  .std-launcher-search-area .std-launcher-input {
    width: 100%;
  }

  .std-launcher-input {
    flex: 1;
    background: transparent;
    border: none;
    outline: none !important;
    font-weight: 500;
    font-family: var(--font-interface);
    font-size: var(--scale-d2);
    color: var(--color-foreground);
    caret-color: var(--color-accent);
    margin: 0;
    padding: 0 var(--space) 0 0;
    box-shadow: none;
    border-radius: 0 !important;
    text-shadow: none !important;
    z-index: calc(var(--z-base) + 2);
    min-width: 0;
    opacity: 1;
    transition: opacity var(--transition-fast);
  }

  .std-launcher-input::placeholder {
    color: var(--color-muted);
  }

  .std-launcher-close-btn {
    position: absolute;
    right: var(--space-d3);
    background: transparent;
    border: none;
    color: var(--color-muted);
    cursor: pointer;
    padding: var(--space-d4);
    border-radius: var(--radius-sm);
    display: flex;
    align-items: center;
    justify-content: center;
    transition:
      background var(--duration-instant) var(--ease-soft),
      color var(--duration-instant) var(--ease-soft);
    z-index: calc(var(--z-base) + 3);
  }
  .std-launcher-close-btn:hover {
    color: var(--color-foreground);
    background: var(--color-hover);
  }

  /* Body */
  .std-launcher-body {
    overflow-y: auto;
    transition: all var(--transition-fast);

    /* The shell↔view contract. The shell insets every view by this much; a view
       that wants to reach the frame (a full-bleed horizon, an input bar sitting
       on the edge) cancels it with `margin: calc(var(--launcher-pad) * -1)`.
       Naming it is the point: views used to hardcode `var(--space)` to undo a
       padding they could only guess, so the two drifted apart and content got
       clipped at the frame. One name, one source of truth. */
    --launcher-pad: var(--space);
  }

  /* Full-bleed views (settings, welcome horizon) manage their own internal layout */
  .std-launcher-body:has(.settings-window),
  .std-launcher-body:has(.full-bleed),
  .std-launcher-body:has(.welcome) {
    overflow-y: hidden;
  }

  .std-launcher-view {
    width: 100%;
    height: 100%;
  }

  .std-launcher-view > :first-child {
    padding: var(--launcher-pad);
  }

  .std-launcher-view > .settings-window,
  .std-launcher-view > .full-bleed {
    padding: 0;
  }

  /* Height is bounded at BOTH ends on purpose. A pure `vh` cap measured the
     window while the content measured itself — on a short viewport the welcome
     view (~16rem) was cut off mid-descender, on a tall one the panel floated in
     empty space. The rem floor guarantees the common views fit; the vh term
     keeps it proportional; the rem ceiling stops it swallowing a large screen. */
  .std-launcher-body.standard {
    max-height: clamp(17rem, 40vh, 26rem);
  }

  .std-launcher-body.large {
    max-height: clamp(24rem, 70vh, 44rem);
  }

  .std-launcher-body.fill {
    max-height: calc(100% - (var(--page-padding) * 2)) !important;
  }

  /* List Items — aligned with .panel / .item primitive */
  .std-launcher-item {
    display: flex;
    min-height: calc(var(--space) + var(--trim));
    align-items: center;
    gap: var(--space-d2);
    width: 100%;
    padding: var(--space-d5) var(--space-d2);
    background: transparent;
    margin: 0 !important;
    border: none;
    border-radius: var(--radius-sm);
    cursor: pointer;
    text-align: left;
    text-decoration: none;
    color: var(--color-foreground);
    transition:
      background var(--duration-instant) var(--ease-soft),
      color var(--duration-instant) var(--ease-soft);
    box-shadow: none;
  }

  /* The title is never shortened to make room for the description: the description gives way first. */
  .std-launcher-item-title {
    flex-shrink: 0;
    max-width: 100%;
    color: var(--color-foreground);
    font-size: var(--scale-d1);
    font-weight: 500;
    text-overflow: ellipsis;
    white-space: nowrap;
    overflow: hidden;
    text-box-trim: none;
    text-shadow: none !important;
  }

  .std-launcher-item-desc {
    flex: 0 1 auto;
    min-width: 0;
    font-size: var(--scale-d2);
    color: var(--color-muted);
    font-weight: 400;
    text-align: left;
    text-shadow: none !important;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  @media (max-width: 640px) {
    .std-launcher-item-desc {
      display: none;
    }
  }

  .std-launcher-item:hover,
  .std-launcher-item[data-active] {
    background: var(--color-selected);
    color: var(--color-foreground);
    box-shadow: none;

    .std-launcher-item-icon {
      color: var(--color-accent);
      opacity: 1;
    }
    .std-launcher-item-title {
      color: var(--color-foreground);
    }

    .std-launcher-item-desc {
      color: var(--color-muted);
    }
  }

  .std-launcher-item:active {
    background: var(--color-surface-sunken);
  }
  .std-launcher-item-content {
    flex: 1;
    min-width: 0;
  }

  .std-launcher-item-username {
    color: var(--color-accent);
    font-size: var(--scale-d2);
    font-family: var(--font-monospace);
    font-variant-numeric: tabular-nums;
    text-decoration: none;
    white-space: nowrap;
    flex-shrink: 0;
  }

  .std-launcher-item-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.1rem;
    height: 1.1rem;
    flex-shrink: 0;
    opacity: 0.6;
    color: var(--color-muted);
    transition: all var(--duration-fast) var(--ease-snappy);
  }

  .std-launcher-empty {
    padding: var(--space-2) 0;
    text-align: center;
    color: var(--color-subtle);
    font-style: italic;
    font-size: var(--scale-d2);
  }

  /* Optional Footer */
  footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: var(--space-d4) var(--space-d2);
    min-height: calc(var(--space) + var(--space-half));
    font-size: var(--scale-d2);
    color: var(--color-muted);
    border-top: var(--border);
    background-color: var(--color-surface-raised);
    box-shadow: none;
    flex-shrink: 0;
  }

  .std-launcher-footer-left {
    display: flex;
    align-items: center;
    gap: var(--space-d3);
  }

  .std-launcher-user {
    display: flex;
    align-items: center;
    gap: var(--space-d4);
    color: var(--color-muted);
    padding: var(--space-d5) var(--space-d3);
    border-radius: var(--radius-sm);
    transition: all var(--transition-fast);
    cursor: pointer;
  }

  .std-launcher-user:hover {
    background: var(--color-hover);
    color: var(--color-foreground);
  }

  .std-launcher-user span {
    max-width: 150px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .std-launcher-hints {
    display: flex;
    align-items: center;
    gap: var(--space-d1);
    font-size: var(--scale-d3);
  }

  .std-launcher-hints kbd {
    font-family: var(--font-monospace);
    font-size: var(--scale-d3);
    padding: 1px var(--space-d4);
    border-radius: var(--radius-sm);
    background: var(--color-fill-secondary);
    border: var(--border);
    color: var(--color-muted);
  }

  /* Group Headers */
  .std-launcher-group {
    font-size: var(--scale-d3);
    font-weight: 600;
    color: var(--color-muted);
    text-transform: uppercase;
    letter-spacing: 0.06em;
    padding: var(--space-d3) var(--space-d2) var(--space-d5);
  }

  .std-launcher-group:first-child {
    padding-top: var(--space-d5);
  }

  /* Split Search Results + Preview Panel */
  .std-launcher-body:has(.std-launcher-split) {
    overflow-y: hidden;
  }

  .std-launcher-split {
    display: grid;
    grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
    height: clamp(17rem, 40vh, 26rem);
    min-height: 0;
  }

  .std-launcher-split .std-launcher-results {
    overflow-y: auto;
    min-height: 0;
  }

  .std-launcher-preview {
    display: flex;
    flex-direction: column;
    gap: var(--space-d2);
    padding: var(--space-d1);
    border-inline-start: 1px solid var(--color-border);
    background: var(--color-surface);
    overflow-y: auto;
    min-height: 0;
  }

  .std-launcher-preview-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-d2);
  }

  .std-launcher-preview-head strong {
    font-size: var(--scale-d1);
    color: var(--color-foreground);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .std-launcher-preview-desc {
    margin: 0;
    font-size: var(--text-xs);
    color: var(--color-muted);
    line-height: 1.45;
  }

  .std-launcher-preview-swatch {
    display: flex;
    align-items: center;
    gap: var(--space-d2);
    padding: var(--space-d2);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    background: var(--color-surface-sunken);
  }

  .std-launcher-preview-swatch code {
    font-size: var(--text-xs);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .std-launcher-swatch-chip {
    width: var(--space-2);
    height: var(--space-2);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    background: var(--color-surface-raised);
    flex-shrink: 0;
  }

  .std-launcher-swatch-bar {
    height: var(--space-1);
    min-width: var(--space-d4);
    max-width: 100%;
    border-radius: var(--radius-sm);
    background: var(--color-accent);
    flex-shrink: 0;
  }

  .std-launcher-swatch-type {
    color: var(--color-foreground);
    white-space: nowrap;
  }

  .std-launcher-preview-meta {
    display: grid;
    gap: var(--space-d4);
    margin: 0;
    padding: var(--space-d2);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    background: var(--color-surface-raised);
    font-size: var(--text-xs);
  }

  .std-launcher-preview-meta > div {
    display: grid;
    grid-template-columns: var(--space-4) minmax(0, 1fr);
    gap: var(--space-d2);
    align-items: baseline;
  }

  .std-launcher-preview-meta dt {
    color: var(--color-muted);
    margin: 0;
  }

  .std-launcher-preview-meta dd {
    margin: 0;
    overflow-x: auto;
  }

  .std-launcher-preview-code {
    margin: 0;
    padding: var(--space-d2);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    background: var(--color-surface-sunken);
    font-size: var(--text-xs);
    overflow-x: auto;
    max-height: var(--space-5);
  }

  .std-launcher-preview-actions {
    display: flex;
    justify-content: flex-end;
    margin-top: auto;
  }

  /* Mobile: Bottom Sheet */
  @media (max-width: 640px) {
    .std-launcher-overlay {
      align-items: flex-start;
      padding-top: var(--launcher-mobile-top, 1rem);
    }
    .std-launcher {
      margin-inline: var(--space-d2);
      max-width: 100% !important;
    }
    .std-launcher-split {
      grid-template-columns: 1fr;
    }
    .std-launcher-preview {
      display: none;
    }
  }
</style>
