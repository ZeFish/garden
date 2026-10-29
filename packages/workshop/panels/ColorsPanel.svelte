<script>
  /**
   * @component ColorsPanel
   * @description The Workshop's colour tab: the scheme (auto, light or dark), the contrast of
   * the foreground over the background, the three seed colours (each opening a
   * `ColorPicker`) and the palette they produce.
   */
  import { getContext } from "svelte";
  import Section from "./Section.svelte";
  import ColorPicker from "./ColorPicker.svelte";
  import { SEED_ROLES, PALETTE_ROLES, roleLabel } from "../lib/roles.js";
  import { oklchToRgb } from "../lib/color.js";
  import { contrastRatio, contrastGrade } from "../lib/contrast.js";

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

  // Contrast of every colour against the background, in the scheme being shown.
  const rgbOf = ({ L, C, h }) => oklchToRgb(L, C, h);
  const contrasts = $derived(
    ["fg", "accent", ...PALETTE_ROLES].map((role) => {
      const ratio = contrastRatio(rgbOf(ws.colors[role]), rgbOf(ws.colors.bg));
      return { role, label: role === "fg" ? "Text" : roleLabel(role), ratio, grade: contrastGrade(ratio) };
    }),
  );
</script>

<Section id="scheme" title="Scheme">
  <div class="btn-group" role="group" aria-label="Color scheme">
    {#each SCHEMES as [value, label]}
      <button type="button" class="small" aria-pressed={ws.userScheme === value} onclick={() => (ws.userScheme = value)}>
        {label}
      </button>
    {/each}
  </div>
  <p class="text-muted text-sm no-rhythm">
    Showing {ws.scheme}{ws.userScheme === "auto" ? ", following the system" : ""}.
  </p>
</Section>

<Section id="contrast" title="Contrast">
  <dl class="workshop-facts">
    {#each contrasts as { role, label, ratio, grade } (role)}
      <dt>{label}</dt>
      <dd data-grade={grade}>{ratio.toFixed(1)} : 1 · {grade}</dd>
    {/each}
  </dl>
  <p class="text-muted text-sm no-rhythm">Against the background, WCAG 2. “AA large” is for large or bold text only.</p>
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
  <div class="workshop-row wide">
    <label for={rowId(role)}>{roleLabel(role)}</label>
    <div class="workshop-color">
      <button
        type="button"
        class="workshop-swatch"
        aria-pressed={ws.activePicker === role}
        style="background-color: {ws.colors[role].hex}"
        title="Toggle the OKLCH picker for {roleLabel(role).toLowerCase()}"
        aria-label="Pick {roleLabel(role).toLowerCase()} color"
        onclick={() => ws.toggleColorPicker(role)}
      ></button>
      <input
        id={rowId(role)}
        type="text"
        class="small"
        value={ws.colors[role].css}
        spellcheck="false"
        placeholder={PLACEHOLDER[role] ?? "e.g. oklch(0.6 0.2 27)"}
        oninput={(e) => ws.onColorText(role, e)}
      />
    </div>
  </div>
  <ColorPicker {role} />
{/snippet}
