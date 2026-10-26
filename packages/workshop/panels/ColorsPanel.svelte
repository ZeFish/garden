<script>
  import { getContext } from "svelte";
  import Section from "./Section.svelte";
  import ColorPicker from "./ColorPicker.svelte";
  const ws = getContext("workshop");
</script>

<Section id="colors" title="Colors">
  <div class="workshop-field">
    <label class="workshop-field-label" for="workshop-bg-text">Background</label>
    <div class="workshop-color-row">
      <button
        type="button"
        class="workshop-swatch"
        class:active={ws.activePicker === "bg"}
        style="background-color: {ws.seedBgHex};"
        title="Toggle OKLCH background picker"
        onclick={() => ws.toggleColorPicker("bg")}
        aria-label="Pick background color"
      ></button>
      <input
        id="workshop-bg-text"
        type="text"
        class="small w-full"
        value={ws.seedBg}
        spellcheck="false"
        placeholder="e.g. oklch(0.23 0.02 67)"
        oninput={(e) => ws.onColorText("bg", e)}
      />
    </div>
  </div>

  <div class="workshop-field">
    <label class="workshop-field-label" for="workshop-fg-text">Foreground</label>
    <div class="workshop-color-row">
      <button
        type="button"
        class="workshop-swatch"
        class:active={ws.activePicker === "fg"}
        style="background-color: {ws.seedFgHex};"
        title="Toggle OKLCH foreground picker"
        onclick={() => ws.toggleColorPicker("fg")}
        aria-label="Pick foreground color"
      ></button>
      <input
        id="workshop-fg-text"
        type="text"
        class="small w-full"
        value={ws.seedFg}
        spellcheck="false"
        placeholder="e.g. oklch(0.27 0 0)"
        oninput={(e) => ws.onColorText("fg", e)}
      />
    </div>
  </div>

  <div class="workshop-field">
    <label class="workshop-field-label" for="workshop-accent-text">Accent</label>
    <div class="workshop-color-row">
      <button
        type="button"
        class="workshop-swatch"
        class:active={ws.activePicker === "accent"}
        style="background-color: {ws.seedAccentHex};"
        title="Toggle OKLCH accent picker"
        onclick={() => ws.toggleColorPicker("accent")}
        aria-label="Pick accent color"
      ></button>
      <input
        id="workshop-accent-text"
        type="text"
        class="small w-full"
        value={ws.seedAccent}
        spellcheck="false"
        placeholder="e.g. oklch(0.65 0.22 355)"
        oninput={(e) => ws.onColorText("accent", e)}
      />
    </div>
  </div>

  <ColorPicker />
</Section>
