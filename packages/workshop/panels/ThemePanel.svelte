<script>
  /**
   * @component ThemePanel
   * @description The theme preset picker of the Workshop: a select of the available themes.
   */
  import { getContext } from "svelte";
  import Section from "./Section.svelte";
  const ws = getContext("workshop");
</script>

<Section id="theme" title="Theme">
  <div class="workshop-row wide">
    <label for="workshop-preset">Preset</label>
    <select id="workshop-preset" class="small" value={ws.theme} onchange={ws.onThemeChange}>
      {#each ws.THEMES as t (t.value)}
        <option value={t.value} selected={t.value === ws.theme}>{t.label}</option>
      {/each}
    </select>
  </div>
</Section>
