<script>
  import Icon from "@stnd/icon/Icon.svelte";
  import Avatar from "../ui/Avatar.svelte";
  import { userStore } from "../models/User";
  import { signOut, accountClient } from "../client";

  let { setSize, close, back } = $props();

  let passkeyLoading = $state(false);

  async function handleAddPasskey() {
    passkeyLoading = true;
    try {
      const { data, error } = await accountClient.passkey.addPasskey();
      if (error) {
        window.toast(error.message || "Failed to register passkey.", "error");
      } else {
        localStorage.setItem("stnd:hasPasskey", "1");
        window.toast("Passkey registered! You can now log in with FaceID / TouchID.", "success", 5000);
      }
    } catch (e) {
      window.toast("Passkey registration failed.", "error");
    } finally {
      passkeyLoading = false;
    }
  }

  // The userStore is now directly available and its value can be accessed with $userStore
  // No need for a separate 'user' variable if using $userStore directly in the template.

  // Categories
  const categories = [
    { id: "profile", label: "Profile", icon: "users" },
    { id: "security", label: "Security", icon: "admin" },
    { id: "access", label: "Access Rights", icon: "key" },
    { id: "appearance", label: "Appearance", icon: "palette" },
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

    <nav class="nav-list no-rhythm">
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
      <button class="logout" onclick={handleSignOut}>
        <Icon icon="logout" />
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
        <p class="hint">Information is derived from your login provider.</p>
      </section>
    {:else if activeCategory === "security"}
      <section class="section">
        <h2>Security</h2>
        <div class="action-row">
          <div class="text">
            <h3>Passkeys</h3>
            <p>Manage your biometric login methods.</p>
          </div>
          <button class="secondary" onclick={handleAddPasskey} disabled={passkeyLoading}>
            {passkeyLoading ? "Registering..." : "Add Passkey"}
          </button>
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
                <Icon icon="check" />
                <span>{key}</span>
              </div>
            {/each}
          {:else}
            <div class="empty-state">No active formation access.</div>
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
    min-height: 100%;
    align-items: stretch;
  }

  .sidebar {
    width: 200px;
    box-shadow: var(--shadow-glow);
    display: flex;
    flex-direction: column;
    padding: var(--space);
    background: var(--color-surface);
    align-self: stretch;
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

  .nav-list {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: var(--space-d8);
  }

  .content-area {
    flex: 1;
    padding: var(--space);
    overflow-y: auto;
  }
</style>
