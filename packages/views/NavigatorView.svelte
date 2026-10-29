<script>
  /**
   * @component NavigatorView
   * @description A small web navigator inside the launcher: an address bar over a framed page.
   * A bare address gets `https://` put in front of it. It asks the launcher for
   * its default size unless it was opened on a URL.
   *
   * @property {() => void} [back] - Goes back to the previous launcher view.
   * @property {() => void} [close] - Closes the launcher.
   * @property {string | null} [url] - A page to open straight away.
   * @property {(size: { width: string, height: string }) => void} setSize - Resizes the launcher
   *   window; given by the launcher.
   *
   * @example svelte
   * { trigger: "::navigator", component: "./views/NavigatorView.svelte", meta: { title: "Navigator" } }
   */
  import Icon from "@stnd/icon/Icon.svelte";
  import { onMount } from "svelte";

  let { back, close, url = null, setSize } = $props();

  let inputUrl = $state("");
  let activeUrl = $state("");
  let iframeEl = $state();
  let loading = $state(false);

  // Sync prop changes to local state
  $effect(() => {
    if (url) {
      loadUrl(url);
    } else if (!activeUrl) {
      // Only set default size if we don't have an active URL already
      // and no URL was passed in prop (avoid resizing on minor prop updates if any)
      setSize({ width: "standard", height: "standard" });
    }
  });

  function loadUrl(u) {
    if (!u) return;

    // Auto-prefix https if missing
    let finalUrl = u;
    if (!finalUrl.startsWith("http")) {
      finalUrl = "https://" + finalUrl;
    }

    activeUrl = finalUrl;
    inputUrl = finalUrl;
    loading = true;

    // Request expansion
    setSize({ width: "wide", height: "tall" });
  }

  function handleKeydown(e) {
    if (e.key === "Enter") {
      loadUrl(inputUrl);
    }
  }

  function openExternal() {
    if (activeUrl) window.open(activeUrl, "_blank");
  }
</script>

<div class="navigator-view flex-col h-full">
  <!-- Navbar -->
  <div class="nav-bar flex items-center gap p-half border-bottom">
    <button type="button" class="btn-icon" onclick={back} title="Back">
      <Icon icon="arrow-left" />
    </button>

    <div class="url-bar flex-1 relative">
      <input
        class="url-input"
        type="text"
        bind:value={inputUrl}
        onkeydown={handleKeydown}
        placeholder="Enter website URL..."
      />
      {#if loading}
        <div class="loader-icon">
          <Icon icon="spinner" class="spin" />
        </div>
      {/if}
    </div>

    <button type="button" class="btn-icon" onclick={() => loadUrl(inputUrl)} title="Go">
      <Icon icon="arrow-right" />
    </button>

    <button type="button" class="btn-icon" onclick={openExternal} title="Open in New Tab">
      <Icon icon="external-link" />
    </button>
  </div>

  <!-- Content -->
  <div class="browser-frame flex-1 bg-subtle relative overflow-hidden">
    {#if activeUrl}
      <iframe
        bind:this={iframeEl}
        src={activeUrl}
        title="Navigator"
        class="w-full h-full border-none"
        onload={() => (loading = false)}
        sandbox="allow-same-origin allow-scripts allow-forms allow-popups"
        style="pointer-events: none;"
      ></iframe>
    {:else}
      <div class="placeholder flex-center h-full muted">
        <div class="text-center">
          <div class="mb icon-large"><Icon icon="globe" /></div>
          <div>Enter a URL to browse</div>
        </div>
      </div>
    {/if}
  </div>
</div>

<style>
  .navigator-view {
    display: flex;
    flex-direction: column;
    height: 100%;
    background: var(--color-background);
  }

  .nav-bar {
    background: var(--color-background);
    border-bottom: 1px solid var(--color-border);
  }

  .btn-icon {
    background: transparent;
    border: none;
    padding: var(--space-d2);
    cursor: pointer;
    color: var(--color-foreground);
    border-radius: var(--radius);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .btn-icon:hover {
    background: var(--color-surface);
  }

  .url-bar {
    display: flex;
    align-items: center;
  }

  .url-input {
    width: 100%;
    padding: var(--space-d2) var(--space);
    /* padding-right: var(--space-2); */
    border-radius: var(--radius);
    border: 1px solid var(--color-border);
    background: var(--color-surface-sunken);
    font-family: var(--font-monospace);
    font-size: var(--scale-d2);
  }

  .url-input:focus {
    outline: none;
    border-color: var(--color-accent);
  }

  .loader-icon {
    position: absolute;
    right: var(--space-d2);
    color: var(--color-muted);
    pointer-events: none;
  }

  :global(.spin) {
    animation: spin 1s linear infinite;
  }

  @keyframes spin {
    from {
      transform: rotate(0deg);
    }
    to {
      transform: rotate(360deg);
    }
  }

  .placeholder {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 100%;
    color: var(--color-subtle);
  }

  .icon-large {
    font-size: var(--scale-4);
  }
</style>
