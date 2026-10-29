<script>
  import Icon from "@stnd/icon/Icon.svelte";
  import { launcherView } from "@stnd/launcher/launcher";
  import { navigate } from "astro:transitions/client";
  import { inject } from "@stnd/store";
  import { onMount } from "svelte";
  import { userStore } from "@modules/core/models/User";

  // Props
  let { close = () => {}, back = () => {} } = $props();

  // A map, not a manual: each row answers "I want to…" with one place to go.
  // Where it goes depends on where you are — on a personal domain, anything
  // that lives in the app (the writer, your notes, the guide) opens on the
  // commons, which is also where publishing happens.
  const garden = inject("garden", { isPersonal: false });
  const isPersonal = garden?.isPersonal === true;
  const commons = garden?.commons || "";

  let me = $state(userStore.get());
  onMount(() => userStore.subscribe((v) => (me = v)));

  const authed = $derived(me?.isAuthenticated === true);
  // Signed in here, or recognised as this garden's owner on a personal domain.
  const isGardener = $derived(authed || (isPersonal && garden?.isOwner === true));

  const wants = [
    {
      icon: "ph:plant",
      label: "Write a note",
      desc: "Paste, click, share. Without an account a note returns to the soil in 7 days.",
      href: "/writer",
    },
    {
      icon: "ph:user",
      label: "Sign in or create an account",
      desc: "Keep your notes, get your own garden.",
      view: "::login",
      guestOnly: true,
    },
    {
      icon: "ph:plugs-connected",
      label: "Publish from Obsidian",
      desc: "Connect the plugin to your garden once, then publish from your vault.",
      href: "/connect/obsidian",
    },
    {
      icon: "ph:notebook",
      label: "Find my notes",
      desc: "Everything you've published, in one list.",
      view: "::notes",
      gardenerOnly: true,
    },
    {
      icon: "ph:paint-brush",
      label: "Change how it looks",
      desc: "Themes, typography and layouts, set from a note's frontmatter.",
      href: "/guide/style/themes",
    },
    {
      icon: "ph:graph",
      label: "See what others write",
      desc: "The mycelium connects related ideas across gardens.",
      href: "/mycelium",
    },
    {
      icon: "ph:book-open-text",
      label: "Understand the thinking",
      desc: "The slow-web manifesto and the three respects.",
      href: "/guide/why/manifesto",
    },
    {
      icon: "ph:terminal-window",
      label: "Use the API or the CLI",
      desc: "For advanced setups: publish from anything that can fetch.",
      href: "/guide/reference/api",
    },
  ];

  const rows = $derived(
    wants.filter((w) => {
      if (w.guestOnly && (authed || isGardener)) return false;
      if (w.gardenerOnly && !isGardener) return false;
      return true;
    }),
  );

  function go(row) {
    // Views that exist on this origin open in place.
    if (row.view && !isPersonal) {
      launcherView(row.view);
      return;
    }
    // ::login is the one view that is also meaningful on a personal domain
    // (it hands you to the commons and brings you back) — see LoginView.
    if (row.view === "::login") {
      launcherView(row.view);
      return;
    }
    const path = row.href ?? `/?cmd=${encodeURIComponent(row.view)}`;
    close();
    if (isPersonal) window.location.href = `${commons}${path}`;
    else navigate(path);
  }

  const shortcuts = [
    {
      category: "Moving Around",
      items: [
        { keys: ["⌘", "H"], label: "Home", desc: "Root garden" },
        { keys: ["⌘", "M"], label: "Mycelium", desc: "The network" },
        { keys: ["⌘", "D"], label: "Daily", desc: "Inspiration" },
      ],
    },
    {
      category: "Crafting",
      items: [
        {
          keys: ["⌘", "⇧", "N"],
          label: "New Note",
          desc: "Start planting",
        },
        { keys: ["⌘", "E"], label: "Edit", desc: "Tend to this note" },
        { keys: ["⌘", "S"], label: "Save", desc: "Commit to soil" },
      ],
    },
    {
      category: "The Gate",
      items: [
        {
          keys: ["Shift", ":"],
          label: "Open Gate",
          desc: "Secret language",
        },
        {
          keys: ["⌘", "K"],
          label: "Command Gate",
          desc: "Universal entry",
        },
        { keys: ["esc"], label: "Back / Close", desc: "Retreat" },
      ],
    },
  ];
</script>

<div class="rhythm p">
  <!-- Header -->
  <header class="text-center m">
    <div class="accent micro uppercase bold tracking-wider">Essential Knowledge</div>
    <h3 class="large my-half">The Field Guide</h3>
    <p class="muted small">
      Where to go, and when.
    </p>
  </header>

  <!-- The Soul -->
  <article class="card">
    <header>
      <h4>What is this place?</h4>
    </header>
    <div>
      <p class="text-sm">
        Standard Garden is a <strong>utility for prose</strong>. We believe the
        distance between a thought and a beautiful URL should be exactly 10
        seconds.
      </p>
      <p class="text-sm mb-0">
        We apply 500 years of typographic tradition automatically. Whether it's a
        snowmobile repair manual or a poem, we ensure your words carry the weight
        and beauty they deserve.
      </p>
    </div>
  </article>

  <!-- The map -->
  <article class="card">
    <header>
      <h4>I want to…</h4>
    </header>
    <div>
      <div class="flex-col gap">
        {#each rows as row (row.label)}
          <button type="button" class="want" onclick={() => go(row)}>
            <span class="accent want-icon"><Icon icon={row.icon} width="1.25rem" height="1.25rem" /></span>
            <span class="want-text">
              <span class="want-label">{row.label}</span>
              <span class="want-desc muted">{row.desc}</span>
            </span>
            <span class="want-go" aria-hidden="true"><Icon icon="ph:arrow-right" /></span>
          </button>
        {/each}
      </div>
      <p class="text-sm muted mb-0 mt-1">
        Or open <kbd>⌘</kbd> <kbd>K</kbd> — or type <code>::</code> anywhere — for every command.
      </p>
    </div>
  </article>

  <!-- Keyboard Shortcuts -->
  <article class="card">
    <header>
      <h4>Keyboard Shortcuts</h4>
    </header>
    <div>
      <div class="flex-col gap-1">
        {#each shortcuts as section}
          <div class="rhythm-compact">
            <h5 class="micro muted uppercase bold tracking-wider mb-half">
              {section.category}
            </h5>
            <div class="flex-col gap-quarter">
              {#each section.items as item}
                <div
                  class="flex justify-between items-center gap-half"
                >
                  <span class="text-sm">{item.label}</span>
                  <div class="flex gap-quarter">
                    {#each item.keys as key}
                      <kbd>{key}</kbd>
                    {/each}
                  </div>
                </div>
              {/each}
            </div>
          </div>
        {/each}
      </div>
    </div>
  </article>

  <p class="text-center text-sm mb-0">
    <button type="button" class="link" onclick={() => go({ href: "/guide" })}>Read the full guide →</button>
  </p>
</div>

<style>
  .want {
    display: flex;
    align-items: flex-start;
    gap: var(--space-half);
    width: 100%;
    padding: 0 0 var(--space-half);
    background: none;
    border: none;
    border-bottom: var(--border);
    /* Plain rows: drop the global button ring and rounding. */
    box-shadow: none;
    border-radius: 0;
    text-align: left;
    cursor: pointer;
    color: inherit;
  }

  .want:hover .want-label {
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }

  .want:last-child {
    border-bottom: none;
    padding-bottom: 0;
  }

  .want-icon {
    flex-shrink: 0;
    width: 1.5rem;
    height: 1.5rem;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-top: 2px;
  }

  .want-text {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: var(--space-d8, 4px);
  }

  .want-label {
    font-size: var(--scale-d2);
    font-weight: var(--font-weight-bold, 700);
    color: var(--color-accent);
    line-height: var(--line-tight, 1.25);
  }

  .want-desc {
    font-size: var(--scale-d3);
    line-height: var(--line-normal, 1.45);
  }

  .want-go {
    flex-shrink: 0;
    align-self: center;
    color: var(--color-muted);
    transition: transform var(--transition-fast);
  }

  .want:hover .want-go {
    transform: translateX(2px);
    color: var(--color-accent);
  }

  .link {
    background: none;
    border: none;
    padding: 0;
    color: var(--color-accent);
    cursor: pointer;
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }
</style>
