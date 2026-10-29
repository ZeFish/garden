<script>
  import Icon from "@stnd/icon/Icon.svelte";
  import { launcherView } from "@stnd/launcher/launcher";
  import { navigate } from "astro:transitions/client";
  import { inject } from "@stnd/store";

  import { userStore } from "@modules/core/models/User";
  import { onMount } from "svelte";

  // Props
  let { close = () => {}, onStartTyping = (query) => {} } = $props();

  let currentUser = $state(userStore.get());
  let isNotePage = $state(false);

  onMount(() => {
    const unsub = userStore.subscribe((val) => {
      currentUser = val;
    });
    try {
      const path = window.location.pathname;
      isNotePage = Boolean(
        path &&
        path !== "/" &&
        !path.startsWith("/writer") &&
        !path.startsWith("/daily") &&
        !path.startsWith("/mycelium") &&
        !path.startsWith("/guide") &&
        !path.startsWith("/privacy") &&
        !path.startsWith("/terms") &&
        !path.startsWith("/pro")
      );
    } catch (_) {}
    return unsub;
  });

  const hour = new Date().getHours();
  const mood =
    hour < 5
      ? "Night in the garden."
      : hour < 12
        ? "Morning light in the garden."
        : hour < 18
          ? "The garden is in full light."
          : "Evening settles over the garden.";

  // This screen's shortcuts are hardcoded, not registry-driven — the
  // context/scope gating on the launcher's own commands doesn't reach here,
  // so it filters itself. See Base.astro for where "garden" (the provided
  // store, not the DOM/launcher context tag) comes from.
  const gardenInfo = inject("garden", { isPersonal: false });
  const isPersonalDomain = gardenInfo?.isPersonal === true;
  // Browsing their own personal domain, recognised via the owner hint: no local
  // session, but the management entries should be here — they open the commons.
  const isRecognisedOwner = isPersonalDomain && gardenInfo?.isOwner === true;

  const allPaths = [
    {
      trigger: "/writer",
      label: "Write",
      desc: "Plant a new note",
      icon: "ph:plant",
      // The writer only answers on the commons: a personal domain is a
      // publication, so from there this link has to point at standard.garden.
      commons: true,
    },
    {
      trigger: "/daily",
      label: "Daily",
      desc: "Today's page",
      icon: "ph:clock",
      gardenOnly: true,
    },
    {
      trigger: "/mycelium",
      label: "Mycelium",
      desc: "Follow the threads",
      icon: "ph:graph",
      gardenOnly: true,
    },
    {
      trigger: "::ask",
      label: "Ask Hyphe",
      desc: "Answers drawn from your notes",
      icon: "ph:sparkle",
    },
    {
      trigger: "::notes",
      label: "My Notes",
      desc: "Manage your published notes",
      icon: "ph:notebook",
      gardenOnly: true,
      authOnly: true,
      // Available to the recognised owner on their own domain too (it opens on
      // the commons there) — see remote-manage.js for the palette side.
      ownerOk: true,
    },
    {
      trigger: "::settings",
      label: "Settings",
      desc: "Garden parameters and preferences",
      icon: "ph:gear",
      gardenOnly: true,
      ownerOk: true,
    },
    {
      trigger: "::moderator",
      label: "Moderator Panel",
      desc: "Garden oversight and moderation tools",
      icon: "ph:shield-check",
      gardenOnly: true,
      moderatorOnly: true,
    },
    {
      trigger: "::help",
      label: "Field Guide",
      desc: "How the garden works",
      icon: "ph:book-open",
      gardenOnly: true,
    },
    {
      trigger: "::share",
      label: "Share",
      desc: "Get shareable links for this note",
      icon: "ph:share-network",
      noteOnly: true,
    },
    {
      trigger: "::login",
      label: "Sign In",
      desc: "Access your garden account",
      icon: "ph:user",
      guestOnly: true,
    },
  ];

  const isModeratorOrAdmin = $derived(
    currentUser?.role === "admin" || currentUser?.role === "moderator"
  );

  const paths = $derived(
    allPaths.filter((p) => {
      if (p.gardenOnly && isPersonalDomain && !(p.ownerOk && isRecognisedOwner)) return false;
      if (p.noteOnly && !isNotePage) return false;
      if (p.guestOnly && (currentUser?.isAuthenticated || isRecognisedOwner)) return false;
      if (p.authOnly && !currentUser?.isAuthenticated && !isRecognisedOwner) return false;
      if (p.moderatorOnly && !isModeratorOrAdmin) return false;
      return true;
    })
  );

  function follow(path) {
    if (path.trigger.startsWith("::")) {
      // A view that only exists on the commons: from a personal domain, open it
      // there (pre-filled in the palette — see boot.js openCommandFromUrl).
      if (path.ownerOk && isPersonalDomain) {
        window.location.href = `${gardenInfo.commons}/?cmd=${encodeURIComponent(path.trigger)}`;
      } else {
        launcherView(path.trigger);
      }
    } else if (path.commons && isPersonalDomain) {
      window.location.href = `${gardenInfo.commons}${path.trigger}`;
    } else {
      navigate(path.trigger);
    }
  }
</script>

<div class="welcome p px-2 l:px-4 sm:px">
  <header class="welcome-head">
    <!--h4 style="max-width:100%;">Your garden</h4-->
    <p class="mood">{mood}</p>
  </header>

  <nav class="paths" aria-label="Quick actions">
    {#each paths as path (path.trigger)}
      <button type="button" class="path" onclick={() => follow(path)}>
        <span class="path-icon"><Icon icon={path.icon} /></span>
        <span class="path-label">{path.label}</span>
        <span class="path-desc">{path.desc}</span>
        <span class="path-go" aria-hidden="true">
          <Icon icon="ph:arrow-right" />
        </span>
      </button>
    {/each}
  </nav>

  <!-- The horizon: a quiet window into the garden -->
  <div class="horizon" aria-hidden="true">
    <svg viewBox="0 0 400 44" preserveAspectRatio="xMidYMax meet">
      <path d="M18,44 Q20,26 14,12" />
      <path d="M34,44 Q33,32 38,24" />
      <path d="M92,44 Q95,22 90,6" />
      <path d="M108,44 Q106,34 112,28" />
      <path d="M170,44 Q173,30 168,18" />
      <path d="M232,44 Q229,24 236,10" />
      <path d="M247,44 Q248,36 244,30" />
      <path d="M310,44 Q312,28 306,16" />
      <path d="M368,44 Q365,34 370,22" />
      <path d="M383,44 Q384,38 380,32" />
    </svg>
  </div>
</div>

<style>
  :global(.std-launcher-body:has(.welcome)) {
    overflow-y: hidden;
    height: auto !important;
    max-height: min(85vh, 42rem) !important;
  }

  .welcome {
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    padding-bottom: 1.5rem;
  }

  /* A low pool of light, as if dusk through a pane */
  .welcome::after {
    content: "";
    position: absolute;
    inset: auto 0 0 0;
    height: 6rem;
    pointer-events: none;
    z-index: 0;
    background: radial-gradient(
      120% 100% at 50% 100%,
      color-mix(in oklab, var(--color-green, var(--color-accent)), transparent 91%),
      transparent 70%
    );
  }

  .welcome-head {
    text-align: center;
    margin-bottom: var(--space-half);
  }

  .mood {
    margin: var(--space) 0;
    font-family: var(--font-serif, Georgia, serif);
    font-style: italic;
    font-size: var(--scale-d2);
    color: var(--color-muted);
    max-width: 100%;
  }

  .paths {
    position: relative;
    z-index: 1;
    display: flex;
    flex-direction: column;
    overflow-y: auto;
    max-height: min(65vh, 28rem);
    padding-bottom: var(--space-half);
  }

  .path {
    display: flex;
    align-items: baseline;
    gap: var(--space-d3, 0.5em);
    width: 100%;
    padding: var(--trim, 0.3em) var(--space-d3, 0.5em);
    margin: 0;
    background: transparent;
    border: none;
    border-radius: var(--radius);
    box-shadow: none;
    cursor: pointer;
    text-align: left;
    align-items: center;
    transition: all var(--transition-fast, 0.15s ease);
  }

  .path-icon {
    align-self: center;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1rem;
    flex-shrink: 0;
    color: var(--color-muted);
    opacity: 0.6;
    transition: all var(--transition-fast, 0.15s ease);
  }

  .path-label {
    font-size: var(--scale-d2);
    font-weight: 600;
    color: var(--color-muted);
    white-space: nowrap;
    transition: color var(--transition-fast, 0.15s ease);
  }

  .path-desc {
    flex: 1;
    min-width: 0;
    font-size: var(--scale-d4, 0.7rem);
    color: var(--color-subtle);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }


  .path-go {
    align-self: center;
    display: flex;
    align-items: center;
    color: var(--color-accent);
    opacity: 0;
    transform: translateX(-4px);
    transition: all var(--transition-fast, 0.15s ease);
  }

  .path:hover,
  .path:focus-visible {
    background: var(--color-hover);
    box-shadow: var(--shadow);
  }
  .path:active {
    background: var(--color-surface-sunken);
    box-shadow: var(--shadow-inset);
  }

  .path:hover .path-icon,
  .path:focus-visible .path-icon {
    color: var(--color-accent);
    opacity: 1;
  }

  .path:hover .path-label,
  .path:focus-visible .path-label {
    color: var(--color-accent);
  }

  .path:hover .path-go,
  .path:focus-visible .path-go {
    opacity: 1;
    transform: translateX(0);
  }

  .path:focus-visible {
    outline: 1px solid var(--color-accent);
    outline-offset: -1px;
  }

  /* The blades */
  .horizon {
    position: absolute;
    inset: auto 0 0 0;
    height: 34px;
    pointer-events: none;
    color: var(--color-green, var(--color-accent));
    opacity: 0.16;
    z-index: 0;
  }

  .horizon svg {
    display: block;
    width: 100%;
    height: 100%;
  }

  .horizon path {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.2;
    stroke-linecap: round;
    transform-box: fill-box;
    transform-origin: bottom center;
    animation: sway 7s ease-in-out infinite alternate;
  }

  .horizon path:nth-child(2n) {
    animation-duration: 9s;
    animation-delay: -3s;
  }

  .horizon path:nth-child(3n) {
    animation-duration: 11s;
    animation-delay: -5s;
  }

  .horizon path:nth-child(5n) {
    animation-duration: 8s;
    animation-delay: -1.5s;
  }

  @keyframes sway {
    from {
      transform: rotate(-1.4deg);
    }
    to {
      transform: rotate(1.6deg);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .horizon path {
      animation: none;
    }
  }
</style>
