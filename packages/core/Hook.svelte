<script>
  /**
   * @component Hook
   * @description The Svelte twin of `Hook.astro`: renders the components registered for a zone,
   * with the same scope rules. It exists because Astro cannot resolve dynamically
   * hydrated imports (the "NoMatchingImport" error); this gives it a statically
   * analyzable entry point, and it is the path `stnd:client` takes.
   *
   * @property {string} zone - The zone id to render into.
   * @property {Record<string, any>} [props] - Props passed to every component of the zone.
   * @property {string[]} [activeScopes] - The scopes that are active; an entry whose
   *   `meta.scope` is not among them is skipped.
   *
   * @example svelte
   * <Hook zone="footer" props={{ locale }} />
   */
    import { extensions } from "virtual:stnd/components";

  let { zone, props = {}, activeScopes = undefined } = $props();

  function isEntryVisible(entry) {
    const requiredScope = entry?.meta?.scope;
    if (!requiredScope) return true;
    if (!activeScopes) return true;
    const required = Array.isArray(requiredScope) ? requiredScope : [requiredScope];
    return required.every((s) => activeScopes.includes(s));
  }

  // Get components for this zone, honoring the same scope contract as Hook.astro
  // (this is the path `stnd:client` actually takes — see StndInit.astro).
  const entries = $derived((extensions[zone] || []).filter(isEntryVisible));
</script>

{#each entries as entry (entry.moduleId)}
  {#if entry.component}
    <entry.component
      {...props}
      {...entry.meta || {}}
      data-hook-zone={zone}
      data-module-id={entry.moduleId}
    />
  {/if}
{/each}
