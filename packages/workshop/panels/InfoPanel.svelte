<script>
  import { getContext, onDestroy } from "svelte";
  import Section from "./Section.svelte";
  import ThemePanel from "./ThemePanel.svelte";
  import { breakpointName } from "../lib/scale.js";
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
    <div>
      <dt>Viewport</dt>
      <dd>{ws.viewportW}px · {breakpointName(ws.viewportW)}</dd>
    </div>
    <div>
      <dt>Scheme</dt>
      <dd>{ws.scheme}{ws.userScheme === "auto" ? " (auto)" : ""}</dd>
    </div>
    <div>
      <dt>Theme</dt>
      <dd>{ws.theme || "none"}</dd>
    </div>
    {#if ws.version}
      <div>
        <dt>Standard</dt>
        <dd>v{ws.version}</dd>
      </div>
    {/if}
  </dl>
</Section>

<Section id="debug" title="Debug">
  <label class="workshop-toggle" for="workshop-debug-overlays">
    <input
      id="workshop-debug-overlays"
      type="checkbox"
      checked={ws.debug}
      onchange={(e) => ws.setDebug(e.target.checked)}
    />
    <span>Debug layer</span>
    <kbd>⇧⌘D</kbd>
  </label>
  <div class="workshop-field mt-half">
    <button
      class="small secondary w-full"
      onclick={async () => {
        await ws.resetPreferences();
        window.toast?.("Preferences cleared", "info");
      }}
    >
      Clear Preferences
    </button>
  </div>
</Section>

<Section id="docs" title="Docs">
  <div class="workshop-field">
    <input
      type="search"
      class="small w-full"
      placeholder="Search the Standard docs…"
      aria-label="Search the Standard docs"
      autocomplete="off"
      spellcheck="false"
      value={query}
      oninput={onSearchInput}
    />
  </div>

  {#if status === "loading"}
    <p class="workshop-hint">Searching…</p>
  {:else if status === "error"}
    <p class="workshop-hint">
      The docs search is unreachable.
      <a href={docsSearchUrl(query)} target="_blank" rel="noopener">Open it on stnd.build ↗</a>
    </p>
  {:else if status === "done" && results.length === 0}
    <p class="workshop-hint">No page matches “{query}”.</p>
  {/if}

  {#if results.length}
    <ul class="list no-rhythm workshop-results">
      {#each results as result (result.url)}
        <li>
          <a class="item" href={result.url} target="_blank" rel="noopener" title={result.description}>
            <span class="workshop-result-title">{result.title}</span>
            {#if result.chapter}<span class="workshop-result-chapter">{result.chapter}</span>{/if}
          </a>
        </li>
      {/each}
    </ul>
    <p class="workshop-hint">
      <a href={docsSearchUrl(query)} target="_blank" rel="noopener">All results ↗</a>
    </p>
  {/if}

  <ul class="list no-rhythm">
    <li><a href="{DOCS_ORIGIN}/manual/" target="_blank" rel="noopener" class="item">↗ Manual</a></li>
    <li><a href="{DOCS_ORIGIN}/studio" target="_blank" rel="noopener" class="item">↗ Studio</a></li>
  </ul>
</Section>
