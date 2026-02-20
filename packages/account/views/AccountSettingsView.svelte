<script>
    import Icon from "@stnd/ui/Icon.svelte";
    import Avatar from "../ui/Avatar.svelte";
    import { userStore } from "../models/User";
    import { signOut } from "../client";

    let { setSize, close, back } = $props();

    // The userStore is now directly available and its value can be accessed with $userStore
    // No need for a separate 'user' variable if using $userStore directly in the template.

    // Categories
    const categories = [
        { id: "profile", label: "Profile", icon: "ph:user-circle" },
        { id: "security", label: "Security", icon: "ph:shield-check" },
        { id: "access", label: "Access Rights", icon: "ph:key" },
        { id: "appearance", label: "Appearance", icon: "ph:palette" },
    ];

    let activeCategory = $state("profile");

    const handleSignOut = async () => {
        await signOut({
            fetchOptions: {
                onSuccess: () => {
                    window.location.href = "/";
                },
            },
        });
    };
</script>

<div class="account-settings">
    <!-- Sidebar -->
    <aside class="sidebar">
        <div class="user-summary">
            <Avatar
                src={$userStore?.image}
                name={$userStore?.name}
                email={$userStore?.email}
                size="3.5rem"
            />
            <div class="user-info">
                <h3>{$userStore?.name || "User"}</h3>
                <p>{$userStore?.email}</p>
            </div>
        </div>

        <nav class="nav-list">
            {#each categories as cat}
                <button
                    class="nav-item"
                    class:active={activeCategory === cat.id}
                    onclick={() => (activeCategory = cat.id)}
                >
                    <Icon icon={cat.icon} />
                    <span>{cat.label}</span>
                </button>
            {/each}
        </nav>

        <div class="sidebar-footer">
            <button class="nav-item logout" onclick={handleSignOut}>
                <Icon icon="ph:sign-out" />
                <span>Log Out</span>
            </button>
        </div>
    </aside>

    <!-- Main Content -->
    <main class="content-area">
        {#if activeCategory === "profile"}
            <section class="section">
                <h2>Profile Details</h2>
                <div class="field-group">
                    <label for="profile-name">Display Name</label>
                    <input
                        id="profile-name"
                        type="text"
                        value={$userStore?.name || ""}
                        disabled
                    />
                </div>
                <div class="field-group">
                    <label for="profile-email">Email Address</label>
                    <input
                        id="profile-email"
                        type="email"
                        value={$userStore?.email || ""}
                        disabled
                    />
                </div>
                <p class="hint">
                    Information is derived from your login provider.
                </p>
            </section>
        {:else if activeCategory === "security"}
            <section class="section">
                <h2>Security</h2>
                <div class="action-row">
                    <div class="text">
                        <h3>Passkeys</h3>
                        <p>Manage your biometric login methods.</p>
                    </div>
                    <button class="stnd-btn secondary">Manage</button>
                </div>
            </section>
        {:else if activeCategory === "access"}
            <section class="section">
                <h2>Your Access</h2>
                <p>Active subscriptions and formation access.</p>
                <div class="access-list">
                    {#if Object.keys($userStore?.access_rights || {}).length > 0}
                        <!-- Map through access rights if available -->
                        {#each Object.entries($userStore.access_rights) as [key, val]}
                            <div class="access-item">
                                <Icon icon="ph:check-circle" />
                                <span>{key}</span>
                            </div>
                        {/each}
                    {:else}
                        <div class="empty-state">
                            No active formation access.
                        </div>
                    {/if}
                </div>
            </section>
        {:else if activeCategory === "appearance"}
            <section class="section">
                <h2>Appearance</h2>
                <div class="field-group">
                    <div class="field-label">Theme Preference</div>
                    <div class="segmented-control">
                        <button class="active">Light</button>
                        <button>Dark</button>
                        <button>System</button>
                    </div>
                </div>
            </section>
        {/if}
    </main>
</div>

<style>
    .account-settings {
        display: flex;
        height: 100%;
        background: var(--color-background);
        font-family: var(--font-interface);
    }

    .sidebar {
        width: 200px;
        border-right: 1px solid var(--color-border);
        display: flex;
        flex-direction: column;
        padding: var(--space);
        background: color-mix(
            in oklch,
            var(--color-foreground) 2%,
            var(--color-background)
        );
    }

    .user-summary {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: var(--space-half);
        text-align: center;
        padding-bottom: var(--space);
        border-bottom: 1px solid var(--color-border);
        margin-bottom: var(--space);
    }

    .user-info h3 {
        font-size: var(--size-sm);
        margin: 0;
        color: var(--color-foreground);
    }

    .user-info p {
        font-size: var(--size-xs);
        color: var(--color-muted);
        margin: 0;
    }

    .nav-list {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 2px;
    }

    .nav-item {
        display: flex;
        align-items: center;
        gap: var(--space-half);
        padding: var(--space-half);
        border-radius: var(--radius-sm);
        background: transparent;
        border: none;
        cursor: pointer;
        color: var(--color-muted);
        font-size: var(--size-xs);
        text-align: left;
        transition: all var(--transition-fast);
    }

    .nav-item:hover {
        background: var(--color-subtle);
        color: var(--color-foreground);
    }

    .nav-item.active {
        background: var(--color-accent);
        color: white;
    }

    .logout {
        margin-top: auto;
        color: var(--color-red, #e5484d);
    }

    .content-area {
        flex: 1;
        padding: var(--space-2);
        overflow-y: auto;
    }

    .section h2 {
        font-size: var(--size-base);
        font-weight: 700;
        margin-bottom: var(--space);
        border-bottom: 1px solid var(--color-border);
        padding-bottom: var(--space-half);
    }

    .field-group {
        margin-bottom: var(--space);
    }

    .field-group label {
        display: block;
        font-size: var(--size-xs);
        font-weight: 600;
        color: var(--color-muted);
        margin-bottom: 4px;
    }

    input {
        width: 100%;
        padding: var(--space-half);
        border-radius: var(--radius-sm);
        border: 1px solid var(--color-border);
        background: var(--color-subtle);
        color: var(--color-foreground);
        font-size: var(--size-sm);
    }

    .hint {
        font-size: var(--size-xs);
        color: var(--color-subtle);
        font-style: italic;
    }

    .action-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: var(--space);
        background: var(--color-subtle);
        border-radius: var(--radius);
    }

    .action-row h3 {
        font-size: var(--size-sm);
        margin: 0;
    }

    .action-row p {
        font-size: var(--size-xs);
        color: var(--color-muted);
        margin: 0;
    }

    .access-item {
        display: flex;
        align-items: center;
        gap: var(--space-half);
        padding: var(--space-half);
        background: var(--color-subtle);
        border-radius: var(--radius-sm);
        margin-bottom: 4px;
        font-size: var(--size-sm);
    }

    .stnd-btn {
        padding: var(--space-half) var(--space);
        border-radius: var(--radius-sm);
        font-size: var(--size-xs);
        font-weight: 600;
        cursor: pointer;
        border: none;
    }

    .stnd-btn.secondary {
        background: var(--color-border);
        color: var(--color-foreground);
    }
</style>
