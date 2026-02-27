<script>
  let { children, label, ...props } = $props();
</script>

<div class="std-dropdown-label" {...props}>
  {#if children}
    {@render children()}
  {:else}
    {label}
  {/if}
</div>

<style>
  .std-dropdown-label {
    padding: var(--space-d4);
    font-size: var(--size-2xs);
    font-weight: var(--font-weight);
    color: var(--color-subtle);
    font-family: var(--font-interface);
    user-select: none;
  }
</style>
