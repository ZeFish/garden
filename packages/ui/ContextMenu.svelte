<script>
    import { setContext } from "svelte";

    /**
     * @typedef {Object} ContextMenuProps
     * @property {import('svelte').Snippet} children - The trigger element(s)
     * @property {import('svelte').Snippet} [content] - The menu content
     * @property {string} [class] - Optional class for the trigger wrapper
     */

    /** @type {ContextMenuProps} */
    let { children, content, class: className = "", ...props } = $props();

    let open = $state(false);
    let positioned = $state(false);
    let x = $state(0);
    let y = $state(0);
    let menuElement = $state();

    async function onContextMenu(e) {
        if (e.ctrlKey) return;
        e.preventDefault();

        let targetX = e.clientX;
        let targetY = e.clientY;

        x = targetX;
        y = targetY;
        open = true;
        positioned = false;

        // Use a microtask/timeout to wait for render then measure
        setTimeout(() => {
            if (!menuElement) return;

            const rect = menuElement.getBoundingClientRect();
            const viewportWidth = window.innerWidth;
            const viewportHeight = window.innerHeight;

            if (targetX + rect.width > viewportWidth) {
                targetX -= rect.width;
            }
            if (targetY + rect.height > viewportHeight) {
                targetY -= rect.height;
            }

            x = targetX;
            y = targetY;
            positioned = true;
        }, 0);
    }

    function close() {
        open = false;
        positioned = false;
    }

    setContext("context-menu", {
        get open() {
            return open;
        },
        close,
    });

    function handleWindowClick(e) {
        if (open && menuElement && !menuElement.contains(e.target)) {
            close();
        }
    }

    function handleWindowKeydown(e) {
        if (open && e.key === "Escape") {
            close();
        }
    }
</script>

<svelte:window
    onclick={handleWindowClick}
    onkeydown={handleWindowKeydown}
    onscroll={close}
/>

<div
    class="context-menu-trigger {className}"
    oncontextmenu={onContextMenu}
    role="presentation"
    {...props}
>
    {@render children?.()}
</div>

{#if open}
    <div
        bind:this={menuElement}
        class="context-menu-content"
        style:left="{x}px"
        style:top="{y}px"
        style:visibility={positioned ? "visible" : "hidden"}
        role="menu"
        tabindex="-1"
    >
        {@render content?.()}
    </div>
{/if}

<style>
    .context-menu-trigger {
        display: contents;
    }

    .context-menu-content {
        position: fixed;
        z-index: var(--z-dropdown);
        min-width: 12rem;
        padding: var(--space-d4);
        background: var(--color-background);
        border: var(--border);
        border-radius: var(--radius);
        box-shadow: var(--shadow-xl);
        display: flex;
        flex-direction: column;
        gap: 2px;
        animation: menu-in var(--duration-fast) var(--bezier);
        transform-origin: top left;
    }

    @keyframes menu-in {
        from {
            opacity: 0;
            transform: scale(0.95) translateY(-10px);
        }
        to {
            opacity: 1;
            transform: scale(1) translateY(0);
        }
    }

    :global(.context-menu-content > *) {
        flex-shrink: 0;
    }
</style>
