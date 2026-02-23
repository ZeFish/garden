<script>
    import Avatar from "./Avatar.svelte";
    import Icon from "@stnd/ui/Icon.svelte";
    import { onMount } from "svelte";
    import { signOut } from "../client.js";

    let {
        user,
        children,
        onLogoutCallback = () => window.location.reload(),
    } = $props();

    let isOpen = $state(false);
    let container = $state(null);
    let hoverTimer;

    function handleMouseEnter() {
        clearTimeout(hoverTimer);
        isOpen = true;
    }

    function handleMouseLeave() {
        hoverTimer = setTimeout(() => {
            isOpen = false;
        }, 300);
    }

    onMount(() => {
        const handleOutside = (e) => {
            if (isOpen && container && !container.contains(e.target)) {
                isOpen = false;
            }
        };
        window.addEventListener("click", handleOutside);

        return () => {
            window.removeEventListener("click", handleOutside);
        };
    });

    function toggleMenu(e) {
        e.stopPropagation();
        isOpen = !isOpen;
    }

    async function handleLogout() {
        isOpen = false;
        await signOut({
            fetchOptions: {
                onSuccess: onLogoutCallback,
            },
        });
    }
</script>

{#if user}
    <div
        class="user-avatar-wrapper no-rhytm"
        bind:this={container}
        onmouseenter={handleMouseEnter}
        onmouseleave={handleMouseLeave}
        role="none"
    >
        <button
            class="user-avatar-trigger"
            onclick={toggleMenu}
            title={user.name || user.username || user.email}
            aria-expanded={isOpen}
            aria-haspopup="true"
        >
            <Avatar
                src={user.image}
                name={user.name || user.username}
                email={user.email}
                size="100%"
                border={false}
                shadow={false}
            />
        </button>

        {#if isOpen}
            <div class="user-dropdown">
                <div class="dropdown-header">
                    <span class="name"
                        >{user.name || user.username || "User"}</span
                    >
                    <span class="email">{user.email}</span>
                </div>

                <div class="dropdown-divider"></div>

                {@render children?.()}

                <button
                    class="dropdown-item"
                    data-launcher-view="::account-settings"
                    onclick={() => (isOpen = false)}
                >
                    <Icon icon="ph:gear-six" />
                    <span>Settings</span>
                </button>

                <button class="dropdown-item logout" onclick={handleLogout}>
                    <Icon icon="ph:sign-out" />
                    <span>Log Out</span>
                </button>
            </div>
        {/if}
    </div>
{/if}

<style>
    .user-avatar-wrapper {
        position: relative;
        display: flex;
        align-items: center;
    }

    .user-avatar-trigger {
        width: var(--space);
        height: var(--space);
        border-radius: 50%;
        position: relative;
        top: var(--space-d8);
        overflow: hidden;
        background: var(--color-background);
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: all var(--transition);
        box-shadow: var(--shadow-raised);
        padding: 0 !important;
        margin: 0;
    }

    .user-avatar-trigger:hover {
        transform: translateY(-1px);
        box-shadow: var(--shadow);
        border-color: var(--color-accent);
    }

    .user-avatar-trigger[aria-expanded="true"] {
        border-color: var(--color-accent);
        box-shadow: var(--shadow-glow);
    }

    .user-dropdown {
        position: absolute;
        top: calc(100% + var(--space-d2));
        font-family: var(--font-interface);
        font-size: var(--size-sm);
        right: 0;
        width: 200px;
        background: var(--color-background);
        border-radius: var(--radius);
        box-shadow: var(--shadow-lift), var(--shadow-raised);
        z-index: 1000;
        padding: var(--space-d2);
        display: flex;
        flex-direction: column;
        gap: var(--space-d4);
        animation: all var(--transition);
    }

    @keyframes slideDown {
        from {
            opacity: 0;
            transform: translateY(-10px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }

    .dropdown-header {
        display: flex;
        flex-direction: column;
        text-align: center;
    }

    .dropdown-header .name {
        font-weight: var(--font-weight-bold);
        font-size: var(--size-sm);
        color: var(--color-foreground);
        margin-top: var(--space-d8);
    }

    .dropdown-header .email {
        font-size: var(--size-2xs);
        color: var(--color-muted);
        margin-top: var(--space-d3);
    }

    :global(.dropdown-section) {
        display: flex;
        flex-direction: column;
        gap: var(--space-4);
    }

    :global(.section-title) {
        font-size: 10px;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        font-weight: 800;
        color: var(--color-muted);
        padding: 4px var(--space);
        opacity: 0.7;
    }

    :global(.truncate) {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        text-transform: capitalize;
    }

    .dropdown-divider,
    :global(.dropdown-divider) {
        height: 1px;
        background: var(--color-border);
        margin: var(--space-half) 0;
    }
</style>
