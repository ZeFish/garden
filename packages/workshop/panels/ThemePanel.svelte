<script>
  import { getContext } from "svelte";
  import Section from "./Section.svelte";
  const ws = getContext("workshop");
</script>

<Section id="theme" title="Theme">
  <div class="workshop-field">
    <label class="workshop-field-label" for="workshop-preset">Preset</label>
    <select
      id="workshop-preset"
      class="small w-full"
      value={ws.theme}
      onchange={ws.onThemeChange}
    >
      {#each ws.THEMES as t (t.value)}
        <option value={t.value} selected={t.value === ws.theme}
          >{t.label}</option
        >
      {/each}
    </select>
  </div>
</Section>
