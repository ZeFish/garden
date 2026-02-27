<script>
  /**
   * @typedef {Object} ContextMenuLabelProps
   * @property {import('svelte').Snippet} [children] - Label content
   * @property {string} [label] - Label as a string
   */

  /** @type {ContextMenuLabelProps} */
  let { children, label } = $props();
</script>

<div class="context-menu-label">
  {#if children}
    {@render children()}
  {:else}
    {label}
  {/if}
</div>

<style>
  .context-menu-label {
    padding: var(--space-d4);
    font-family: var(--font-interface);
    font-size: var(--size-2xs);
    font-weight: var(--font-weight);
    color: var(--color-subtle);
    user-select: none;
  }
</style>
