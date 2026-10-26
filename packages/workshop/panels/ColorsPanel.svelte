<script>
  import { getContext } from "svelte";
  import Section from "./Section.svelte";
  import ColorPicker from "./ColorPicker.svelte";
  import { SEED_ROLES, PALETTE_ROLES, roleLabel } from "../lib/roles.js";

  const ws = getContext("workshop");

  const SCHEMES = [
    ["auto", "Auto"],
    ["light", "Light"],
    ["dark", "Dark"],
  ];
  const PLACEHOLDER = {
    bg: "e.g. oklch(0.97 0.01 80)",
    fg: "e.g. oklch(0.27 0 0)",
    accent: "e.g. oklch(0.65 0.22 355)",
  };
  const rowId = (role) => `workshop-${role.replace(":", "-")}-text`;
</script>

<Section id="scheme" title="Scheme">
  <div class="workshop-segmented" role="group" aria-label="Color scheme">
    {#each SCHEMES as [value, label]}
      <button
        type="button"
        class="small"
        aria-pressed={ws.userScheme === value}
        onclick={() => (ws.userScheme = value)}
      >
        {label}
      </button>
    {/each}
  </div>
  <p class="workshop-hint">
    Showing {ws.scheme}{ws.userScheme === "auto" ? ", following the system" : ""}.
  </p>
</Section>

<Section id="colors" title="Colors">
  {#each SEED_ROLES as role (role)}
    {@render colorRow(role)}
  {/each}
</Section>

<Section id="palette" title="Palette">
  {#each PALETTE_ROLES as role (role)}
    {@render colorRow(role)}
  {/each}
</Section>

{#snippet colorRow(role)}
  <div class="workshop-field">
    <label class="workshop-field-label" for={rowId(role)}>{roleLabel(role)}</label>
    <div class="workshop-color-row">
      <button
        type="button"
        class="workshop-swatch"
        class:active={ws.activePicker === role}
        style="background-color: {ws.colors[role].hex};"
        title="Toggle the OKLCH picker for {roleLabel(role).toLowerCase()}"
        aria-label="Pick {roleLabel(role).toLowerCase()} color"
        onclick={() => ws.toggleColorPicker(role)}
      ></button>
      <input
        id={rowId(role)}
        type="text"
        class="small w-full"
        value={ws.colors[role].css}
        spellcheck="false"
        placeholder={PLACEHOLDER[role] ?? "e.g. oklch(0.6 0.2 27)"}
        oninput={(e) => ws.onColorText(role, e)}
      />
    </div>
  </div>
  <ColorPicker {role} />
{/snippet}
