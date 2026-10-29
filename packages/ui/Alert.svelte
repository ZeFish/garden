<script>
  /**
   * @component Alert
   * @description Inline notification banner. Wraps the global `.alert` CSS
   * class — use the `class` prop for semantic color variants.
   *
   * @property {string} [class] - Semantic intent: "success" | "warning" | "error" | "info". Defaults to accent color.
   * @property {string} [title] - Optional bold title.
   * @property {string} [icon] - Optional string icon (e.g. "✓", "⚠").
   * @property {string} [style] - Extra inline style.
   * @property {"alert" | "status"} [role] - What a screen reader does with it: `alert` interrupts, `status` waits its turn. Defaults to `alert` for "error" and "warning", `status` otherwise.
   * @property {import('svelte').Snippet} [children] - Banner content.
   *
   * @example svelte
   * <Alert>Basic message</Alert>
   * <Alert class="success" icon="✓" title="Saved">Changes saved.</Alert>
   * <Alert class="error" icon="✕" title="Failed">Something went wrong.</Alert>
   */
  let {
    icon = "",
    title = "",
    class: className = "",
    style = "",
    role = undefined,
    children,
  } = $props();

  const live = $derived(role ?? (/\b(error|warning)\b/.test(className) ? "alert" : "status"));
</script>

<div class={["alert", icon && "has-icon", className].filter(Boolean).join(" ")} role={live} {style}>
  {#if icon}
    <span class="alert-icon" aria-hidden="true">{icon}</span>
  {/if}
  <div class="alert-body">
    {#if title}<strong class="alert-title">{title}</strong>{/if}
    {@render children?.()}
  </div>
</div>

<style>
  .has-icon {
    display: flex;
    gap: var(--space-d2);
    align-items: flex-start;
  }

  .alert-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: var(--scale-d2, 0.875rem);
    flex-shrink: 0;
    padding-block-start: 0.15em;
  }

  .alert-body {
    display: flex;
    flex-direction: column;
    gap: 0;
  }

  .alert-title {
    font-size: var(--scale-d2, 0.875rem);
    display: block;
  }
</style>
