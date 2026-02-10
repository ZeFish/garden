<script>
    import { getContext } from "svelte";
    import Icon from "./Icon.svelte";

    /**
     * @typedef {Object} ContextMenuItemCheckboxProps
     * @property {import('svelte').Snippet} [children] - Item label
     * @property {string} [label] - Label as a string
     * @property {boolean} [checked] - Checked state
     * @property {boolean} [disabled] - Disabled state
     * @property {(checked: boolean) => void} [onCheckedChange] - Change handler
     */

    /** @type {ContextMenuItemCheckboxProps} */
    let {
        children,
        label,
        checked = $bindable(false),
        disabled = false,
        onCheckedChange,
        ...props
    } = $props();

    const ctx = getContext("context-menu");

    function handleClick(e) {
        if (disabled) return;
        checked = !checked;
        onCheckedChange?.(checked);
        // Usually checkboxes don't close the menu immediately in all implementations,
        // but for context menus they often do, or stay open if you use e.stopPropagation().
        // We'll follow the standard and close it unless the user prevents it.
        ctx?.close();
    }
</script>

<button
    type="button"
    class="context-menu-item"
    class:disabled
    onclick={handleClick}
    role="menuitemcheckbox"
    aria-checked={checked}
    aria-disabled={disabled}
    {...props}
>
    <div class="item-check">
        {#if checked}
            <Icon icon="ph:check" width="0.8rem" height="0.8rem" />
        {/if}
    </div>

    <span class="item-label">
        {#if children}
            {@render children()}
        {:else}
            {label}
        {/if}
    </span>
</button>

<style>
    .context-menu-item {
        all: unset;
        display: flex;
        align-items: center;
        gap: var(--size-xs);
        padding: var(--space-d3) var(--space-half);
        border-radius: calc(var(--radius) / 2);
        font-size: var(--size-sm);
        font-family: var(--font-interface);
        color: var(--color-foreground);
        cursor: pointer;
        user-select: none;
        transition: background var(--duration-fast) var(--bezier);
    }

    .context-menu-item:hover:not(.disabled) {
        background: var(--color-surface);
    }

    .context-menu-item.disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }

    .item-check {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 1rem;
        height: 1rem;
    }

    .item-label {
        flex: 1;
        white-space: nowrap;
    }
</style>
