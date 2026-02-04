<script>
  import Icon from "@landscape/stones/Icon.svelte";
  import { getIconName } from "@landscape/stones/icons.js";
  import { navigate } from "astro:transitions/client";
  import { launcherView } from "@launcher/launcher";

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

<div class="rhythm">
  <!-- Welcome Message -->
  <section class="center mb-half">
    <p class="my">Welcome to Standard::Garden</p>

    <!-- Quick Actions Grid -->
    <div class="grid-2 gap-half">
      {#each quickActions as action}
        <button
          class="flex items-center justify-center ghost"
          onclick={() =>
            action.trigger.startsWith("::")
              ? launcherView(action.trigger)
              : navigate(action.trigger)}
        >
          <Icon icon={getIconName(action.icon)} />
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
