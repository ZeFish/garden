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
        padding: var(--space-d3) var(--space-half);
        font-size: var(--size-xs);
        font-weight: var(--font-weight-bold);
        color: var(--color-muted);
        user-select: none;
    }
</style>
