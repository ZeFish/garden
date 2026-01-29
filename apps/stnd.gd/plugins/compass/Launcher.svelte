<script>
  // Launcher.svelte - The renamed, standalone command launcher
  import Icon from "@landscape/stones/Icon.svelte";
  import {
    registry,
    getContextualCommands,
    searchNotes,
    computeMatches,
    execute as engineExecute,
  } from "./launcher";
  import { visitorStore } from "@garden/Visitor.ts";
  import { getIconName, ICONS } from "@landscape/stones/icons.js";
  import { useTranslations } from "../../src/i18n/utils.ts";
  import DynamicWelcomeView from "./views/DynamicWelcomeView.svelte";
  import { onMount } from "svelte";

  import { blurFade, scaleBlurFade } from "./transitions.js";
  import Loader from "@landscape/stones/Loader.svelte";
  import Log from "@stnd/log";

  const log = Log({ scope: "Launcher" });

  // --- CONFIGURATION ---
  const OPEN_ON_LOAD = false;
  const DEFAULT_VIEW = DynamicWelcomeView;

  // Props
  let { uiLang = "en" } = $props();

  // i18n
  let t = $derived(useTranslations(uiLang));

  // UI State
  let isOpen = $state(false);
  let query = $state("");
  let activeView = $state(null);
  let activeIndex = $state(0);
  let inputEl = $state();
  let showDefaultView = $state(true);
  let registryState = $state({ commands: [], views: {} });

  // Search state
  let searchResults = $state([]);
  let isSearching = $state(false);
  let debounceTimer;

  // User state
  let currentUser = $state(null);

  // View sizing
  let activeViewSize = $derived(
    activeView
      ? registryState.commands.find(
          (cmd) => cmd.type === "view" && cmd.component === activeView,
        )?.size || { width: "standard", height: "standard" }
      : { width: "standard", height: "standard" },
  );

  // Derived
  let isCommand = $derived(query.startsWith("::"));

  // Fetch search results for general queries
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

  // Matches computed from query and registry
  let matches = $derived(
    computeMatches(query, registryState.commands, searchResults, currentUser),
  );

  // Reset active index when matches change
  $effect(() => {
    matches;
    activeIndex = 0;
  });

  // Hide/show default view based on query
  $effect(() => {
    if (query.trim()) {
      showDefaultView = false;
      activeView = null;
    } else {
      showDefaultView = true;
    }
  });

  // Subscribe to visitor store
  onMount(() => {
    const unsubVisitor = visitorStore.subscribe((u) => {
      currentUser = u;
    });

    // Subscribe to registry
    const unsubscribeRegistry = registry.subscribe((state) => {
      registryState = state;
    });

    // Handle URL param ?launcher=...
    const urlParams = new URLSearchParams(window.location.search);
    const launcherParam = urlParams.get("launcher");

    if (launcherParam) {
      const checkAndOpen = () => {
        if (launcherParam === "true") {
          // ?launcher=true - open launcher default
          launcherToggle();
        } else if (launcherParam.startsWith("::")) {
          if (registryState.views[launcherParam]) {
            launcherView(launcherParam);
          } else {
            log.warn(
              `View "${launcherParam}" not found, opening default launcher`,
            );
            launcherToggle();
          }
        }
      };
      setTimeout(checkAndOpen, 100);
    }

    // Keyboard listener
    window.addEventListener("keydown", handleKey);

    // Toggle / open / execute event handlers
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

    // Data attributes (buttons with data-launcher-*)
    const dataAttributeHandler = (e) => {
      const viewTrigger = e.target.closest("[data-launcher-view]");
      const promptTrigger = e.target.closest("[data-launcher-prompt]");
      const toggleTrigger = e.target.closest("[data-launcher-toggle]");

      if (viewTrigger) {
        e.preventDefault();
        const trigger = viewTrigger.getAttribute("data-launcher-view");
        const item = registryState.commands.find((c) => c.trigger === trigger);
        if (item) {
          execute(item);
        } else {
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

    // Close on navigation (Astro view transitions)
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
      unsubscribeRegistry();
      unsubVisitor();
    };
  });

  // Prevent body scroll when open
  $effect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
  });

  // Toggle launcher open/closed
  function launcherToggle(initialQuery = "") {
    isOpen = !isOpen;
    if (isOpen) {
      reset();

      if (!initialQuery) {
        query = "";
        showDefaultView = true;
      } else {
        query = initialQuery;
        showDefaultView = false;
        activeView = null;
      }

      setTimeout(() => {
        if (inputEl) {
          inputEl.focus();
        }
      }, 10);
    } else {
      // closed
    }
  }

  // Open a specific view directly
  function launcherView(viewTrigger) {
    if (!isOpen) {
      isOpen = true;
      reset();
    }

    const viewComponent = registryState.views[viewTrigger];

    if (viewComponent) {
      activeView = viewComponent;
      query = "";
      showDefaultView = false;

      if (viewTrigger !== "::login") {
        setTimeout(() => {
          if (inputEl) inputEl.focus();
        }, 10);
      }
    } else {
      log.warn(`Launcher: View "${viewTrigger}" not found`);
      showDefaultView = true;
    }
  }

  // Reset
  function reset() {
    activeView = null;
    activeIndex = 0;
  }

  // Execute item (navigation/action)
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

  // Default view start typing integration
  function handleDefaultViewStartTyping(e) {
    const command = e.detail.command;
    query = command;
    showDefaultView = false;
    activeView = null;
  }

  // Keyboard navigation
  function handleKey(e) {
    if (!isOpen) return;

    if (e.key === "Escape") {
      if (activeView) {
        activeView = null;
        showDefaultView = false;
        activeView = null;
      } else {
        isOpen = false;
      }
      return;
    }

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
</script>

{#if isOpen}
  <div
    class="std-launcher-overlay"
    transition:blurFade={{ duration: 200, maxBlur: 8 }}
  >
    <div
      class="std-launcher-backdrop"
      role="button"
      tabindex="0"
      aria-label="Close launcher"
      onclick={() => launcherToggle()}
      onkeydown={(e) =>
        (e.key === "Enter" || e.key === " ") && launcherToggle()}
    ></div>

    <div
      class="std-launcher {activeViewSize.width}"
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
          bind:value={query}
          class="std-launcher-input"
          placeholder={t("gate.placeholder")}
          autocomplete="off"
          spellcheck="false"
        />
      </header>

      <!-- Body -->
      <div class="std-launcher-body {activeViewSize.height}">
        {#if showDefaultView && !activeView}
          {@const View = DEFAULT_VIEW}
          <div class="std-launcher-view" in:scaleBlurFade={{ duration: 400 }}>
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
          {@const Component = activeView}
          <div class="launcher-view-container">
            {#if Component}
              <Component {close} />
            {:else}
              <div class="error">Missing view component</div>
            {/if}
          </div>
        {:else if isSearching}
          <div class="std-launcher-empty">
            <Loader />
          </div>
        {:else if matches.length > 0}
          {#each matches as item, i}
            <button
              class="std-launcher-item"
              class:active={i === activeIndex}
              onclick={() => execute(item)}
              onmouseenter={() => handleMouseEnter(i)}
            >
              {#if item.icon}
                <span class="std-launcher-item-icon">
                  <Icon icon={getIconName(item.icon)} />
                </span>
              {:else}
                <span class="std-launcher-item-icon">
                  <Icon icon="ph:terminal-window" />
                </span>
              {/if}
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
                  data-astro-prefetch
                >
                  @{item.username}
                </a>
              {/if}
            </button>
          {/each}
        {:else}
          <div class="std-launcher-empty">No signals found in the garden.</div>
        {/if}
      </div>

      <!-- Footer -->
      <footer class="std-launcher-footer">
        <div>
          {#if currentUser && currentUser.id !== 1}
            <div class="std-launcher-user inline">
              <a
                href="/@{currentUser.username}"
                class="no-underline"
                data-astro-prefetch
              >
                {currentUser.email}
              </a>
            </div>
          {:else}
            <button
              class="no-underline smaller"
              onclick={() => launcherView("::login")}
            >
              {t("gate.login")}
            </button>
          {/if}
          <div class="std-launcher-mode smaller inline hidden">
            {activeView ? "SYSTEM VIEW" : "COMMAND MODE"}
          </div>
        </div>

        <div class="std-launcher-hints sm:hidden hidden">
          <span><kbd>↑</kbd> <kbd>↓</kbd> navigate</span>
          <span><kbd>esc</kbd> {activeView ? "back" : "close"}</span>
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
    padding-top: var(--launcher-top, 33vh);
    font-family: var(--font-interface, sans-serif);
  }

  .std-launcher-backdrop {
    position: absolute;
    inset: 0;
    background: var(--color-modal-background);
    backdrop-filter: var(--blur);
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

  input {
    overflow-y: visible;
  }

  /* Main Container */
  .std-launcher {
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
  .std-launcher-header {
    display: flex;
    align-items: center;
    padding: var(--leading) var(--space-half);
    border-bottom: var(--border);
    transition: all var(--transition);
  }

  .std-launcher-input {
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

  .std-launcher-input::selection {
    background: var(--color-accent);
    color: var(--color-on-accent);
  }

  /* Body */
  .std-launcher-body {
    min-height: auto;
    max-height: 60vh;
    overflow-y: auto;
    padding: var(--leading);
    transition: all var(--transition);
  }

  /* List Items */
  .std-launcher-item {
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
  .std-launcher-item + .std-launcher-item {
    margin-top: var(--trim);
  }

  .std-launcher-item-title {
    color: var(--color-muted);
    font-weight: var(--font-weight);
    font-size: var(--scale-d2);
    overflow-x: hidden;
    overflow-y: visible;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .std-launcher-item-desc {
    font-size: var(--scale-d3);
    color: var(--color-subtle);
    font-weight: var(--font-weight);
    text-align: right;
  }

  .std-launcher-item:hover,
  .std-launcher-item.active {
    background: var(--color-background-hover);
    border-left-color: var(--color-accent);
  }

  .std-launcher-item-content {
    flex: 1;
    min-width: 0;
  }

  .std-launcher-item-username {
    color: var(--color-accent);
    font-size: var(--scale-d3);
    text-decoration: none;
    white-space: nowrap;
    flex-shrink: 0;
    transition: opacity var(--transition);
  }

  .std-launcher-item-username:hover {
    opacity: 0.7;
  }

  .std-launcher-item-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    min-width: var(--space-half);
    color: var(--color-foreground);
    flex-shrink: 1;
  }

  .std-launcher-item.active .std-launcher-item-icon {
    opacity: 1;
    color: var(--color-accent);
  }

  .std-launcher-empty {
    padding: var(--space-2) 0;
    text-align: center;
    color: var(--color-subtle);
    font-style: italic;
    font-size: var(--scale-d2);
  }

  /* Footer */
  .std-launcher-footer {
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

  .std-launcher-mode {
    font-weight: var(--font-weight-bold);
  }

  .std-launcher-user {
    color: var(--color-accent);
    font-family: var(--font-interface);
  }

  .std-launcher-hints {
    display: flex;
    gap: var(--space);
  }

  /* Mobile: Bottom Sheet */
  @media (max-width: 640px) {
    .std-launcher-overlay {
      align-items: flex-start;
      padding-top: var(--launcher-mobile-top, var(--space-2));
    }

    .std-launcher {
      margin-inline: var(--leading);

      .std-launcher.compact {
        max-width: 90vw;
      }
      .std-launcher.wide {
        max-width: 95vw;
      }
      .std-launcher.full {
        max-width: 98vw;
      }

      .std-launcher-body.tall {
        max-height: 70vh;
      }
      .std-launcher-body.auto {
        max-height: 80vh;
      }
    }
  }
</style>
