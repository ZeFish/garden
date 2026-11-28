<script lang="ts">
  import { onMount } from "svelte";
  import { modules as modulesMetadata } from "virtual:stnd/modules-metadata";
  import { extensions } from "virtual:stnd/components";
  import { isModuleAllowed } from "@modules/core/models/plugin-utils";
  import { userStore } from "@modules/core/models/User";
  import Icon from "@stnd/icon/Icon.svelte";

  /**
   * SELECTION TOOLBAR - Svelte 5
   * Listens for text selection inside a note and offers registered `selection:action` buttons.
   */

  let selection = $state<string | null>(null);
  let coords = $state({ x: 0, y: 0 });
  let activeActions = $state<any[]>([]);
  let user = $state(userStore.get());

  const handleSelect = () => {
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

    // Restrict toolbar strictly to note reading context (.prose.note / main.note)
    const range = activeSelection.getRangeAt(0);
    const container =
      range.commonAncestorContainer instanceof HTMLElement
        ? range.commonAncestorContainer
        : range.commonAncestorContainer.parentElement;

    if (!container || !container.closest("main.note, article.note, .prose.note")) {
      selection = null;
      return;
    }

    // Collect actions from `selection:action` hook
    const registeredActions = extensions["selection:action"] || [];
    const matchingActions = registeredActions
      .map((entry, index) => {
        const moduleMeta =
          modulesMetadata.find((m) => m.id === entry.moduleId) || {};
        return { entry, moduleMeta, index };
      })
      .filter(({ moduleMeta }) => isModuleAllowed(moduleMeta, user || {}))
      .filter(({ entry }) => {
        const handler = entry.action?.default || entry.action;
        return handler && (!handler.filter || handler.filter(text));
      })
      .map(({ entry, index }) => {
        const handler = entry.action?.default || entry.action;
        const label = entry.meta?.label || "Quote";
        return {
          key: `${entry.moduleId}:${label}:${index}`,
          id: entry.moduleId,
          label,
          icon: entry.meta?.icon,
          action: handler.action || handler,
        };
      });

    if (matchingActions.length === 0) {
      selection = null;
      return;
    }

    try {
      const rect = range.getBoundingClientRect();

      coords = {
        x: rect.left + rect.width / 2 + window.scrollX,
        y: rect.top + window.scrollY - 10,
      };

      selection = text;
      activeActions = matchingActions;
    } catch {
      selection = null;
    }
  };

  onMount(() => {
    const unsubscribe = userStore.subscribe((value) => {
      user = value;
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
    class="stnd-selection-toolbar"
    style="top: {coords.y}px; left: {coords.x}px;"
  >
    {#each activeActions as item (item.key)}
      <button
        type="button"
        class="selection-btn"
        onclick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          item.action(selection);
          selection = null;
          window.getSelection()?.removeAllRanges();
        }}
      >
        {#if item.icon}
          <Icon icon={item.icon} class="selection-icon" />
        {/if}
        <span class="selection-label">{item.label}</span>
      </button>
    {/each}
  </div>
{/if}

<style>
  .stnd-selection-toolbar {
    position: absolute;
    transform: translate(-50%, -100%);
    z-index: var(--z-dropdown);
    background: var(--color-surface);
    backdrop-filter: var(--filter-blur);
    border: var(--border);
    padding: var(--space-d4);
    display: flex;
    gap: var(--space-d4);
    box-shadow: var(--shadow-lg);
    border-radius: var(--radius);
    animation: scaleIn 0.15s ease-out;
  }

  .selection-btn {
    cursor: pointer;
    background: transparent;
    border: none;
    box-shadow: none;
    font-family: var(--font-text);
    font-size: var(--scale-d2);
    padding: var(--space-d3) var(--space-d2);
    display: flex;
    align-items: center;
    gap: var(--space-d4);
    border-radius: calc(var(--radius) / 2);
    color: var(--color-foreground);
    transition:
      background-color var(--transition-fast),
      color var(--transition-fast);
    white-space: nowrap;
  }

  .selection-btn:hover {
    background: var(--color-surface-sunken);
    color: var(--color-accent);
  }

  :global(.selection-icon) {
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
