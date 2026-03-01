<script>
  let { children, label, ...props } = $props();
</script>

<div class="std-menu-label" {...props}>
  {#if children}
    {@render children()}
  {:else}
    {label}
  {/if}
</div>
