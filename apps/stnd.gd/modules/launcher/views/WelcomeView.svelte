<script>
  import Icon from "@stnd/icon/Icon.svelte";
  import { launcherView } from "@stnd/launcher/launcher";
  import { navigate } from "astro:transitions/client";
  import { inject } from "@stnd/store";

  // Props
  let { close = () => {}, onStartTyping = (query) => {} } = $props();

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

  const allPaths = [
    {
      trigger: "/writer",
      label: "Write",
      desc: "Plant a new note",
      icon: "ph:plant",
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
      trigger: "::help",
      label: "Field Guide",
      desc: "How the garden works",
      gardenOnly: true,
      icon: "ph:book-open",
    },
  ];

  const paths = allPaths.filter((p) => !p.gardenOnly || !isPersonalDomain);

  function follow(path) {
    path.trigger.startsWith("::")
      ? launcherView(path.trigger)
      : navigate(path.trigger);
  }
</script>

<div class="welcome p px-4">
  <header class="welcome-head">
    <h4>Your garden</h4>
    <p class="mood">{mood}</p>
  </header>

  <nav class="paths" aria-label="Quick actions">
    {#each paths as path (path.trigger)}
      <button class="path" onclick={() => follow(path)}>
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
  <div style="position:relative;">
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
  </div></div>
</div>

<style>
  :global(.std-launcher-body:has(.welcome)) {
    overflow-y: hidden;
  }

  .welcome {
    /* Bleed to the launcher edges so the horizon touches the frame — cancel the
       shell's own inset by name, then re-apply our own padding inside it. */
    /*margin: calc(var(--launcher-pad, var(--space)) * -1);
    padding: var(--space-half) var(--space) calc(var(--space) * 1.5);*/
    position: relative;
    overflow: hidden;
  }

  /* A low pool of light, as if dusk through a pane */
  .welcome::after {
    content: "";
    position: absolute;
    inset: auto 0 0 0;
    height: 7em;
    pointer-events: none;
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
    font-size: var(--size-sm);
    color: var(--color-muted);
    max-width: 100%;
  }

  .paths {
    position: relative;
    z-index: 1;
    display: flex;
    flex-direction: column;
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
    font-size: var(--size-sm);
    font-weight: 600;
    color: var(--color-muted);
    white-space: nowrap;
    transition: color var(--transition-fast, 0.15s ease);
  }

  .path-desc {
    flex: 1;
    min-width: 0;
    font-size: var(--size-2xs, 0.7rem);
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
    background: var(--color-surface-highest);
    box-shadow: var(--shadow-raised);
  }
  .path:active {
    background: var(--color-surface-low);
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
    inset: -18px 0 -2px 0;
    height: 44px;
    pointer-events: none;
    color: var(--color-green, var(--color-accent));
    opacity: 0.16;
  }

  .horizon svg {
    display: block;
    width: 100%;
    height: 100%;
  }

  .horizon path {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.3;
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
