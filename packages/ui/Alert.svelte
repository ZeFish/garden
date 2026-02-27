<script>
  /**
   * @stnd/ui/Alert.svelte
   * Standard UI Alert — inline notification banner.
   *
   * Wraps the global `.alert` CSS class. Use the `class` prop to apply
   * semantic color variants: "success" | "warning" | "error" | "info"
   *
   * @example
   *   <Alert>Basic message</Alert>
   *   <Alert class="success" icon="✓" title="Saved">Changes saved.</Alert>
   *   <Alert class="error" icon="✕" title="Failed">Something went wrong.</Alert>
   */
  let {
    icon,
    title,
    class: className = "",
    style = "",
    children,
  } = $props();
</script>

<div class={["alert", icon && "has-icon", className].filter(Boolean).join(" ")} {style}>
  {#if icon}
    <span class="alert-icon">{icon}</span>
  {/if}
  <div class="alert-body">
    {#if title}<strong class="alert-title">{title}</strong>{/if}
    {@render children?.()}
  </div>
</div>

<style>
  .has-icon {
    display: flex;
    gap: var(--space-trim, 0.5em);
    align-items: flex-start;
  }

  .alert-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: var(--size-sm, 0.875rem);
    flex-shrink: 0;
    padding-block-start: 0.15em;
  }

  .alert-body {
    display: flex;
    flex-direction: column;
    gap: 0;
  }

  .alert-title {
    font-size: var(--size-sm, 0.875rem);
    display: block;
  }
</style>
