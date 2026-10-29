<script>
  /**
   * @component ColorModeToggle
   * @description The switch for the colour mode: auto (the system decides), light or dark. As a
   * `button` it is one row that cycles through the three; as a `segmented` group it shows them
   * side by side. It sets `data-color-mode` on the page and remembers the choice (see
   * `color-mode.js`), and it follows the page if something else changes the mode (a launcher
   * command, another switch). In a folded sidebar, hide `.color-mode-label` and only the icon
   * shows.
   *
   * @property {"button" | "segmented"} [variant] - One button that cycles, or three side by side. Defaults to "button".
   * @property {{ name?: string, auto?: string, light?: string, dark?: string }} [labels] - The words, for another language.
   * @property {boolean} [showLabel] - Write the current mode next to the icon (button variant). Defaults to true.
   * @property {"local" | "none"} [storage] - "none" when the host keeps the choice itself, on an account for one.
   * @property {(mode: "auto" | "light" | "dark") => void} [onchange] - Called after the person changes the mode.
   * @property {string} [class] - Extra classes.
   *
   * @example svelte
   * <ColorModeToggle />
   * <ColorModeToggle variant="segmented" labels={{ name: "Thème", auto: "Auto", light: "Clair", dark: "Sombre" }} />
   */
  import { onMount } from "svelte";
  import Icon from "@stnd/icon/Icon.svelte";
  import { MODES, nextMode, readMode, setMode, watchMode } from "./color-mode.js";

  let {
    variant = "button",
    labels = {},
    showLabel = true,
    storage = "local",
    onchange = undefined,
    class: className = "",
  } = $props();

  const words = $derived({ name: "Color mode", auto: "Auto", light: "Light", dark: "Dark", ...labels });
  const ICONS = { auto: "ph:circle-half", light: "ph:sun", dark: "ph:moon" };

  // The server cannot know the person's choice: start from "auto" and take the real one on mount.
  let mode = $state("auto");

  onMount(() => {
    mode = readMode();
    return watchMode((next) => (mode = next));
  });

  /** @param {"auto" | "light" | "dark"} next */
  function choose(next) {
    mode = setMode(next, { storage });
    onchange?.(mode);
  }

  const next = $derived(nextMode(mode));
</script>

{#if variant === "segmented"}
  <div class={["btn-group", "color-mode", className]} role="group" aria-label={words.name}>
    {#each MODES as m (m)}
      <button
        type="button"
        class="small"
        aria-pressed={mode === m}
        aria-label={words[m]}
        data-tooltip={words[m]}
        onclick={() => choose(m)}
      >
        <Icon icon={ICONS[m]} width="1.15em" height="1.15em" />
      </button>
    {/each}
  </div>
{:else}
  <button
    type="button"
    class={["item", "color-mode", className]}
    data-mode={mode}
    aria-label="{words.name}: {words[mode]}"
    title="{words.name}: {words[mode]} ({words[next]} next)"
    onclick={() => choose(next)}
  >
    <Icon icon={ICONS[mode]} width="1.25em" height="1.25em" />
    {#if showLabel}<span class="color-mode-label">{words[mode]}</span>{/if}
  </button>
{/if}

<style>
  .color-mode-label {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
