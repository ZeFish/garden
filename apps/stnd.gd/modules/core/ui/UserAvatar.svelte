<script>
  import { userStore } from "@stnd/account/models/User.js";
  import UserMenu from "@stnd/account/ui/UserMenu.svelte";
  import Icon from "@stnd/icon/Icon.svelte";
  import { onMount } from "svelte";
  import { actions } from "astro:actions";

  let { isPersonal = false } = $props();
  let currentUser = $state(null);
  let quotaUsage = $state(null);
  let isLoadingQuota = $state(false);

  onMount(() => {
    const unsub = userStore.subscribe(async (v) => {
      currentUser = v;
      if (v?.id && v?.isAuthenticated && !quotaUsage && !isLoadingQuota) {
        isLoadingQuota = true;
        try {
          const { data, error } = await actions.getUserQuota();
          if (data && !error) {
            quotaUsage = data;
          }
        } catch (e) {
          // fail-open
        } finally {
          isLoadingQuota = false;
        }
      }
    });
    return () => unsub();
  });
</script>

{#if currentUser?.id && currentUser?.isAuthenticated}
  <div class="user-dock-cluster">
    <UserMenu user={currentUser}>
      {#if quotaUsage}
        <div class="user-quota-section">
          <div class="quota-row">
            <span class="quota-label">Stockage</span>
            <span class="quota-val">{quotaUsage.formattedUsed} / {quotaUsage.formattedQuota}</span>
          </div>
          <div class="quota-progress-track" title="{quotaUsage.percentUsed}% utilisé">
            <div
              class="quota-progress-fill"
              class:is-warning={quotaUsage.percentUsed >= 80 && quotaUsage.percentUsed < 95}
              class:is-danger={quotaUsage.percentUsed >= 95}
              style="width: {Math.max(quotaUsage.percentUsed > 0 ? 4 : 0, Math.min(100, quotaUsage.percentUsed))}%;"
            ></div>
          </div>
          <div class="quota-row text-subtle">
            <span class="quota-label">Notes</span>
            <span class="quota-val">{quotaUsage.notesCount} {quotaUsage.notesCount > 1 ? "notes" : "note"}</span>
          </div>
        </div>
        <div class="dropdown-divider"></div>
      {/if}

      {#if currentUser.role === "admin"}
        <button class="ghost" data-launcher-view="::admin">
          <Icon icon="admin" class="secondary" />
          <span>Administration</span>
        </button>
        <div class="dropdown-divider"></div>
      {/if}
    </UserMenu>

    <button
      class="settings-dock-btn"
      data-launcher-view="::settings"
      title="Paramètres (::settings)"
      aria-label="Paramètres du Jardin"
    >
      <Icon icon="ph:gear" />
    </button>
  </div>
{:else if currentUser !== null && !isPersonal}
  <!-- Hydrated and definitely logged out (null = still hydrating, no flash) -->
  <button class="ghost small login-dock-btn" data-launcher-view="::login">
    <Icon icon="ph:user" class="mr-quarter" />
    <span>Connexion</span>
  </button>
{/if}

<style>
  .user-quota-section {
    display: flex;
    flex-direction: column;
    gap: var(--space-d8, 6px);
    padding: var(--space-d8, 6px) 2px;
    font-size: var(--scale-d4, 11px);
    text-align: left;
  }

  .quota-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    line-height: 1.2;
  }

  .quota-label {
    color: var(--color-muted, #888);
    font-weight: 500;
  }

  .quota-val {
    font-weight: 600;
    color: var(--color-foreground, #222);
    font-variant-numeric: tabular-nums;
  }

  .text-subtle {
    opacity: 0.85;
    font-size: 10px;
  }

  .quota-progress-track {
    width: 100%;
    height: 4px;
    background: var(--color-surface-sunken, rgba(0, 0, 0, 0.08));
    border-radius: 2px;
    overflow: hidden;
    margin: 2px 0;
  }

  .quota-progress-fill {
    height: 100%;
    background: var(--color-accent, #3b82f6);
    border-radius: 2px;
    transition: width 0.3s ease;
  }

  .quota-progress-fill.is-warning {
    background: var(--color-warning, #f59e0b);
  }

  .quota-progress-fill.is-danger {
    background: var(--color-danger, #ef4444);
  }

  /* Bottom-left Dock Cluster */
  .user-dock-cluster {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    background: var(--color-surface, #ffffff);
    border: 1px solid var(--color-border);
    border-radius: 99px;
    padding: 3px 5px 3px 3px;
    box-shadow: var(--shadow-sm, 0 1px 3px rgba(0, 0, 0, 0.08));
    transition: all var(--transition-fast, 0.15s ease);
  }

  .user-dock-cluster:hover {
    box-shadow: var(--shadow-md, 0 4px 6px -1px rgba(0, 0, 0, 0.1));
    border-color: color-mix(in oklch, var(--color-border) 60%, var(--color-accent));
  }

  .settings-dock-btn {
    border: none;
    background: transparent;
    color: var(--color-muted);
    cursor: pointer;
    padding: 4px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 0.95rem;
    transition: transform 0.2s ease, color 0.15s ease;
    box-shadow: none;
  }

  .settings-dock-btn:hover {
    color: var(--color-foreground);
    transform: rotate(30deg);
  }

  .login-dock-btn {
    background: var(--color-surface, #ffffff);
    border: 1px solid var(--color-border);
    border-radius: 99px;
    padding: 4px 10px;
    box-shadow: var(--shadow-sm);
  }

  /* Position dropdown UPWARDS when in bottom-left slot */
  :global(.stnd-slot-bl .user-dropdown) {
    top: auto !important;
    bottom: calc(100% + var(--space-d2, 8px)) !important;
    left: 0 !important;
    right: auto !important;
  }
</style>
