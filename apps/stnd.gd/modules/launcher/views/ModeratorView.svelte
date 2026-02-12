<script>
  import Icon from "@stnd/ui/Icon.svelte";
  import Loader from "@modules/core/layouts/stones/Loader.svelte";
  import { actions } from "astro:actions";
  import { launcherView } from "@stnd/launcher/launcher";
  import { visitorStore } from "@modules/core/models/Visitor";

  let { close, back } = $props();
  let user = $state(visitorStore.get());

  // Stats for moderator dashboard
  let stats = $state({
    totalUsers: 0,
    totalNotes: 0,
    publicNotes: 0,
    recentActivity: [],
  });
  let isLoading = $state(true);

  // Load moderator dashboard data
  async function loadStats() {
    try {
      const { actions } = await import("astro:actions");
      const { data, error } = await actions.getModeratorStats();

      if (error) {
        throw new Error(error.message || "Failed to load moderator stats");
      }

      if (data.success) {
        stats = data.data;
      }
    } catch (error) {
      console.error("Error loading moderator stats:", error);
      window.dispatchEvent(
        new CustomEvent("toast", {
          detail: {
            message: "Failed to load moderator data",
            type: "error",
          },
        }),
      );
    } finally {
      isLoading = false;
    }
  }

  // Initialize on mount (run once)
  $effect(() => {
    loadStats();
    // Empty return ensures this only runs once on mount
    return () => {};
  });

  function viewAllNotes() {
    window.dispatchEvent(
      new CustomEvent("toast", {
        detail: {
          message: "Moderator notes view is coming soon.",
          type: "info",
        },
      }),
    );
    close();
  }

  function viewAllUsers() {
    window.dispatchEvent(
      new CustomEvent("toast", {
        detail: {
          message: "Moderator user management is coming soon.",
          type: "info",
        },
      }),
    );
    close();
  }

  function viewActivityLog() {
    window.dispatchEvent(
      new CustomEvent("toast", {
        detail: {
          message: "Moderator activity log is coming soon.",
          type: "info",
        },
      }),
    );
    close();
  }
</script>

<div class="p">
  <!-- Header -->
  <header class="text-center mt mb-2">
    <div class="accent micro uppercase bold">Moderation Panel</div>
    <h3 class="large my-half">Garden Oversight</h3>
    <p class="muted small">Monitor and manage the Standard Garden ecosystem.</p>
  </header>

  {#if isLoading}
    <div class="text-center my-2">
      <p class="muted">Loading moderator dashboard...</p>
    </div>
  {:else}
    <!-- Stats Overview -->
    <section class="card bg-secondary my">
      <h4>Garden Statistics</h4>
      <div class="grid-row gap my">
        <div class="flex-col">
          <div class="large bold">{stats.totalUsers || 0}</div>
          <div class="small muted">Total Users</div>
        </div>
        <div class="flex-col">
          <div class="large bold">{stats.totalNotes || 0}</div>
          <div class="small muted">Total Notes</div>
        </div>
        <div class="flex-col">
          <div class="large bold">{stats.publicNotes || 0}</div>
          <div class="small muted">Public Notes</div>
        </div>
      </div>
    </section>

    <!-- Quick Actions -->
    <section class="card bg-secondary my">
      <h4>Moderator Actions</h4>
      <div class="flex-col gap-half my">
        <button
          class="btn btn-secondary flex items-center gap-half"
          onclick={viewAllNotes}
          type="button"
        >
          <Icon icon="ph:note" width="18" />
          <span>View All Notes</span>
        </button>

        <button
          class="btn btn-secondary flex items-center gap-half"
          onclick={viewAllUsers}
          type="button"
        >
          <Icon icon="ph:users" width="18" />
          <span>Manage Users</span>
        </button>

        <button
          class="btn btn-secondary flex items-center gap-half"
          onclick={viewActivityLog}
          type="button"
        >
          <Icon icon="ph:activity" width="18" />
          <span>Activity Log</span>
        </button>
      </div>
    </section>

    <!-- Recent Activity -->
    {#if stats.recentActivity && stats.recentActivity.length > 0}
      <section class="card bg-secondary my">
        <h4>Recent Activity</h4>
        <div class="flex-col gap-half my">
          {#each stats.recentActivity.slice(0, 5) as activity}
            <div class="flex items-center justify-between">
              <div class="small">{activity.action}</div>
              <div class="micro muted">{activity.timestamp}</div>
            </div>
          {/each}
        </div>
      </section>
    {/if}

    <!-- Moderator Info -->
    <section class="my-2">
      <div class="small muted text-center">
        You are logged in as <strong class="accent"
          >{user?.username || user?.email || "Moderator"}</strong
        >
      </div>
    </section>
  {/if}
</div>

<style>
  .grid-row {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(100px, 1fr));
  }

  .flex-col {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .flex {
    display: flex;
  }

  .items-center {
    align-items: center;
  }

  .justify-between {
    justify-content: space-between;
  }

  .gap {
    gap: 1rem;
  }

  .gap-half {
    gap: 0.5rem;
  }

  .btn {
    padding: 0.5rem 1rem;
    border-radius: 0.25rem;
    cursor: pointer;
    transition: background-color 0.2s;
  }

  .btn-secondary {
    background: var(--color-surface);
    border: 1px solid var(--color-border);
  }

  .btn:hover {
    opacity: 0.8;
  }
</style>
