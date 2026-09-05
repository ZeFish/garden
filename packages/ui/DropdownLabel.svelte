<script>
  /**
   * @component DropdownLabel
   * @description A non-interactive heading row inside a `<Dropdown>`, used
   * to group related items.
   *
   * @property {import('svelte').Snippet} [children] - Label content
   * @property {string} [label] - Label as a string, if not using the children snippet
   */
  let { children, label, ...props } = $props();
</script>

<div class="std-menu-label" {...props}>
  {#if children}
    {@render children()}
  {:else}
    {label}
  {/if}
</div>
