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

<div class="no-rhythm">
  <!-- Welcome Message -->
  <section class="text-center mb-half">
    <h3 class="mb-2 mt text-muted">Welcome to Standard::Garden</h3>

    <!-- Quick Actions Grid -->
    <div class="grid-2 gap-half mx-4">
      {#each quickActions as action}
        <button
          class="flex items-center justify-center ghost"
          onclick={() =>
            action.trigger.startsWith("::")
              ? launcherView(action.trigger)
              : navigate(action.trigger)}
        >
          <Icon icon={action.icon} />
          <div>{action.label}</div>
        </button>
      {/each}
    </div>
  </section>
</div>

<style>
  /* Use Standard framework utilities - minimal custom CSS */

  /* Responsive adjustments */
  @media (max-width: 640px) {
    .grid-2 {
      grid-template-columns: 1fr;
    }
  }
</style>
