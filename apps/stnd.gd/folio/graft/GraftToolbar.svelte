<script lang="ts">
  import { onMount } from "svelte";
  import { modules as plugins } from "virtual:stnd/plugins";
  import { isPluginAllowed } from "@folio/spine/models/plugin-utils";
  import { visitorStore } from "@folio/spine/models/Visitor";
  import Icon from "@stnd/compo/ui/Icon.svelte";

  /**
   * THE GRAFT TOOLBAR (Layer 4) - Svelte 5 Edition
   * Listens for text selection and offers Spore actions.
   */

  let selection = $state<string | null>(null);
  let coords = $state({ x: 0, y: 0 });
  let activePlugins = $state<any[]>([]);
  let visitor = $state(visitorStore.get());

  const handleSelect = () => {
    // 1. Get Selection
    const activeSelection = window.getSelection();
    if (!activeSelection || activeSelection.isCollapsed) {
      selection = null;
      return;
    }

    const text = activeSelection.toString().trim();
    if (!text) {
      selection = null;
      return;
    }

    // 2. Ask the Plugins: "Who wants this text?"
    // Filter plugins using standard permission check and graft capability
    const graftPlugins = plugins
      .filter((s) => isPluginAllowed(s, visitor || {}))
      .filter((s) => s.graft && (!s.graft.filter || s.graft.filter(text)))
      .map((s) => ({ ...s.graft, id: s.id }));

    if (graftPlugins.length === 0) {
      selection = null;
      return;
    }

    // 3. Position the toolbar
    try {
      const range = activeSelection.getRangeAt(0);
      const rect = range.getBoundingClientRect();

      // Center above selection, account for scroll
      coords = {
        x: rect.left + rect.width / 2 + window.scrollX,
        y: rect.top + window.scrollY - 10,
      };

      selection = text;
      activePlugins = graftPlugins;
    } catch (e) {
      selection = null;
    }
  };

  onMount(() => {
    const unsubscribe = visitorStore.subscribe((value) => {
      visitor = value;
    });

    document.addEventListener("selectionchange", handleSelect);
    document.addEventListener("mouseup", handleSelect);

    return () => {
      unsubscribe();
      document.removeEventListener("selectionchange", handleSelect);
      document.removeEventListener("mouseup", handleSelect);
    };
  });
</script>

{#if selection}
  <div
    class="standard-graft-toolbar"
    style="top: {coords.y}px; left: {coords.x}px;"
  >
    {#each activePlugins as plugin (plugin.id)}
      <button
        class="graft-button"
        onclick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          plugin.action(selection);
          selection = null;
          window.getSelection()?.removeAllRanges();
        }}
      >
        {#if plugin.icon}
          <Icon icon={plugin.icon} class="graft-icon" />
        {/if}
        <span class="graft-label">{plugin.label}</span>
      </button>
    {/each}
  </div>
{/if}

<style>
  .standard-graft-toolbar {
    position: absolute;
    transform: translate(-50%, -100%);
    z-index: var(--z-popover);
    background: var(--color-surface);
    backdrop-filter: var(--blur);
    border: var(--border);
    padding: var(--space-d2);
    display: flex;
    gap: var(--space-d2);
    box-shadow: var(--shadow-l);
    border-radius: var(--radius);
    animation: scaleIn 0.15s ease-out;
  }

  .graft-button {
    cursor: pointer;
    background: transparent;
    border: none;
    font-family: var(--font-text);
    font-size: var(--scale-d2);
    padding: var(--space-d3) var(--space-half);
    display: flex;
    align-items: center;
    gap: var(--space-d4);
    border-radius: calc(var(--radius) / 2);
    color: var(--color-foreground);
    transition: background var(--transition);
    white-space: nowrap;
  }

  .graft-button:hover {
    background: var(--color-background-hover);
    color: var(--color-accent);
  }

  :global(.graft-icon) {
    font-size: 1.1em;
  }

  @keyframes scaleIn {
    from {
      opacity: 0;
      transform: translate(-50%, -90%) scale(0.95);
    }
    to {
      opacity: 1;
      transform: translate(-50%, -100%) scale(1);
    }
  }
</style>
