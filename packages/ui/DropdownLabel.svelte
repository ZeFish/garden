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
    padding: var(--space-half) var(--space-half) var(--space-d2);
    font-size: var(--size-xs);
    font-weight: 500;
    color: var(--color-muted);
    user-select: none;
  }
</style>
