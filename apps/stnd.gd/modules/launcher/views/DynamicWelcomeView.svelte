<script>
  import Icon from "@stnd/icon/Icon.svelte";
  import { launcherView, getPageState } from "@stnd/launcher/launcher";
  import { navigate } from "astro:transitions/client";
  import { userStore } from "@modules/core/models/User";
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
    // Subscribe to user store
    const unsubscribe = userStore.subscribe((user) => {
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

<div class="rhythm my-half px">
  <!-- Welcome Message -->
  <section class="text-center mb-half">
    <h3 class="mb-2 mt text-muted">{welcomeMessage}</h3>

    <!-- Quick Actions Grid -->
    <div class="grid-actions gap-half">
      {#each quickActions as action}
        <button
          class="action-btn flex items-center gap-half border radius p-half bg-surface-lowest"
          onclick={() => handleAction(action)}
        >
          <div class="action-icon accent flex items-center justify-center">
            <Icon icon={action.icon} width="20" height="20" />
          </div>
          <span class="action-label small bold">{action.label}</span>
        </button>
      {/each}
    </div>

    <!-- Contextual hint for guests -->
    {#if !currentUser}
      <p class="hint mt">
        <small>All notes are public by default. Sign up for private notes.</small>
      </p>
    {/if}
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

  .hint {
    color: var(--color-subtle);
    text-align: center;
    font-size: var(--size-xs);
  }

  @media (max-width: 640px) {
    .grid-actions {
      grid-template-columns: 1fr;
    }
  }
</style>
