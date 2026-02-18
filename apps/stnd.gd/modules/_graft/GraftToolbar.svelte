<script lang="ts">
  import { onMount } from "svelte";
  import { modules as folios } from "virtual:stnd/modules-metadata";
  import { isModuleAllowed } from "@modules/core/models/plugin-utils";
  import { visitorStore } from "@modules/core/models/Visitor";
  import Icon from "@stnd/ui/Icon.svelte";

  /**
   * THE GRAFT TOOLBAR (Layer 4) - Svelte 5 Edition
   * Listens for text selection and offers Spore actions.
   */

  let selection = $state<string | null>(null);
  let coords = $state({ x: 0, y: 0 });
  let activeFolios = $state<any[]>([]);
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

    // 2. Ask the Folios: "Who wants this text?"
    // Filter folios using standard permission check and graft capability
    const graftFolios = folios
      .filter((s) => isModuleAllowed(s, visitor || {}))
      .filter((s) => s.graft && (!s.graft.filter || s.graft.filter(text)))
      .map((s) => ({ ...s.graft, id: s.id }));

    if (graftFolios.length === 0) {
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
      activeFolios = graftFolios;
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
    {#each activeFolios as folio (folio.id)}
      <button
        class="graft-button"
        onclick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          folio.action(selection);
          selection = null;
          window.getSelection()?.removeAllRanges();
        }}
      >
        {#if folio.icon}
          <Icon icon={folio.icon} class="graft-icon" />
        {/if}
        <span class="graft-label">{folio.label}</span>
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
    backdrop-filter: var(--filter-blur);
    border: var(--border);
    padding: var(--space-d2);
    display: flex;
    gap: var(--space-d2);
    box-shadow: var(--shadow-lg);
    border-radius: var(--radius);
    animation: scaleIn 0.15s ease-out;
  }

  .graft-button {
    cursor: pointer;
    background: transparent;
    border: none;
    font-family: var(--font-text);
    font-size: var(--size-sm);
    padding: var(--space-d3) var(--space-d2);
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
    font-size: 1.1rem;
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
