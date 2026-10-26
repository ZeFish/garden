<script>
  import { getContext } from "svelte";
  import Section from "./Section.svelte";
  import Combobox from "@stnd/ui/Combobox.svelte";
  import { loadGoogleFont } from "../lib/google-fonts.js";
  const ws = getContext("workshop");
</script>

<Section id="typography" title="Typography">
  {#snippet fontField(inputId, labelText, token, currentValue)}
    <div class="workshop-field workshop-font-field">
      <label class="workshop-field-label" for={inputId}>{labelText}</label>

      <Combobox
        options={ws.FONTS.map((f) => ({ label: f, value: f }))}
        value={(currentValue || "")
          .split(",")[0]
          .trim()
          .replace(/^"|"$/g, "")}
        placeholder="Font family or Google Font"
        searchPlaceholder="Search fonts..."
        emptyText="No fonts found."
        allowCustom={true}
        preview={true}
        previewDebounce={60}
        loadFont={(name) => loadGoogleFont(name, ws.FONTS)}
        class="workshop-font-combobox"
        aria-controls={inputId}
        onpreview={(e) =>
          ws.previewFont(token, e.detail?.value, currentValue)}
        onchange={(e) => {
          ws.selectFont(token, e.detail?.value);
        }}
      />
    </div>
  {/snippet}

  {@render fontField(
    "workshop-font-body",
    "Body",
    "--font-text",
    ws.fontText,
  )}
  {@render fontField(
    "workshop-font-head",
    "Headings",
    "--font-header",
    ws.fontHeader,
  )}
  {@render fontField(
    "workshop-font-ui",
    "Interface",
    "--font-interface",
    ws.fontInterface,
  )}
  {@render fontField(
    "workshop-font-mono",
    "Monospace",
    "--font-monospace",
    ws.fontMono,
  )}
  <div class="workshop-field">
    <label class="workshop-field-label" for="workshop-font-size"
      >Font Size</label
    >
    <div class="workshop-slider-wrapper">
      <input
        id="workshop-font-size"
        type="range"
        value={ws.fontSize}
        min="0.75"
        max="1.5"
        step="0.05"
        style="--slider-value: {((ws.fontSize - 0.75) / (1.5 - 0.75)) * 100}%;"
        oninput={ws.onFontSizeInput}
      />
      <span class="workshop-readout">{ws.fontSize.toFixed(2)}rem</span>
    </div>
  </div>
  <div class="workshop-field">
    <label class="workshop-field-label" for="workshop-line-height"
      >Density</label
    >
    <div class="workshop-slider-wrapper">
      <input
        id="workshop-line-height" title="--density: sets vertical cadence and line-height (1.35 to 1.75)"
        type="range"
        value={ws.lineHeight}
        min="1.35"
        max="1.75"
        step="0.05"
        style="--slider-value: {((ws.lineHeight - 1.35) / (1.75 - 1.35)) * 100}%;"
        oninput={ws.onLineHeightInput}
      />
      <span class="workshop-readout">{ws.lineHeight.toFixed(2)}</span>
    </div>
  </div>
  <div class="workshop-field">
    <label class="workshop-field-label" for="workshop-ratio"
      >Ratio</label
    >
    <div class="workshop-slider-wrapper">
      <input
        id="workshop-ratio" title="--ratio: modular scale factor"
        type="range"
        value={ws.ratio}
        min="1"
        max="2"
        step="0.01"
        style="--slider-value: {((ws.ratio - 1) / (2 - 1)) * 100}%;"
        oninput={ws.onRatioInput}
      />
      <span class="workshop-readout">{ws.ratio.toFixed(2)}</span>
    </div>
  </div>
  <div class="workshop-field">
    <label class="workshop-field-label" for="workshop-gap-body">Body Gap</label>
    <div class="workshop-slider-wrapper">
      <input
        id="workshop-gap-body"
        type="range"
        value={ws.gapBody}
        min="0"
        max="4"
        step="0.25"
        style="--slider-value: {((ws.gapBody - 0) / (4 - 0)) * 100}%;"
        oninput={ws.onGapInput}
      />
      <span class="workshop-readout">{ws.gapBody.toFixed(2)}x</span>
    </div>
  </div>
  <div class="workshop-field">
    <label class="workshop-field-label" for="workshop-rhythm-gap"
      >Block rhythm</label
    >
    <div class="workshop-slider-wrapper">
      <input
        id="workshop-rhythm-gap" title="--rhythm-block-scale: the space around tables, cards and figures, as a multiple of the text gap"
        type="range"
        value={ws.rhythmGap}
        min="1"
        max="4"
        step="0.25"
        style="--slider-value: {((ws.rhythmGap - 1) / (4 - 1)) * 100}%;"
        oninput={ws.onRhythmGapInput}
      />
      <span class="workshop-readout">{ws.rhythmGap.toFixed(2)}x</span>
    </div>
  </div>
  <div class="workshop-field">
    <label class="workshop-field-label" for="workshop-radius">Radius</label>
    <div class="workshop-slider-wrapper">
      <input
        id="workshop-radius"
        type="range"
        value={ws.radius}
        min="0"
        max="4"
        step="0.25"
        style="--slider-value: {((ws.radius - 0) / (4 - 0)) * 100}%;"
        oninput={ws.onRadiusInput}
      />
      <span class="workshop-readout">{ws.radius.toFixed(2)}x</span>
    </div>
  </div>
</Section>
