<script>
  /**
   * @component ColorPicker
   * @description The inline OKLCH picker for one colour role. It shows only while that role is
   * the active one, with its hex value and the presets for the role.
   *
   * @property {string} role - The colour role it edits ("bg", "fg", "accent"…).
   */
  import { getContext } from "svelte";
  import { slide } from "@stnd/ui/transitions.js";
  import { PRESETS } from "../lib/presets.js";
  import { roleLabel } from "../lib/roles.js";

  let { role } = $props();
  const ws = getContext("workshop");
</script>

{#if ws.activePicker === role}
  {@const color = ws.colors[role]}
  {@const presets = PRESETS[role] ?? []}
  <div class="workshop-picker-panel" transition:slide>
    <header class="flex items-center justify-between">
      <span>
        <strong class="workshop-picker-role">{roleLabel(role)}</strong>
        <code>{color.hex}</code>
      </span>
      <span class="flex items-center">
        <button
          type="button"
          class="smaller ghost"
          title="Toggle output format (OKLCH or Hex)"
          onclick={() => {
            ws.pickerFormat = ws.pickerFormat === "oklch" ? "hex" : "oklch";
            ws.updateColorFromOklch(role, color);
          }}
        >
          {ws.pickerFormat.toUpperCase()}
        </button>
        {#if ws.hasEyeDropper}
          <button type="button" class="smaller icon ghost" title="Pick color from screen" onclick={() => ws.pickWithEyeDropper(role)}>
            <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="m14 7 3 3m-8.5 8.5L4 20l1.5-4.5L14 7l3 3L8.5 18.5Z" />
            </svg>
          </button>
        {/if}
        <button type="button" class="smaller icon ghost" title="Close color picker" aria-label="Close color picker" onclick={() => (ws.activePicker = null)}>
          ✕
        </button>
      </span>
    </header>

    <!-- Lightness (up) by chroma (right), at the current hue -->
    <div
      class="workshop-plane"
      role="slider"
      tabindex="0"
      aria-label="Lightness and chroma"
      aria-valuemin="0"
      aria-valuemax="100"
      aria-valuenow={Math.round(color.L * 100)}
      onpointerdown={ws.onPlanePointerDown}
      onpointermove={ws.onPlanePointerMove}
      onpointerup={ws.onPlanePointerUp}
    >
      <canvas bind:this={ws.pickerCanvasEl} width="240" height="110"></canvas>
      <span
        class="workshop-thumb"
        style="left: {(color.C / ws.MAX_CHROMA) * 100}%; top: {(1 - color.L) * 100}%; background-color: {color.hex}"
      ></span>
    </div>

    <div class="workshop-row">
      <label for="workshop-picker-L">L</label>
      <input
        id="workshop-picker-L"
        type="range"
        min="0"
        max="1"
        step="0.005"
        value={color.L}
        style="background: linear-gradient(to right, oklch(0 {color.C} {color.h}), oklch(0.5 {color.C} {color.h}), oklch(1 {color.C} {color.h}))"
        oninput={(e) => ws.onSliderInput(role, "L", e)}
      />
      <output for="workshop-picker-L">{Math.round(color.L * 100)}%</output>
    </div>
    <div class="workshop-row">
      <label for="workshop-picker-C">C</label>
      <input
        id="workshop-picker-C"
        type="range"
        min="0"
        max={ws.MAX_CHROMA}
        step="0.002"
        value={color.C}
        style="background: linear-gradient(to right, oklch({color.L} 0 {color.h}), oklch({color.L} {ws.MAX_CHROMA * 0.5} {color.h}), oklch({color.L} {ws.MAX_CHROMA} {color.h}))"
        oninput={(e) => ws.onSliderInput(role, "C", e)}
      />
      <output for="workshop-picker-C">{color.C.toFixed(3)}</output>
    </div>
    <div class="workshop-row">
      <label for="workshop-picker-H">H</label>
      <input id="workshop-picker-H" class="workshop-hue" type="range" min="0" max="360" step="1" value={color.h} oninput={(e) => ws.onSliderInput(role, "h", e)} />
      <output for="workshop-picker-H">{Math.round(color.h)}°</output>
    </div>

    <!-- Presets (the seeds have them; the palette hues do not) -->
    {#if presets.length}
      <div class="workshop-picker-presets">
        {#each presets as preset}
          <button
            type="button"
            class="workshop-swatch small"
            title={preset.label}
            aria-label={preset.label}
            style="background-color: {preset.value}"
            onclick={() => ws.applyPreset(role, preset.value)}
          ></button>
        {/each}
      </div>
    {/if}
  </div>
{/if}
