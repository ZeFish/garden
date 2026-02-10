<script>
  import { extensions } from "virtual:stnd/components";

  let { id, props = {} } = $props();

  const entries = $derived(extensions[id] || []);
</script>

{#each entries as entry (entry.folioId)}
  {#if entry.component}
    <entry.component {...props} {...entry.meta || {}} />
  {/if}
{/each}
