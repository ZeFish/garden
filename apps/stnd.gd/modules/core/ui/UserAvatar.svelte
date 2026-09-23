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
{:else if currentUser !== null && !isPersonal}
  <!-- Hydrated and definitely logged out (null = still hydrating, no flash) -->
  <button class="ghost small" data-launcher-view="::login">Sign in</button>
{/if}

<style>
  .user-quota-section {
    display: flex;
    flex-direction: column;
    gap: var(--space-d8, 6px);
    padding: var(--space-d8, 6px) 2px;
    font-size: var(--size-2xs, 11px);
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
</style>
