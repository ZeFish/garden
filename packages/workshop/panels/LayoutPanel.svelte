<script>
  /**
   * @component LayoutPanel
   * @description The Workshop's layout tab: sliders for the page measures, the shape (radii)
   * and the motion, one `Slider` per control declared in `lib/layout.js`.
   */
  import { getContext } from "svelte";
  import Section from "./Section.svelte";
  import Slider from "./Slider.svelte";
  import { LAYOUT_CONTROLS, LAYOUT_GROUPS } from "../lib/layout.js";

  const ws = getContext("workshop");
  const controlsOf = (group) => LAYOUT_CONTROLS.filter((c) => c.group === group);
  const slug = (id) => id.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
</script>

{#snippet controls(group)}
  {#each controlsOf(group) as control (control.id)}
    <Slider
      id="workshop-{slug(control.id)}"
      label={control.label}
      title={control.token}
      value={ws.layout[control.id]}
      min={control.min}
      max={control.max}
      step={control.step}
      format={(v) => `${v}${control.unit}`}
      oninput={(e) => ws.onLayoutInput(control.id, e)}
    />
  {/each}
{/snippet}

<Section id="layout-page" title="Page">
  {@render controls("page")}
  <label class="flex items-center justify-between" title="Put .left on every .prose container: the reading column hugs the left edge">
    <span>
      <input id="workshop-prose-left" type="checkbox" role="switch" disabled={!ws.hasProse} checked={ws.proseLeft} onchange={(e) => ws.setProseLeft(e.target.checked)} />
      Align the reading column left
    </span>
    <code>.prose.left</code>
  </label>
  <Slider id="workshop-gap-body" label="Page padding" title="--page-padding, as a multiple of the base space" value={ws.gapBody} min={0} max={4} step={0.25}
    format={(v) => `${v.toFixed(2)}x`} oninput={ws.onGapInput} />
  <Slider id="workshop-rhythm-gap" label="Block rhythm" value={ws.rhythmGap} min={1} max={4} step={0.25}
    title="--rhythm-block-scale: the space around tables, cards and figures, as a multiple of the text gap"
    format={(v) => `${v.toFixed(2)}x`} oninput={ws.onRhythmGapInput} />
</Section>

<Section id="layout-shape" title="Shape">
  <Slider id="workshop-radius" label="Radius" title="--radius, as a multiple of the base space" value={ws.radius} min={0} max={4} step={0.25}
    format={(v) => `${v.toFixed(2)}x`} oninput={ws.onRadiusInput} />
  {@render controls("shape")}
</Section>

<Section id="layout-motion" title="Motion">
  {@render controls("motion")}
</Section>
