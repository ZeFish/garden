<script>
  /**
   * @stnd/workshop — The Design Workshop
   *
   * Svelte 5 island: full-height side panel for live-editing
   * the seed-first color system, typography, and scale tokens.
   * Inspired by https://rsms.me/inter/lab/
   *
   * Loaded on demand by launcher.js (or mounted directly, as the Studio does).
   * Driven by commands (protocol.js) — there is no global instance to call.
   * Keyboard (owned by the launcher): ] cycle · ⇧⌘D debug. Esc closes (here).
   */
  import { onMount, setContext } from "svelte";
  import { fly } from "@stnd/ui/transitions.js";
  import { createWorkshopState } from "./state.svelte.js";
  import { injectStyles, removeStyles } from "./lib/styles.js";
  import { breakpointName } from "./lib/scale.js";
  import ThemePanel from "./panels/ThemePanel.svelte";
  import ColorsPanel from "./panels/ColorsPanel.svelte";
  import TypographyPanel from "./panels/TypographyPanel.svelte";
  import InfoPanel from "./panels/InfoPanel.svelte";

  const props = $props();
  const ws = createWorkshopState(props);
  setContext("workshop", ws);

  // The stylesheet comes with the panel: nothing is loaded for a page that never opens it.
  if (!ws.duplicate) injectStyles();

  onMount(() => {
    const stop = ws.start();
    return () => {
      stop?.();
      if (!ws.duplicate) removeStyles();
    };
  });
</script>

{#if !ws.duplicate}
<!-- ======================================================================
     TOP-RIGHT STICKY TRIGGER (Right Sidebar Minimized Mode)
     ====================================================================== -->
{#if ws.handlerVisible && ws.view === "dormant"}
<button
  type="button"
  class="item workshop-open-btn m-0"
  class:modified={ws.modCount > 0}
  aria-label="Open Design Workshop"
  title="Open Design Workshop ( ] )"
  onpointerenter={ws.hoverOpenWorkshop}
  onpointerleave={ws.requestCloseWorkshop}
  onclick={ws.openPinned}
>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="1.25em"
    height="1.25em"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path
      d="M7 10H6a4 4 0 0 1-4-4a1 1 0 0 1 1-1h4m0 0a1 1 0 0 1 1-1h13a1 1 0 0 1 1 1a7 7 0 0 1-7 7H8a1 1 0 0 1-1-1zm2 7v5m6-5v5M5 20a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1"
    />
  </svg>
  {#if ws.modCount > 0}
    <span class="workshop-mod-dot" title="{ws.modCount} active override(s)"></span>
  {/if}
</button>
{/if}

<!-- ======================================================================
     RIGHT SIDEBAR PANE
     ====================================================================== -->
{#if ws.view === "open"}
  <div
    bind:this={ws.sidebarEl}
    transition:fly={{
      x: 340,
      duration: ws.sidebarDuration,
      easing: ws.customEasing,
      opacity: false,
    }}
    class="panel workshop-sidebar no-rhythm mt-0"
    data-position="right"
    data-panel
    data-pinned={ws.pinned ? "" : undefined}
    role="dialog"
    tabindex="-1"
    aria-label="Design Workshop"
    onpointerenter={ws.cancelCloseWorkshop}
    onpointerleave={ws.requestCloseWorkshop}
  >
    <!-- ═══════════ HEADER ═══════════ -->
    <header class="panel-head">
      <div class="workshop-header-title">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="1.15em"
          height="1.15em"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="workshop-mark"
          aria-hidden="true"
        >
          <path
            d="M7 10H6a4 4 0 0 1-4-4a1 1 0 0 1 1-1h4m0 0a1 1 0 0 1 1-1h13a1 1 0 0 1 1 1a7 7 0 0 1-7 7H8a1 1 0 0 1-1-1zm2 7v5m6-5v5M5 20a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1"
          />
        </svg>
        <h2 class="panel-brand font-bold text-sm">stnd workshop</h2>
        {#if ws.version}<span class="workshop-version">v{ws.version}</span>{/if}
      </div>
      <div class="workshop-header-meta">
        <span class="badge ghost small text-subtle" title="Viewport Width">
          {ws.viewportW}px
        </span>
        <span class="badge ghost small text-subtle"
          >{breakpointName(ws.viewportW)}</span
        >
        <button
          class="smaller ghost"
          onclick={() => {
            const modes = ["auto", "light", "dark"];
            ws.userScheme = modes[(modes.indexOf(ws.userScheme) + 1) % modes.length];
          }}
          title="Toggle Theme (Auto / Light / Dark)"
        >
          {ws.userScheme === "auto" ? "auto" : ws.scheme}
        </button>

        <button
          class="smaller icon ghost"
          onclick={ws.togglePinned}
          aria-label={ws.pinned ? "Unpin Workshop (hover peek mode)" : "Pin Workshop open"}
          title={ws.pinned ? "Pinned open — click to switch to hover peek" : "Hover peek — click to pin open"}
        >
          {ws.pinned ? "●" : "○"}
        </button>
        <button
          class="smaller icon ghost"
          onclick={ws.collapseWorkshop}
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
        aria-selected={ws.activeTab === "colors"}
        onclick={() => ws.setTab("colors")}
        title="Couleur & Thème"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="1.15em" height="1.15em" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M128,24a104,104,0,0,0,0,208c14.28,0,24-11.72,24-24a24.16,24.16,0,0,0-5.71-15.42,2.83,2.83,0,0,1-.53-.78c-2.48-4.22-3.76-8.52-3.76-12.8,0-13.23,10.77-24,24-24h18a48.05,48.05,0,0,0,48-48C232,58.83,185.38,24,128,24Zm0,192c-48.52,0-88-39.48-88-88s39.48-88,88-88,88,32.24,88,72a32,32,0,0,1-32,32H166c-22.06,0-40,17.94-40,40,0,7.1,2.16,14.26,6.23,20.73a8.12,8.12,0,0,1,1.77,5.27C134,213.28,131.28,216,128,216Z"/></svg>
        <span>Couleur</span>
      </button>
      <button
        class="small"
        role="tab"
        aria-selected={ws.activeTab === "typography"}
        onclick={() => ws.setTab("typography")}
        title="Typographie & Échelle"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="1.15em" height="1.15em" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M208,56V88a8,8,0,0,1-16,0V64H136V192h24a8,8,0,0,1,0,16H96a8,8,0,0,1,0-16h24V64H64V88a8,8,0,0,1-16,0V56a8,8,0,0,1,8-8H200A8,8,0,0,1,208,56Z"/></svg>
        <span>Typo</span>
      </button>
      <button
        class="small"
        role="tab"
        aria-selected={ws.activeTab === "info"}
        onclick={() => ws.setTab("info")}
        title="Info, Débogage & Liens"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="1.15em" height="1.15em" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm16-40a8,8,0,0,1-8,8,16,16,0,0,1-16-16V128a8,8,0,0,1,0-16,16,16,0,0,1,16,16v40A8,8,0,0,1,144,176ZM112,84a12,12,0,1,1,12,12A12,12,0,0,1,112,84Z"/></svg>
        <span>Info</span>
      </button>
    </div>

    <!-- ═══════════ SCROLLABLE BODY ═══════════ -->
    <div class="panel-scroll workshop-body">
      {#if ws.activeTab === "colors"}
        <ThemePanel />
        <ColorsPanel />
      {:else if ws.activeTab === "typography"}
        <TypographyPanel />
      {:else if ws.activeTab === "info"}
        <InfoPanel />
      {/if}
    </div>

    <!-- ═══════════ FOOTER ═══════════ -->
    <footer class="panel-foot">
      <button class="small secondary" onclick={ws.resetAll}>
        Reset{ws.modCount > 0 ? ` (${ws.modCount})` : ""}
      </button>
      <button class="small primary" onclick={ws.copyCSS}>
        Copy CSS
      </button>
    </footer>
  </div>
{/if}
{/if}

