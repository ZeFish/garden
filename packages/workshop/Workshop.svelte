<script>
  /**
   * @component Workshop
   * @description The Design Workshop: a full-height side panel for editing, live, the seed-
   * first colour system, the typography and the scale tokens, after Inter's lab.
   * It is a Svelte island loaded on demand by the launcher (or mounted directly,
   * as the Studio does) and driven by commands (`protocol.js`): there is no global
   * instance to call. The launcher owns its keys (`]` to cycle, shift-command-D
   * for debug); Escape closes it here.
   */
    import { onMount, setContext } from "svelte";
  import { fly } from "@stnd/ui/transitions.js";
  import { createWorkshopState } from "./state.svelte.js";
  import { injectStyles, removeStyles } from "./lib/styles.js";
  import ColorsPanel from "./panels/ColorsPanel.svelte";
  import TypographyPanel from "./panels/TypographyPanel.svelte";
  import InfoPanel from "./panels/InfoPanel.svelte";
  import LayoutPanel from "./panels/LayoutPanel.svelte";
  import Glyph from "./panels/Glyph.svelte";

  const TABS = [
    { id: "info", label: "Info", title: "Theme, page info, debug & docs", glyph: "info" },
    { id: "typography", label: "Typography", title: "Typography & scale", glyph: "type" },
    { id: "layout", label: "Layout", title: "Page, shape & motion", glyph: "layout" },
    { id: "colors", label: "Color", title: "Scheme, contrast, colors & palette", glyph: "palette" },
  ];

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
  <!-- The closed state: one small button, top right. -->
  {#if ws.handlerVisible && ws.view === "dormant"}
    <button
      type="button"
      class="icon ghost workshop-trigger"
      class:modified={ws.modCount > 0}
      aria-label="Open Design Workshop"
      title="Open Design Workshop ( ] )"
      onpointerenter={ws.hoverOpenWorkshop}
      onpointerleave={ws.requestCloseWorkshop}
      onclick={ws.openPinned}
    >
      <Glyph name="anvil" size="1.25em" />
      {#if ws.modCount > 0}<span class="workshop-dot" title="{ws.modCount} active override(s)"></span>{/if}
    </button>
  {/if}

  <!-- The open state: the framework's own panel, docked right. -->
  {#if ws.view === "open"}
    <div
      bind:this={ws.sidebarEl}
      transition:fly={{ x: 340, duration: ws.sidebarDuration, easing: ws.customEasing, opacity: false }}
      class="panel workshop no-rhythm"
      data-position="right"
      data-panel
      data-pinned={ws.pinned ? "" : undefined}
      role="dialog"
      tabindex="-1"
      aria-label="Design Workshop"
      onpointerenter={ws.cancelCloseWorkshop}
      onpointerleave={ws.requestCloseWorkshop}
    >
      <header class="panel-head">
        <span class="panel-brand font-monospace text-sm text-muted">
          stnd workshop{#if ws.version}&nbsp;v{ws.version}{/if}{#if ws.comparing}&nbsp;· original{/if}
        </span>
        <button type="button"
          class="small icon ghost"
          onclick={ws.togglePinned}
          aria-label={ws.pinned ? "Unpin Workshop (hover peek mode)" : "Pin Workshop open"}
          title={ws.pinned ? "Pinned open — click to switch to hover peek" : "Hover peek — click to pin open"}
        >
          {ws.pinned ? "●" : "○"}
        </button>
        <button type="button" class="small icon ghost" onclick={ws.collapseWorkshop} aria-label="Collapse Workshop" title="Collapse Workshop ( ] )">
          ✕
        </button>
      </header>

      <!-- Icon-only tabs, as in Reveal's develop panel: the framework's .btn-group. -->
      <div class="btn-group" role="tablist" aria-label="Workshop sections">
        {#each TABS as tab (tab.id)}
          <button type="button"
            class="small"
            role="tab"
            aria-selected={ws.activeTab === tab.id}
            aria-label={tab.label}
            title={tab.title}
            onclick={() => ws.setTab(tab.id)}
          >
            <Glyph name={tab.glyph} size="1.3em" />
          </button>
        {/each}
      </div>

      <div class="panel-scroll workshop-body">
        {#if ws.activeTab === "info"}
          <InfoPanel />
        {:else if ws.activeTab === "typography"}
          <TypographyPanel />
        {:else if ws.activeTab === "layout"}
          <LayoutPanel />
        {:else if ws.activeTab === "colors"}
          <ColorsPanel />
        {/if}
      </div>

      <footer class="workshop-foot">
        <!-- Hold to see the page as it was; let go to get your changes back. -->
        <button type="button"
          class="small"
          aria-pressed={ws.comparing}
          disabled={!ws.canCompare}
          title="Hold to see the page without your changes ( [ )"
          onpointerdown={ws.startCompare}
          onpointerup={ws.endCompare}
          onpointerleave={ws.endCompare}
          onpointercancel={ws.endCompare}
          onkeydown={(e) => (e.key === " " || e.key === "Enter") && !e.repeat && ws.startCompare()}
          onkeyup={(e) => (e.key === " " || e.key === "Enter") && ws.endCompare()}
        >
          Before
        </button>
        <button type="button" class="small secondary" onclick={ws.resetAll}>Reset{ws.modCount > 0 ? ` (${ws.modCount})` : ""}</button>
        <div class="btn-group" role="group" aria-label="Copy your changes">
          <button type="button" class="small" onclick={ws.copyCSS} title="Copy as a CSS :root block">CSS</button>
          <button type="button" class="small" onclick={ws.copyFrontmatter} title="Copy as a note's frontmatter">Frontmatter</button>
        </div>
      </footer>
    </div>
  {/if}
{/if}
