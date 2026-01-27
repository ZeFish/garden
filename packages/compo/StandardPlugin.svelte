<script>
    /**
     * StandardPlugin.svelte
     *
     * A Svelte-based proxy for rendering plugin components.
     * This solves the Astro "NoMatchingImport" issue with dynamic hydration
     * by providing a statically analyzable entry point for Astro.
     */
    import { extensions } from "virtual:standard/components";

    let { zone, props = {} } = $props();

    // Get components for this zone
    const entries = $derived(extensions[zone] || []);
</script>

{#each entries as entry (entry.pluginId)}
    {#if entry.component}
        <entry.component
            {...props}
            {...entry.meta || {}}
            data-extension-zone={zone}
            data-extension-plugin={entry.pluginId}
        />
    {/if}
{/each}
