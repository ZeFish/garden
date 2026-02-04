<script>
  import Icon from "@landscape/stones/Icon.svelte";
  import { ICONS } from "@landscape/stones/icons.js";
  import { launcherView } from "@launcher/launcher";

  // Props
  let { close = () => {}, back = () => {} } = $props();

  const protocols = [
    {
      name: "The Pastebin Flow",
      desc: "The fastest path. Paste, click, and share. Anonymous notes return to the earth (compost) in 7 days.",
      icon: "ph:lightning",
    },
    {
      name: "The Mom Protocol",
      desc: "Email your thoughts to your unique garden address. The subject becomes the title, the body becomes the prose.",
      icon: "ph:envelope",
    },
    {
      name: "The Architect Flow",
      desc: "For those who live in Obsidian or the terminal. Permanent, perennial notes with full control.",
      icon: "ph:sketch-logo",
    },
  ];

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

<div class="p-leading">
  <!-- Header -->
  <header class="center mt mb-2">
    <div class="accent micro uppercase bold">Essential Knowledge</div>
    <h3 class="large my-half">The Field Guide</h3>
    <p class="muted small">
      How to tend to your thoughts in the Standard Garden.
    </p>
  </header>

  <!-- The Soul -->
  <section class="card bg-secondary my">
    <h4>What is this place?</h4>
    <p class="small">
      Standard Garden is a <strong>utility for prose</strong>. We believe the
      distance between a thought and a beautiful URL should be exactly 10
      seconds.
    </p>
    <p class="small">
      We apply 500 years of typographic tradition automatically. Whether it's a
      snowmobile repair manual or a poem, we ensure your words carry the weight
      and beauty they deserve.
    </p>
  </section>

  <!-- The Protocols -->
  <section class="card bg-secondary my">
    <h4>Ways to Publish</h4>
    <div class="grid-row gap">
      {#each protocols as protocol}
        <div class="flex items-center">
          <div class="accent" style="width:var(--space);">
            <Icon icon={protocol.icon} width="24" />
          </div>
          <div class="smaller ln-1 compact" style="width:var(--space-8);">
            {protocol.name}
          </div>
          <div class="micro muted">{protocol.desc}</div>
        </div>
      {/each}
    </div>
  </section>

  <!-- The Mycelium -->
  <section class="card bg-secondary my">
    <h4>The Mycelium Network</h4>
    <p class="small">
      Your notes aren't isolated islands. Beneath the surface, the <strong
        >mycelium</strong
      > connects related ideas across gardens. Discovery here is organic and serendipitous—finding
      resonance in the thoughts of strangers.
    </p>
  </section>

  <!-- Keyboard Shortcuts -->
  <section class="card bg-secondary sm:hidden mb">
    <h4>Keyboard Power</h4>
    <div class="grid-2 gap-half">
      {#each shortcuts as section}
        <div class="rhythm-compact">
          <h3 class="micro muted uppercase bold">
            {section.category}
          </h3>
          {#each section.items as item}
            <div
              class="flex justify-between items-center py-quarter border-bottom border-subtle"
            >
              <span class="small">{item.label}</span>
              <div class="flex gap-quarter">
                {#each item.keys as key}
                  <kbd>{key}</kbd>
                {/each}
              </div>
            </div>
          {/each}
        </div>
      {/each}
    </div>
  </section>
</div>

<style>
</style>
