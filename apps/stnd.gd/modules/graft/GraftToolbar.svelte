<script lang="ts">
  import { onMount } from "svelte";
  import { modules as modulesMetadata } from "virtual:stnd/modules-metadata";
  import { extensions } from "virtual:stnd/components";
  import { isModuleAllowed } from "@modules/core/models/plugin-utils";
  import { userStore } from "@modules/core/models/User";
  import Icon from "@stnd/icon/Icon.svelte";

  /**
   * THE GRAFT TOOLBAR (Layer 4) - Svelte 5 Edition
   * Listens for text selection and offers Spore actions.
   */

  let selection = $state<string | null>(null);
  let coords = $state({ x: 0, y: 0 });
  let activeModules = $state<any[]>([]);
  let user = $state(userStore.get());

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

    // 1b. Restrict toolbar strictly to note reading context (.prose.note / main.note)
    const range = activeSelection.getRangeAt(0);
    const container =
      range.commonAncestorContainer instanceof HTMLElement
        ? range.commonAncestorContainer
        : range.commonAncestorContainer.parentElement;

    if (!container || !container.closest("main.note, article.note, .prose.note")) {
      selection = null;
      return;
    }

    // 2. Ask the Graft Actions: "Who wants this text?"
    // Filter modules using standard permission check and graft capability
    const graftActions = extensions["graft:action"] || [];
    const graftModules = graftActions
      .map((entry) => {
        const moduleMeta = modulesMetadata.find((m) => m.id === entry.moduleId) || {};
        return { entry, moduleMeta };
      })
      .filter(({ moduleMeta }) => isModuleAllowed(moduleMeta, user || {}))
      .filter(({ entry }) => {
        const handler = entry.action?.default || entry.action;
        return handler && (!handler.filter || handler.filter(text));
      })
      .map(({ entry }) => {
        const handler = entry.action?.default || entry.action;
        return {
          id: entry.moduleId,
          label: entry.meta?.label || "Quote",
          icon: entry.meta?.icon,
          action: handler.action || handler,
        };
      });

    if (graftModules.length === 0) {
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
      activeModules = graftModules;
    } catch (e) {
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
    class="standard-graft-toolbar"
    style="top: {coords.y}px; left: {coords.x}px;"
  >
    {#each activeModules as module (module.id)}
      <button type="button"
        class="graft-button"
        onclick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          module.action(selection);
          selection = null;
          window.getSelection()?.removeAllRanges();
        }}
      >
        {#if module.icon}
          <Icon icon={module.icon} class="graft-icon" />
        {/if}
        <span class="graft-label">{module.label}</span>
      </button>
    {/each}
  </div>
{/if}

<style>
  .standard-graft-toolbar {
    position: absolute;
    transform: translate(-50%, -100%);
    z-index: var(--z-dropdown);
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
    font-size: var(--scale-d2);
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
    background: var(--color-surface);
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
