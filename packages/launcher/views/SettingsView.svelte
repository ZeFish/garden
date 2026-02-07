<script>
    import Icon from "@stnd/compo/ui/Icon.svelte";
    import { onMount, tick } from "svelte";

    let { setSize, close, back } = $props();

    // Mock Categories
    const categories = [
        { id: "general", label: "General", icon: "sliders" },
        { id: "account", label: "Account", icon: "user" },
        { id: "appearance", label: "Appearance", icon: "palette" },
        { id: "privacy", label: "Privacy", icon: "shield" },
        { id: "advanced", label: "Advanced", icon: "code" },
    ];

    let activeCategory = $state("general");

    // Expand on mount
    onMount(() => {
        setSize({ width: "wide", height: "tall" });
    });

    function selectCategory(id) {
        activeCategory = id;
    }
</script>

<div class="settings-view flex h-full">
    <!-- Sidebar -->
    <div class="sidebar flex-col border-right bg-subtle p-leading">
        <div class="sidebar-header mb-leading">
            <h3 class="text-subtle uppercase text-small tracking-wider">
                Settings
            </h3>
        </div>

        <nav class="sidebar-nav flex-col gap-half">
            {#each categories as cat}
                <button
                    class="sidebar-item btn-ghost flex items-center gap p-half radius-small text-left"
                    class:active={activeCategory === cat.id}
                    onclick={() => selectCategory(cat.id)}
                >
                    <Icon icon={cat.icon} />
                    <span>{cat.label}</span>
                </button>
            {/each}
        </nav>

        <div class="mt-auto pt-leading border-top">
            <button
                class="btn-ghost flex items-center gap p-half radius-small text-subtle w-full"
                onclick={back}
            >
                <Icon icon="arrow-left" />
                <span>Back to Search</span>
            </button>
        </div>
    </div>

    <!-- Content -->
    <div class="content flex-1 p-double overflow-y-auto">
        {#if activeCategory === "general"}
            <header class="mb-double pb-leading border-bottom">
                <h2 class="text-large">General Settings</h2>
                <p class="text-subtle">Manage your workspace preferences.</p>
            </header>

            <div class="setting-group mb-double">
                <div
                    class="form-row flex items-center justify-between mb-leading"
                >
                    <div>
                        <div class="font-bold">Startup view</div>
                        <div class="text-subtle text-small">
                            Choose what to see when you launch.
                        </div>
                    </div>
                    <select class="select-input">
                        <option>Dashboard</option>
                        <option>Last Opened</option>
                        <option>Blank Page</option>
                    </select>
                </div>

                <div
                    class="form-row flex items-center justify-between mb-leading"
                >
                    <div>
                        <div class="font-bold">Compact Mode</div>
                        <div class="text-subtle text-small">
                            Reduce interface density.
                        </div>
                    </div>
                    <label class="switch">
                        <input type="checkbox" checked />
                        <span class="slider round"></span>
                    </label>
                </div>
            </div>
        {:else if activeCategory === "appearance"}
            <header class="mb-double pb-leading border-bottom">
                <h2 class="text-large">Appearance</h2>
                <p class="text-subtle">Customize the look and feel.</p>
            </header>

            <div class="setting-group">
                <div class="form-row mb-leading">
                    <div class="font-bold mb-half">Theme</div>
                    <div class="grid cols-3 gap">
                        <button class="theme-card active">System</button>
                        <button class="theme-card">Light</button>
                        <button class="theme-card">Dark</button>
                    </div>
                </div>
            </div>
        {:else}
            <div class="empty-state flex-center h-full text-subtle flex-col">
                <div class="mb icon-large"><Icon icon="cone" /></div>
                <div>This section is under construction.</div>
            </div>
        {/if}
    </div>
</div>

<style>
    .settings-view {
        background: var(--color-background);
        /* Ensure it fills the 'tall' container */
        min-height: 100%;
    }

    .sidebar {
        width: 200px;
        flex-shrink: 0;
    }

    .sidebar-item {
        color: var(--color-muted);
        transition: all 0.2s;
    }

    .sidebar-item:hover {
        background: var(--color-background-hover);
        color: var(--color-foreground);
    }

    .sidebar-item.active {
        background: var(--color-accent);
        color: #fff;
    }

    /* Mock Form Elements */
    .select-input {
        padding: 0.5rem;
        border-radius: var(--radius);
        border: 1px solid var(--color-border);
        background: var(--color-background);
        color: var(--color-foreground);
    }

    .theme-card {
        padding: 1rem;
        border: 1px solid var(--color-border);
        border-radius: var(--radius);
        background: var(--color-background-subtle);
        cursor: pointer;
    }

    .theme-card.active {
        border-color: var(--color-accent);
        color: var(--color-accent);
        background: var(--color-background);
    }

    /* Switch Toggle */
    .switch {
        position: relative;
        display: inline-block;
        width: 40px;
        height: 24px;
    }
    .switch input {
        opacity: 0;
        width: 0;
        height: 0;
    }
    .slider {
        position: absolute;
        cursor: pointer;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background-color: var(--color-border);
        transition: 0.4s;
        border-radius: 24px;
    }
    .slider:before {
        position: absolute;
        content: "";
        height: 16px;
        width: 16px;
        left: 4px;
        bottom: 4px;
        background-color: white;
        transition: 0.4s;
        border-radius: 50%;
    }
    input:checked + .slider {
        background-color: var(--color-accent);
    }
    input:checked + .slider:before {
        transform: translateX(16px);
    }

    .icon-large {
        font-size: 2rem;
    }

    /* Utilities often present in global but mocked here for standalone */
    .flex-center {
        display: flex;
        align-items: center;
        justify-content: center;
    }
    .text-large {
        font-size: var(--scale-1);
        font-weight: bold;
    }
</style>
