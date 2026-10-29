<script>
  /**
   * @component InfoPanel
   * @description The Workshop's info tab: facts about the page (breakpoint, version), the debug
   * layers, a search of the documentation (debounced, one request at a time) and
   * the theme picker.
   */
  import { getContext, onDestroy } from "svelte";
  import Section from "./Section.svelte";
  import ThemePanel from "./ThemePanel.svelte";
  import { breakpointName } from "../lib/scale.js";
  import { LAYERS } from "../debug.js";
  import { searchDocs, docsSearchUrl, DOCS_ORIGIN } from "../lib/docs-search.js";

  const ws = getContext("workshop");

  // Docs search: debounced, one request in flight at a time.
  let query = $state("");
  let results = $state([]);
  let status = $state("idle"); // idle | loading | done | error
  let timer;
  let controller;

  function onSearchInput(e) {
    query = e.target.value;
    clearTimeout(timer);
    controller?.abort();
    if (!query.trim()) {
      results = [];
      status = "idle";
      return;
    }
    status = "loading";
    timer = setTimeout(runSearch, 250);
  }

  async function runSearch() {
    controller = new AbortController();
    try {
      results = await searchDocs(query, { signal: controller.signal });
      status = "done";
    } catch (error) {
      if (error?.name === "AbortError") return;
      results = [];
      status = "error";
    }
  }

  onDestroy(() => {
    clearTimeout(timer);
    controller?.abort();
  });
</script>

<ThemePanel />

<Section id="page" title="Page">
  <dl class="workshop-facts">
    <dt>Viewport</dt>
    <dd>{ws.viewportW}px · {breakpointName(ws.viewportW)}</dd>
    <dt>Scheme</dt>
    <dd>{ws.scheme}{ws.userScheme === "auto" ? " (auto)" : ""}</dd>
    <dt>Theme</dt>
    <dd>{ws.theme || "none"}</dd>
    {#if ws.version}
      <dt>Standard</dt>
      <dd>v{ws.version}</dd>
    {/if}
  </dl>
</Section>

<Section id="debug" title="Debug">
  <label class="flex items-center justify-between">
    <span><input id="workshop-debug-overlays" type="checkbox" role="switch" checked={ws.debug} onchange={(e) => ws.setDebug(e.target.checked)} /> Debug layer</span>
    <kbd>⇧⌘D</kbd>
  </label>
  <div class="workshop-guides" role="group" aria-label="Debug guides">
    {#each LAYERS as guide (guide.id)}
      <label class="flex items-center justify-between" title={guide.hint}>
        <span>
          <input
            type="checkbox"
            role="switch"
            disabled={!ws.debug}
            checked={!ws.guidesOff.includes(guide.id)}
            onchange={(e) => ws.setGuide(guide.id, e.target.checked)}
          />
          {guide.label}
        </span>
        {#if guide.script}<span class="text-muted text-sm">measured</span>{/if}
      </label>
    {/each}
  </div>
  <button type="button"
    class="small secondary"
    onclick={async () => {
      await ws.resetPreferences();
      window.toast?.("Preferences cleared", "info");
    }}
  >
    Clear Preferences
  </button>
</Section>

<Section id="docs" title="Docs">
  <input
    type="search"
    class="small"
    placeholder="Search the Standard docs…"
    aria-label="Search the Standard docs"
    autocomplete="off"
    spellcheck="false"
    value={query}
    oninput={onSearchInput}
  />

  {#if status === "loading"}
    <p class="text-muted text-sm no-rhythm">Searching…</p>
  {:else if status === "error"}
    <p class="text-muted text-sm no-rhythm">
      The docs search is unreachable.
      <a href={docsSearchUrl(query)} target="_blank" rel="noopener">Open it on stnd.build ↗</a>
    </p>
  {:else if status === "done" && results.length === 0}
    <p class="text-muted text-sm no-rhythm">No page matches “{query}”.</p>
  {/if}

  {#if results.length}
    <ul class="list no-rhythm workshop-results">
      {#each results as result (result.url)}
        <li>
          <a class="item" href={result.url} target="_blank" rel="noopener" title={result.description}>
            <span class="panel-label">{result.title}</span>
            {#if result.chapter}<span class="panel-count">{result.chapter}</span>{/if}
          </a>
        </li>
      {/each}
    </ul>
    <p class="text-sm no-rhythm"><a href={docsSearchUrl(query)} target="_blank" rel="noopener">All results ↗</a></p>
  {/if}

  <ul class="list no-rhythm">
    <li><a href="{DOCS_ORIGIN}/manual/" target="_blank" rel="noopener" class="item"><span class="panel-label">Manual</span> ↗</a></li>
    <li><a href="{DOCS_ORIGIN}/studio" target="_blank" rel="noopener" class="item"><span class="panel-label">Studio</span> ↗</a></li>
  </ul>
</Section>
