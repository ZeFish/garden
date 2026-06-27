<script>
  import Icon from "@stnd/icon/Icon.svelte";
  import { launcherView } from "@stnd/launcher/launcher";
  import { navigate } from "astro:transitions/client";

  // Props
  let { close = () => {}, onStartTyping = (query) => {} } = $props();

  const quickActions = [
    { trigger: "/writer", label: "Write", icon: "ph:plant" },
    { trigger: "/mycelium", label: "Mycelium", icon: "ph:graph" },
    { trigger: "/daily", label: "Daily", icon: "ph:clock" },
    {
      trigger: "::help",
      label: "Field Guide",
      icon: "ph:magnifying-glass",
    },
  ];
</script>

<div class="rhythm my-half px">
  <!-- Welcome Message -->
  <section class="text-center mb-half">
    <h3 class="mb-2 mt text-muted">Welcome to Standard::Garden</h3>

    <!-- Quick Actions Grid -->
    <div class="grid-actions gap-half">
      {#each quickActions as action}
        <button
          class="action-btn flex items-center gap-half border radius p-half bg-surface-lowest"
          onclick={() =>
            action.trigger.startsWith("::")
              ? launcherView(action.trigger)
              : navigate(action.trigger)}
        >
          <div class="action-icon accent flex items-center justify-center">
            <Icon icon={action.icon} width="20" height="20" />
          </div>
          <span class="action-label small bold">{action.label}</span>
        </button>
      {/each}
    </div>
  </section>
</div>

<style>
  .grid-actions {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
  }

  .action-btn {
    border: 1px solid var(--color-border);
    transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
    cursor: pointer;
    text-align: left;
    width: 100%;
  }

  .action-btn:hover {
    border-color: var(--color-accent);
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
  }

  .action-btn:active {
    transform: translateY(0);
  }

  .action-icon {
    width: 2.25rem;
    height: 2.25rem;
    border-radius: var(--radius-s);
    background: var(--color-surface);
    color: var(--color-accent);
    transition: all 0.25s ease;
  }

  .action-btn:hover .action-icon {
    background: var(--color-accent-subtle, var(--color-accent));
    color: var(--color-accent-contrast, var(--color-paper));
  }

  .action-label {
    color: var(--color-foreground);
  }

  @media (max-width: 640px) {
    .grid-actions {
      grid-template-columns: 1fr;
    }
  }
</style>
