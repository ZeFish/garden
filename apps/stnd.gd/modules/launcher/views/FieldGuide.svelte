<script>
  import Icon from "@stnd/icon/Icon.svelte";
  import { launcherView } from "@stnd/launcher/launcher";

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

<div class="rhythm my-half px">
  <!-- Header -->
  <header class="text-center mt mb-2">
    <div class="accent micro uppercase bold tracking-wider">Essential Knowledge</div>
    <h3 class="large my-half">The Field Guide</h3>
    <p class="muted small">
      How to tend to your thoughts in the Standard Garden.
    </p>
  </header>

  <!-- The Soul -->
  <section class="card bg-surface-lowest border p-1-half rhythm">
    <h4 class="bold">What is this place?</h4>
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
  </section>

  <!-- Ways to Publish -->
  <section class="card bg-surface-lowest border p-1-half">
    <h4 class="bold mb-1">Ways to Publish</h4>
    <div class="flex-col gap">
      {#each protocols as protocol}
        <div class="flex items-start gap-half border-bottom border-subtle pb-half last-no-border">
          <div class="accent" style="flex-shrink: 0; width: 1.5rem; height: 1.5rem; display: flex; align-items: center; justify-content: center; margin-top: 2px;">
            <Icon icon={protocol.icon} width="1.25rem" height="1.25rem" />
          </div>
          <div class="protocol-content flex-1">
            <h5 class="bold mb-0">{protocol.name}</h5>
            <p class="desc muted mb-0">{protocol.desc}</p>
          </div>
        </div>
      {/each}
    </div>
  </section>

  <!-- The Mycelium -->
  <section class="card bg-surface-lowest border p-1-half">
    <h4 class="bold mb-quarter">The Mycelium Network</h4>
    <p class="text-sm mb-0">
      Your notes aren't isolated islands. Beneath the surface, the <strong>mycelium</strong> connects related ideas across gardens. Discovery here is organic and serendipitous—finding resonance in the thoughts of strangers.
    </p>
  </section>

  <!-- Keyboard Shortcuts -->
  <section class="card bg-surface-lowest border p-1-half">
    <h4 class="bold mb-1">Keyboard Shortcuts</h4>
    <div class="flex-col gap-1">
      {#each shortcuts as section}
        <div class="rhythm-compact">
          <h5 class="micro muted uppercase bold tracking-wider mb-half">
            {section.category}
          </h5>
          <div class="flex-col gap-quarter">
            {#each section.items as item}
              <div
                class="flex justify-between items-center py-quarter border-bottom border-subtle"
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
  </section>
</div>

<style>
  .protocol-content h5 {
    font-size: var(--size-sm);
    color: var(--color-accent);
    line-height: var(--line-tight, 1.25);
    margin: 0 0 var(--space-d6) 0 !important;
  }

  .protocol-content .desc {
    font-size: var(--size-xs);
    line-height: var(--line-normal, 1.45);
    margin: 0 !important;
  }

  .last-no-border:last-child {
    border-bottom: none !important;
    padding-bottom: 0 !important;
  }

</style>
