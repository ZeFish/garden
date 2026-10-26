<script>
  import { getContext } from "svelte";
  import { slide } from "@stnd/ui/transitions.js";
  import { PRESETS } from "../lib/presets.js";
  import { roleLabel } from "../lib/roles.js";

  /** The inline OKLCH picker for one colour role; it shows only while that role is the active one. */
  let { role } = $props();
  const ws = getContext("workshop");
</script>

<!-- Custom OKLCH Color Picker Panel -->
{#if ws.activePicker === role}
  {@const curOklch = ws.colors[role]}
  {@const curHex = curOklch.hex}
  {@const presets = PRESETS[role] ?? []}
  <div class="workshop-picker-panel" transition:slide>
    <header>
      <div class="workshop-picker-title">
        <span class="workshop-picker-role"
          >{roleLabel(role)}</span
        >
        <span class="workshop-picker-hex">{curHex}</span>
      </div>
      <div class="workshop-picker-actions">
        <button
          type="button"
          class="smaller ghost"
          title="Toggle output format (OKLCH or Hex)"
          onclick={() => {
            ws.pickerFormat =
              ws.pickerFormat === "oklch" ? "hex" : "oklch";
            ws.updateColorFromOklch(role, curOklch);
          }}
        >
          {ws.pickerFormat.toUpperCase()}
        </button>
        {#if ws.hasEyeDropper}
          <button
            type="button"
            class="smaller icon ghost"
            title="Pick color from screen"
            onclick={() => ws.pickWithEyeDropper(role)}
          >
            <svg
              width="1em"
              height="1em"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path
                d="m14 7 3 3m-8.5 8.5L4 20l1.5-4.5L14 7l3 3L8.5 18.5Z"
              ></path>
            </svg>
          </button>
        {/if}
        <button
          type="button"
          class="smaller icon ghost"
          title="Close color picker"
          onclick={() => (ws.activePicker = null)}
        >
          ✕
        </button>
      </div>
    </header>

    <!-- 2D Lightness x Chroma Color Plane -->
    <div
      class="workshop-plane-wrapper"
      role="slider"
      tabindex="0"
      aria-label="Lightness and Chroma 2D plane"
      aria-valuemin="0"
      aria-valuemax="100"
      aria-valuenow={Math.round(curOklch.L * 100)}
      onpointerdown={ws.onPlanePointerDown}
      onpointermove={ws.onPlanePointerMove}
      onpointerup={ws.onPlanePointerUp}
    >
      <canvas
        bind:this={ws.pickerCanvasEl}
        width="240"
        height="110"
        class="workshop-plane-canvas"
      ></canvas>
      <div
        class="workshop-plane-thumb"
        style="left: {(curOklch.C / ws.MAX_CHROMA) *
          100}%; top: {(1 - curOklch.L) *
          100}%; background-color: {curHex};"
      ></div>
    </div>

    <!-- Perceptual OKLCH Sliders -->
    <div class="workshop-picker-sliders">
      <!-- Lightness Slider -->
      <div class="workshop-picker-slider-row">
        <span class="workshop-slider-label">L</span>
        <input
          type="range"
          min="0"
          max="1"
          step="0.005"
          value={curOklch.L}
          style="background: linear-gradient(to right, oklch(0 {curOklch.C} {curOklch.h}), oklch(0.5 {curOklch.C} {curOklch.h}), oklch(1 {curOklch.C} {curOklch.h}));"
          oninput={(e) => ws.onSliderInput(role, "L", e)}
        />
        <span class="workshop-slider-val"
          >{Math.round(curOklch.L * 100)}%</span
        >
      </div>

      <!-- Chroma Slider -->
      <div class="workshop-picker-slider-row">
        <span class="workshop-slider-label">C</span>
        <input
          type="range"
          min="0"
          max={ws.MAX_CHROMA}
          step="0.002"
          value={curOklch.C}
          style="background: linear-gradient(to right, oklch({curOklch.L} 0 {curOklch.h}), oklch({curOklch.L} {ws.MAX_CHROMA *
            0.5} {curOklch.h}), oklch({curOklch.L} {ws.MAX_CHROMA} {curOklch.h}));"
          oninput={(e) => ws.onSliderInput(role, "C", e)}
        />
        <span class="workshop-slider-val">{curOklch.C.toFixed(3)}</span>
      </div>

      <!-- Hue Slider -->
      <div class="workshop-picker-slider-row">
        <span class="workshop-slider-label">H</span>
        <input
          type="range"
          class="workshop-range-h"
          min="0"
          max="360"
          step="1"
          value={curOklch.h}
          oninput={(e) => ws.onSliderInput(role, "h", e)}
        />
        <span class="workshop-slider-val">{Math.round(curOklch.h)}°</span>
      </div>
    </div>

    <!-- Presets (the seeds have them; the palette hues do not) -->
    {#if presets.length}
      <div class="workshop-picker-presets">
        {#each presets as p}
          <button
            type="button"
            class="workshop-preset-dot"
            title={p.label}
            style="background-color: {p.value};"
            onclick={() => ws.applyPreset(role, p.value)}
          ></button>
        {/each}
      </div>
    {/if}
  </div>
{/if}
