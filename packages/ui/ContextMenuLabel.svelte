<script>
  /**
   * @component ContextMenuLabel
   * @description A non-interactive heading row inside a `<ContextMenu>`,
   * used to group related items.
   */

  /**
   * @typedef {Object} ContextMenuLabelProps
   * @property {import('svelte').Snippet} [children] - Label content
   * @property {string} [label] - Label as a string
   */

  /** @type {ContextMenuLabelProps} */
  let { children, label } = $props();
</script>

<div class="std-menu-label">
  {#if children}
    {@render children()}
  {:else}
    {label}
  {/if}
</div>
