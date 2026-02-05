<script>
    import { extensions } from "virtual:standard/components";

    let { id, props = {} } = $props();

    const entries = $derived(extensions[id] || []);
</script>

{#each entries as entry (entry.pluginId)}
    {#if entry.component}
        <entry.component {...props} {...entry.meta || {}} />
    {/if}
{/each}
