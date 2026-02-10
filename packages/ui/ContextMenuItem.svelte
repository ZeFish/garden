<script>
    import { getContext } from "svelte";
    import Icon from "./Icon.svelte";

    /**
     * @typedef {Object} ContextMenuItemProps
     * @property {import('svelte').Snippet} [children] - Item label
     * @property {string} [label] - Label as a string
     * @property {string} [icon] - Icon name
     * @property {string} [shortcut] - Shortcut text (e.g. ⌘C)
     * @property {boolean} [disabled] - Disabled state
     * @property {boolean} [destructive] - Destructive state
     * @property {() => void} [onclick] - Click handler
     */

    /** @type {ContextMenuItemProps} */
    let {
        children,
        label,
        icon,
        shortcut,
        disabled = false,
        destructive = false,
        onclick,
        ...props
    } = $props();

    const ctx = getContext("context-menu");

    function handleClick(e) {
        if (disabled) return;
        onclick?.(e);
        ctx?.close();
    }
</script>

<button
    type="button"
    class="context-menu-item"
    class:disabled
    class:destructive
    onclick={handleClick}
    role="menuitem"
    aria-disabled={disabled}
    {...props}
>
    {#if icon}
        <div class="item-icon">
            <Icon {icon} width="1rem" height="1rem" />
        </div>
    {/if}

    <span class="item-label">
        {#if children}
            {@render children()}
        {:else}
            {label}
        {/if}
    </span>

    {#if shortcut}
        <span class="item-shortcut">{shortcut}</span>
    {/if}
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

    .context-menu-item.destructive {
        color: var(--color-red);
    }

    .context-menu-item.destructive:hover:not(.disabled) {
        background: color-mix(in srgb, var(--color-red) 10%, transparent);
    }

    .item-icon {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 1rem;
        height: 1rem;
        color: var(--color-muted);
    }

    .context-menu-item:hover .item-icon {
        color: var(--color-foreground);
    }

    .item-label {
        flex: 1;
        white-space: nowrap;
    }

    .item-shortcut {
        font-size: var(--size-3xs);
        color: var(--color-muted);
        letter-spacing: 0.1em;
        padding-left: var(--space);
    }
</style>
