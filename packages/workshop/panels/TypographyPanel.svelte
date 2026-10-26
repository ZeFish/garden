<script>
  import { getContext } from "svelte";
  import Section from "./Section.svelte";
  import Slider from "./Slider.svelte";
  import Combobox from "@stnd/ui/Combobox.svelte";
  import { loadGoogleFont } from "../lib/google-fonts.js";
  const ws = getContext("workshop");
</script>

<Section id="typography" title="Typography">
  {#snippet fontField(inputId, labelText, token, currentValue)}
    <div class="workshop-row wide">
      <label for={inputId}>{labelText}</label>
      <Combobox
        options={ws.FONTS.map((f) => ({ label: f, value: f }))}
        value={(currentValue || "").split(",")[0].trim().replace(/^"|"$/g, "")}
        placeholder="Font family or Google Font"
        searchPlaceholder="Search fonts..."
        emptyText="No fonts found."
        allowCustom={true}
        preview={true}
        previewDebounce={60}
        loadFont={(name) => loadGoogleFont(name, ws.FONTS)}
        class="workshop-font-combobox"
        aria-controls={inputId}
        onpreview={(e) => ws.previewFont(token, e.detail?.value, currentValue)}
        onchange={(e) => ws.selectFont(token, e.detail?.value)}
      />
    </div>
  {/snippet}

  {@render fontField("workshop-font-body", "Body", "--font-text", ws.fontText)}
  {@render fontField("workshop-font-head", "Headings", "--font-header", ws.fontHeader)}
  {@render fontField("workshop-font-ui", "Interface", "--font-interface", ws.fontInterface)}
  {@render fontField("workshop-font-mono", "Monospace", "--font-monospace", ws.fontMono)}

  <Slider id="workshop-font-size" label="Font size" value={ws.fontSize} min={0.75} max={1.5} step={0.05}
    format={(v) => `${v.toFixed(2)}rem`} oninput={ws.onFontSizeInput} />
  <Slider id="workshop-line-height" label="Density" value={ws.lineHeight} min={1.35} max={1.75} step={0.05}
    title="--density: sets vertical cadence and line-height (1.35 to 1.75)" oninput={ws.onLineHeightInput} />
  <Slider id="workshop-ratio" label="Ratio" value={ws.ratio} min={1} max={2} step={0.01}
    title="--ratio: modular scale factor" oninput={ws.onRatioInput} />
  <Slider id="workshop-gap-body" label="Body gap" value={ws.gapBody} min={0} max={4} step={0.25}
    format={(v) => `${v.toFixed(2)}x`} oninput={ws.onGapInput} />
  <Slider id="workshop-rhythm-gap" label="Block rhythm" value={ws.rhythmGap} min={1} max={4} step={0.25}
    title="--rhythm-block-scale: the space around tables, cards and figures, as a multiple of the text gap"
    format={(v) => `${v.toFixed(2)}x`} oninput={ws.onRhythmGapInput} />
  <Slider id="workshop-radius" label="Radius" value={ws.radius} min={0} max={4} step={0.25}
    format={(v) => `${v.toFixed(2)}x`} oninput={ws.onRadiusInput} />
</Section>
