<script>
  // Compass.svelte - The Gateway to Standard Garden OS
  // Command console, default welcome screen, system views, and more
  import Icon from "@landscape/stones/Icon.svelte";
  import {
    registry,
    getContextualCommands,
    searchNotes,
    computeMatches,
    execute as engineExecute,
  } from "./compass";
  import { visitorStore } from "@garden/Visitor.ts"; // Use the shared store
  import { getIconName, ICONS } from "@landscape/stones/icons.js"; // Import icon mapper
  import { useTranslations } from "../../src/i18n/utils.ts"; // Import i18n

  import DynamicWelcomeView from "./views/DynamicWelcomeView.svelte"; // Context-aware default view
  import { onMount } from "svelte";

  import { blurFade, scaleBlurFade } from "./transitions.js";
  import Loader from "@landscape/stones/Loader.svelte";
  import Log from "@stnd/log";

  const log = Log({ scope: "Compass" });

  // --- CONFIGURATION: CHANGE THIS TO TEST DIFFERENT VIEWS ---
  const OPEN_ON_LOAD = false;
  const DEFAULT_VIEW = DynamicWelcomeView;
  // Options: DynamicWelcomeView
  // ---------------------------------------------------------

  // Props
  let { uiLang = "en" } = $props();

  // Get translation function
  let t = $derived(useTranslations(uiLang));

  let isOpen = $state(false);
  let query = $state("");
  let activeView = $state(null);
  let activeIndex = $state(0);
  let inputEl = $state();
  let showDefaultView = $state(true); // Show empty state on fresh open
  let registryState = $state({ commands: [], views: {} }); // Registry state

  // Search state
  let searchResults = $state([]);
  let isSearching = $state(false);
  let debounceTimer;

  // Reactive user from store - will be updated by effect below
  let currentUser = $state(null);

  // Dynamic sizing based on active view
  let activeViewSize = $derived(
    activeView
      ? registryState.commands.find(
          (cmd) => cmd.type === "view" && cmd.component === activeView,
        )?.size || { width: "standard", height: "standard" }
      : { width: "standard", height: "standard" },
  );

  // Reactive: Filter commands based on query
  let isCommand = $derived(query.startsWith("::"));

  // Function to fetch search results
  async function fetchSearchResults(searchTerm) {
    isSearching = true;
    searchResults = await searchNotes(searchTerm);
    isSearching = false;
  }

  // Debounced search effect
  $effect(() => {
    if (!isCommand && query.trim().length > 1) {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        fetchSearchResults(query);
      }, 300);
    } else {
      searchResults = [];
    }
  });

  // Create a derived value for filtered matches
  let matches = $derived(
    computeMatches(query, registryState.commands, searchResults, currentUser),
  );

  // Reset active index when matches change
  $effect(() => {
    matches;
    activeIndex = 0;
  });

  // Watch query changes - show/hide views based on input
  $effect(() => {
    if (query.trim()) {
      // User is typing something - hide default view and active view
      showDefaultView = false;
      activeView = null;
    } else {
      // Input is empty - show default view
      showDefaultView = true;
    }
  });

  // Listen to visitorStore changes (use subscribe to get initial value too)
  onMount(() => {
    const unsubscribe = visitorStore.subscribe((user) => {
      currentUser = user;
    });
    return unsubscribe;
  });

  // Watch isOpen state to control body scroll
  $effect(() => {
    if (isOpen) {
      // Prevent body scroll when gate is open
      document.body.style.overflow = "hidden";
    } else {
      // Restore body scroll when gate is closed
      document.body.style.overflow = "";
    }
  });

  // Toggle gate with optional initial query
  function compassToggle(initialQuery = "") {
    isOpen = !isOpen;
    if (isOpen) {
      reset();

      if (!initialQuery) {
        query = ""; // Always clear query on fresh open
        // If user is logged in, show soul view; otherwise show default view
        if (currentUser) {
          //compassView("::soul");
          showDefaultView = true;
        } else {
          showDefaultView = true;
        }
      } else {
        query = initialQuery;
        showDefaultView = false;
        activeView = null;
      }

      // Focus input after DOM update and select text if present
      setTimeout(() => {
        if (inputEl) {
          inputEl.focus();

          if (query.trim()) {
            //     inputEl.select();
          }
        }
      }, 10);
    } else {
    }
  }

  // Open a specific view directly (clean API)
  function compassView(viewTrigger) {
    //console.log("Compass: compassView called for", viewTrigger);
    // Open gate if not already open
    if (!isOpen) {
      isOpen = true;
      reset();
    }

    // Look up and set the view directly
    const viewComponent = registryState.views[viewTrigger];
    //console.log("Compass: View found?", !!viewComponent);

    if (viewComponent) {
      activeView = viewComponent;
      query = ""; // Keep search field empty
      showDefaultView = false;

      // Focus input for accessibility (skip for views that manage their own focus)
      if (viewTrigger !== "::login") {
        setTimeout(() => {
          if (inputEl) inputEl.focus();
        }, 10);
      }
    } else {
      log.warn(`View "${viewTrigger}" not found in registry`);
      showDefaultView = true;
    }
  }

  // Reset to list view
  function reset() {
    activeView = null;
    activeIndex = 0;
  }

  // Execute a compass item (navigation or action)
  function execute(item) {
    if (!isOpen) {
      isOpen = true;
      reset();
    }

    engineExecute(item, {
      close: () => {
        isOpen = false;
      },
      setView: (view) => {
        activeView = view;
        showDefaultView = false;
      },
      views: registryState.views,
    });
  }

  // Handle when user starts typing in default view
  function handleDefaultViewStartTyping(e) {
    const command = e.detail.command;
    query = command;
    showDefaultView = false;
    activeView = null;
  }

  // Keyboard navigation
  function handleKey(e) {
    if (!isOpen) return;

    // Escape handling
    if (e.key === "Escape") {
      if (activeView) {
        activeView = null; // Go back to list
        showDefaultView = false;
        activeView = null;
      } else {
        isOpen = false; // Close gate
      }
      return;
    }

    // Don't handle navigation if in a view or default view
    if (activeView || showDefaultView) return;

    switch (e.key) {
      case "Enter":
        e.preventDefault();
        if (matches[activeIndex]) {
          execute(matches[activeIndex]);
        }
        break;

      case "ArrowDown":
        e.preventDefault();
        activeIndex = (activeIndex + 1) % matches.length;
        break;

      case "ArrowUp":
        e.preventDefault();
        activeIndex = (activeIndex - 1 + matches.length) % matches.length;
        break;
    }
  }

  // Mouse hover sync
  function handleMouseEnter(index) {
    activeIndex = index;
  }

  onMount(() => {
    // We rely on the app boot process to populate visitorStore
    // No manual fetch needed here anymore!

    // Subscribe to registry updates
    const unsubscribeRegistry = registry.subscribe((state) => {
      registryState = state;
    });

    // Check for URL parameters to auto-open compass/view (after registry is ready)
    const urlParams = new URLSearchParams(window.location.search);
    const compassParam = urlParams.get("compass");

    if (compassParam) {
      // Wait for registry to be populated, then open compass/view
      const checkAndOpen = () => {
        if (compassParam === "true") {
          // ?compass=true - Open compass with default view
          compassToggle();
        } else if (compassParam.startsWith("::")) {
          // ?compass=::help - Open compass with specific view
          if (registryState.views[compassParam]) {
            compassView(compassParam);
          } else {
            log.warn(
              `View "${compassParam}" not found, opening default compass`,
            );
            compassToggle();
          }
        }
      };

      // Small delay to ensure views are registered
      setTimeout(checkAndOpen, 100);
    }

    // Global keyboard listener
    window.addEventListener("keydown", handleKey);
    //toggle();
    // Listen for toggle-compass events with optional initial query
    const toggleCompassHandler = (e) => {
      const initialQuery = e.detail?.initialQuery || "";
      compassToggle(initialQuery);
    };

    // Listen for open-view events (direct view opening)
    const compassViewHandler = (e) => {
      const viewTrigger = e.detail?.viewTrigger;
      if (viewTrigger) {
        compassView(viewTrigger);
      }
    };

    window.addEventListener("toggle-compass", toggleCompassHandler);
    window.addEventListener("open-view", compassViewHandler);

    // Listen for command execution events (from keyboard shortcuts)
    const executeCommandHandler = (e) => {
      const command = e.detail?.command;
      if (command) {
        // Find and execute the command
        const cmd = registryState.commands.find((c) => c.trigger === command);
        if (cmd) {
          execute(cmd);
        }
      }
    };

    window.addEventListener("execute-command", executeCommandHandler);

    // Listen for clicks on elements with data-compass attributes
    const dataAttributeHandler = (e) => {
      const viewTrigger = e.target.closest("[data-compass-view]");
      const promptTrigger = e.target.closest("[data-compass-prompt]");
      const toggleTrigger = e.target.closest("[data-compass-toggle]");

      if (viewTrigger) {
        e.preventDefault();
        const trigger = viewTrigger.getAttribute("data-compass-view");
        // Look up in registry and execute
        const item = registryState.commands.find((c) => c.trigger === trigger);
        if (item) {
          execute(item);
        } else {
          // Fallback to compassView if not in commands list (shouldn't happen usually)
          compassView(trigger);
        }
      } else if (promptTrigger) {
        e.preventDefault();
        const promptText = promptTrigger.getAttribute("data-compass-prompt");
        if (promptText) compassToggle(promptText);
      } else if (toggleTrigger) {
        e.preventDefault();
        compassToggle();
      }
    };

    document.addEventListener("click", dataAttributeHandler);

    // Close compass on page navigation (Astro View Transitions)
    const closeOnNavigationHandler = () => {
      if (isOpen) {
        isOpen = false;
        query = "";
        activeView = null;
        showDefaultView = true;
      }
    };

    document.addEventListener("astro:before-swap", closeOnNavigationHandler);

    return () => {
      window.removeEventListener("keydown", handleKey);
      window.removeEventListener("toggle-compass", toggleCompassHandler);
      window.removeEventListener("open-view", compassViewHandler);
      window.removeEventListener("execute-command", executeCommandHandler);
      document.removeEventListener("click", dataAttributeHandler);
      document.removeEventListener(
        "astro:before-swap",
        closeOnNavigationHandler,
      );
      unsubscribeRegistry();
    };
  });
</script>

{#if isOpen}
  <!-- Compass is rendering -->
  <div
    class="std-gate-overlay"
    transition:blurFade={{ duration: 200, maxBlur: 8 }}
  >
    <!-- Backdrop -->
    <div
      class="std-gate-backdrop"
      role="button"
      tabindex="0"
      aria-label="Close command gate"
      onclick={() => compassToggle()}
      onkeydown={(e) => (e.key === "Enter" || e.key === " ") && compassToggle()}
    ></div>

    <!-- Main Container -->
    <div
      class="std-gate {activeViewSize.width}"
      transition:scaleBlurFade={{
        duration: 200,
        maxBlur: 8,
        start: 0.95,
      }}
    >
      <!-- Header (always visible) -->
      <header class="std-gate-header">
        <input
          bind:this={inputEl}
          bind:value={query}
          class="std-gate-input"
          placeholder={t("gate.placeholder")}
          autocomplete="off"
          spellcheck="false"
        />
      </header>

      <!-- Body: Default View, List, or Custom View -->
      <div class="std-gate-body {activeViewSize.height}">
        <!-- DEFAULT VIEW (Empty State) -->
        {#if showDefaultView && !activeView}
          {@const View = DEFAULT_VIEW}
          <div class="std-gate-view" in:scaleBlurFade={{ duration: 400 }}>
            <View
              onStartTyping={(val) => {
                if (val) {
                  query = val;
                }
                inputEl?.focus();
              }}
            />
          </div>
        {:else if activeView}
          <!-- Dynamic View Component -->
          {@const Component = activeView}
          <div class="gate-view-container">
            {#if Component}
              <Component
                close={() => compassToggle()}
                back={() => {
                  activeView = null;
                  showDefaultView = !query.trim();
                }}
              />
            {:else}
              <div class="error">No component found</div>
            {/if}
          </div>
        {:else}
          <!-- Search Results List -->
          {#if isSearching}
            <div class="std-gate-empty">
              <Loader />
            </div>
          {:else if matches.length > 0}
            {#each matches as item, i}
              <button
                class="std-gate-item"
                class:active={i === activeIndex}
                onclick={() => execute(item)}
                onmouseenter={() => handleMouseEnter(i)}
              >
                {#if item.icon}
                  <span class="std-gate-item-icon">
                    <Icon icon={getIconName(item.icon)} />
                  </span>
                {:else}
                  <span class="std-gate-item-icon"
                    ><Icon icon="ph:terminal-window" /></span
                  >
                {/if}
                <div class="std-gate-item-content flex-far">
                  <div class="std-gate-item-title">
                    {item.title}
                  </div>
                  {#if item.desc}
                    <div class="std-gate-item-desc">
                      {item.desc}
                    </div>
                  {/if}
                </div>
                {#if item.username && item.type === "search-result"}
                  <a
                    href="/@{item.username}"
                    class="std-gate-item-username"
                    aria-label="View {item.username}'s profile"
                    onclick={(e) => e.stopPropagation()}
                    data-astro-prefetch
                  >
                    @{item.username}
                  </a>
                {/if}
              </button>
            {/each}
          {:else}
            <div class="std-gate-empty">No signals found in the garden.</div>
          {/if}
        {/if}
      </div>

      <!-- Footer -->
      <footer class="std-gate-footer">
        <div>
          {#if currentUser && currentUser.id !== 1}
            <div class="std-gate-user inline">
              <a
                href="/@{currentUser.username}"
                class="no-underline"
                data-astro-prefetch>{currentUser.email}</a
              >
            </div>
          {:else}
            <button
              class="no-underline smaller"
              onclick={() => compassView("::login")}
              style="background: none; border: none; padding: 0; cursor: pointer; color: inherit;"
            >
              LOGIN
            </button>
          {/if}
          <div class="std-gate-mode smaller inline hidden">
            {activeView
              ? "SYSTEM VIEW"
              : showDefaultView
                ? "WELCOME"
                : isCommand
                  ? "COMMAND MODE"
                  : "SEARCH GARDEN"}
          </div>
        </div>
        <div class="std-gate-hints sm:hidden hidden">
          <span><kbd>↑</kbd> <kbd>↓</kbd> navigate</span>
          <span><kbd>esc</kbd> {activeView ? "back" : "close"}</span>
        </div>
      </footer>
    </div>
  </div>
{/if}

<style>
  /* Overlay */
  .std-gate-overlay {
    position: fixed;
    inset: 0;
    display: flex;
    align-items: flex-start;
    justify-content: center;
    z-index: 5000;
    padding-top: 15vh;
    font-family: var(--font-interface, sans-serif);
  }

  .std-gate-backdrop {
    position: absolute;
    inset: 0;
    background: var(--color-modal-background);
    backdrop-filter: var(--blur);
  }
  input {
    overflow-y: visible;
  }
  /* Main Container */
  .std-gate {
    position: relative;
    width: 100%;
    max-width: 600px;
    font-family: var(--font-interface);
    background: var(--color-background);
    border-radius: var(--radius);
    border: var(--border);
    box-shadow: var(--shadow);
    transition: all var(--transition);

    box-shadow:
      0 4px 6px -1px var(--color-darker),
      0 2px 4px -2px var(--color-darker);
    overflow: hidden;

    :global(.rhythm > *) {
      margin: 0;
    }
  }

  /* Header */
  .std-gate-header {
    display: flex;
    align-items: center;
    padding: var(--leading) var(--space-half);
    border-bottom: var(--border);
    transition: all var(--transition);
  }

  .std-gate-logo {
    display: flex;
    align-items: center;
    margin-right: var(--space-half);
    font-size: var(--scale-d2);
  }

  .std-gate-input {
    flex: 1;
    background: transparent;
    border: none;
    outline: none;
    box-shadow: none;
    font-family: var(--font-interface);
    font-size: var(--scale-d2);
    color: var(--color-foreground);
    caret-color: var(--color-accent);
    margin: 0;
    padding: var(--trim) 0;
  }

  .std-gate-input::selection {
    background: var(--color-accent);
    color: var(--color-on-accent);
  }

  /* Body */
  .std-gate-body {
    min-height: auto;
    max-height: 60vh;
    overflow-y: auto;
    padding: var(--leading);
    transition: all var(--transition);
  }

  /* List Items */
  .std-gate-item {
    display: flex;
    align-items: center;
    gap: var(--space-half);
    width: 100%;
    padding: calc(var(--leading));
    background: transparent;
    margin: 0;
    border: none;
    border-radius: var(--radius);
    cursor: pointer;
    box-shadow: none;
    text-align: left;
    transition: all var(--transition);
  }
  .std-gate-item + .std-gate-item {
    margin-top: var(--trim);
  }

  .std-gate-item-title {
    color: var(--color-muted);
    font-weight: var(--font-weight);
    font-size: var(--scale-d2);
    overflow-x: hidden;
    overflow-y: visible;

    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .std-gate-item-desc {
    font-size: var(--scale-d3);
    color: var(--color-subtle);
    font-weight: var(--font-weight);
    text-align: right;
  }


  .std-gate-item:hover,
  .std-gate-item.active {
    background: var(--color-background-hover);
    border-left-color: var(--color-accent);
  }

  .std-gate-item-content {
    flex: 1;
    min-width: 0; /* Allow text truncation */
  }

  .std-gate-item-username {
    color: var(--color-accent);
    font-size: var(--scale-d3);
    text-decoration: none;
    white-space: nowrap;
    flex-shrink: 0;
    transition: opacity var(--transition);
  }

  .std-gate-item-username:hover {
    opacity: 0.7;
  }

  .std-gate-item-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    min-width:var(--space-half);
    color: var(--color-foreground);
    flex-shrink: 1;
  }

  .std-gate-item.active .std-gate-item-icon {
    opacity: 1;
    color: var(--color-accent);
  }


  .std-gate-empty {
    padding: var(--space-2) 0;
    text-align: center;
    color: var(--color-subtle);
    font-style: italic;
    font-size: var(--scale-d2);
  }

  /* Footer */
  .std-gate footer.std-gate-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: calc(var(--leading) * 2) var(--space-half);
    font-size: var(--scale-d4);
    border-top: var(--border) !important;
    color: var(--color-muted);
    text-transform: uppercase;
    letter-spacing: 0.05em;
    transition: all var(--transition);
  }

  .std-gate-mode {
    font-weight: var(--font-weight-bold);
  }

  .std-gate-user {
    color: var(--color-accent);
    font-family: var(--font-interface);
  }

  .std-gate-hints {
    display: flex;
    gap: var(--space);
  }

  /* Mobile: Bottom Sheet */
  @media (max-width: 640px) {
    .std-gate-overlay {
      align-items: flex-start;
      padding-top: var(--space-2);
    }

    .std-gate {
      /* Mobile width variants */

      margin-inline: var(--leading);

      .std-gate.compact {
        max-width: 90vw;
      }
      .std-gate.wide {
        max-width: 95vw;
      }
      .std-gate.full {
        max-width: 98vw;
      }

      /* Mobile height variants */
      .std-gate-body.tall {
        max-height: 70vh;
      }
      .std-gate-body.auto {
        max-height: 80vh;
      }
    }
  }
</style>
