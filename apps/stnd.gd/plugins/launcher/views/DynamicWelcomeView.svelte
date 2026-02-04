<script>
  import Icon from "@landscape/stones/Icon.svelte";
  import { getIconName } from "@landscape/stones/icons.js";
  import { navigate } from "astro:transitions/client";
  import { launcherView } from "@launcher/launcher";
  import { visitorStore } from "@garden/Visitor.ts";
  import { getPageState } from "@launcher/launcher";
  import { onMount } from "svelte";

  // Props
  let { close = () => {}, onStartTyping = (query) => {} } = $props();

  // Reactive state
  let currentUser = $state(null);
  let pageState = $state({
    context: "global",
    noteSlug: null,
    isOwnNote: false,
  });

  // Reactive actions based on context
  let isGuest = $derived(!currentUser || currentUser.id === 1);

  let quickActions = $derived.by(() => {
    // Guest user (including anonymous)
    if (isGuest) {
      return [
        { trigger: "::login", label: "Login", icon: "ph:user-plus" },
        { trigger: "/writer", label: "Write Anonymously", icon: "ph:plant" },
        { trigger: "/mycelium", label: "Explore", icon: "ph:graph" },
        {
          trigger: "::help",
          label: "Field Guide",
          icon: "ph:magnifying-glass",
        },
      ];
    }

    // Logged user viewing their own note
    if (pageState.context === "note" && pageState.isOwnNote) {
      const editPath = pageState.noteSlug
        ? `/writer/${pageState.noteSlug}`
        : "/writer";
      return [
        { trigger: editPath, label: "Edit Note", icon: "ph:pencil" },
        { trigger: "::share", label: "Share", icon: "ph:share" },
        { trigger: "/writer", label: "New Note", icon: "ph:plant" },
        { trigger: "/mycelium", label: "Mycelium", icon: "ph:graph" },
      ];
    }

    // Logged user viewing someone else's note
    if (pageState.context === "note" && !pageState.isOwnNote) {
      return [
        { trigger: "/writer", label: "Write Response", icon: "ph:chat" },
        { trigger: "/mycelium", label: "Similar Notes", icon: "ph:graph" },
        { trigger: "::share", label: "Share", icon: "ph:share" },
        {
          trigger: currentUser?.username ? `/@${currentUser.username}` : "/",
          label: "My Notes",
          icon: "ph:user",
        },
      ];
    }

    // Logged user on home page
    if (pageState.context === "home") {
      return [
        { trigger: "/writer", label: "New Note", icon: "ph:plant" },
        { trigger: "/mycelium", label: "Mycelium", icon: "ph:graph" },
        { trigger: "/daily", label: "Daily", icon: "ph:clock" },
        {
          trigger: currentUser?.username ? `/@${currentUser.username}` : "/",
          label: "My Notes",
          icon: "ph:user",
        },
      ];
    }

    // Default for logged users
    return [
      { trigger: "/writer", label: "Write", icon: "ph:plant" },
      { trigger: "/mycelium", label: "Mycelium", icon: "ph:graph" },
      { trigger: "/daily", label: "Daily", icon: "ph:clock" },
      { trigger: "::help", label: "Field Guide", icon: "ph:magnifying-glass" },
    ];
  });

  // Get contextual welcome message
  let welcomeMessage = $derived.by(() => {
    if (isGuest) {
      return "Welcome to Standard::Garden";
    }

    if (pageState.context === "note" && pageState.isOwnNote) {
      return "Your Note";
    }

    if (pageState.context === "note" && !pageState.isOwnNote) {
      return "Reading";
    }

    if (pageState.context === "home") {
      return `Welcome back, ${currentUser.username || "Gardener"}`;
    }

    return `Hello, ${currentUser.username || "Gardener"}`;
  });

  onMount(() => {
    // Subscribe to visitor store
    const unsubscribe = visitorStore.subscribe((user) => {
      currentUser = user;
      // Update page state when user changes
      pageState = getPageState(user);
    });

    return () => {
      unsubscribe();
    };
  });

  function handleAction(action) {
    if (action.trigger.startsWith("::")) {
      launcherView(action.trigger);
    } else if (action.trigger.startsWith("/")) {
      navigate(action.trigger);
    }
  }
</script>

<div class="rhythm">
  <!-- Welcome Message -->
  <section class="center mb-half">
    <h4 class="mt mb-2">{welcomeMessage}</h4>

    <!-- Quick Actions Grid -->
    <div class="grid-actions gap-half grid-2">
      {#each quickActions as action}
        <button
          class="flex items-center justify-center ghost"
          onclick={() => handleAction(action)}
        >
          <Icon icon={getIconName(action.icon)} />
          <div>{action.label}</div>
        </button>
      {/each}
    </div>

    <!-- Contextual hint for guests -->
    {#if !currentUser}
      <p class="hint mt">
        <small
          >All notes are public by default. Sign up for private notes.</small
        >
      </p>
    {/if}
  </section>
</div>

<style>
  /* Use Standard framework utilities - minimal custom CSS */
  .grid-actions {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
  }

  .hint {
    color: var(--color-subtle);
    text-align: center;
    font-size: var(--scale-d3);
  }

  /* Responsive adjustments - single column on mobile */
  @media (max-width: 640px) {
    .grid-actions {
      grid-template-columns: 1fr;
    }
  }
</style>
