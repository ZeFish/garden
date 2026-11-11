<script>
  import Icon from "@stnd/icon/Icon.svelte";
  import { copyToClipboard } from "@stnd/client/copy-to-clipboard";
  import {
    getCurrentSlug,
    getCurrentWriterPath,
    getCurrentShortUrl,
    isLikelyNotePage,
  } from "@modules/core/client/urls";
  import { SHORT_DOMAIN } from "@modules/core/shortDomain";
  import { userStore } from "@modules/core/models/User";

  // Props
  let { close, back } = $props();

  // State
  let shortUrl = $state("");
  let longUrl = $state("");
  let copiedShort = $state(false);
  let copiedLong = $state(false);

  // Check if we're on a valid note page
  let isValidPage = $state(true);

  // Initialize URLs
  $effect(() => {
    isValidPage = isLikelyNotePage();

    if (isValidPage) {
      shortUrl = getCurrentShortUrl();
      longUrl = window.location.href;
    }
  });

  async function copyShort() {
    const success = await copyToClipboard(shortUrl);
    if (success) {
      copiedShort = true;
      window.dispatchEvent(
        new CustomEvent("toast", {
          detail: { message: "Short link copied!", type: "success" },
        }),
      );
      setTimeout(() => {
        copiedShort = false;
      }, 2000);
    }
  }

  async function copyLong() {
    const success = await copyToClipboard(longUrl);
    if (success) {
      copiedLong = true;
      window.dispatchEvent(
        new CustomEvent("toast", {
          detail: { message: "Link copied!", type: "success" },
        }),
      );
      setTimeout(() => {
        copiedLong = false;
      }, 2000);
    }
  }

  function shareNative() {
    if (navigator.share) {
      navigator
        .share({
          title: document.title,
          url: shortUrl,
        })
        .catch((err) => {
          if (err.name !== "AbortError") {
            console.error("Share failed:", err);
          }
        });
    }
  }
</script>

<div class="rhythm">
  <!-- Header -->
  <div class="flex justify-between items-center mb border-b pb">
    <h2 class="mb-0">Share Note</h2>
    <button type="button" class="ghost icon" onclick={close} aria-label="Close">
      <Icon icon="close" />
    </button>
  </div>

  {#if !isValidPage}
    <!-- Empty State -->
    <div class="center-content py-3">
      <div class="text-center rhythm-compact">
        <div class="display warning text-center flex justify-center mb-half">
          <Icon icon="ph:warning-circle" width="2.5rem" height="2.5rem" />
        </div>
        <h3 class="mb-half">No Note to Share</h3>
        <p class="muted small mb-0">Navigate to a note page to share it.</p>
      </div>
    </div>
  {:else}
    <!-- Short Link Card -->
    <article class="card share-card">
      <header>
        <h3>Short Link</h3>
        <Icon icon="ph:link" width="1cap" height="1cap" />
      </header>
      <div>
        <p class="muted micro">Perfect for sharing on social media</p>
        <code class="url-display block border radius p-half bg-surface-sunken font-mono small ellipsis select-all">{shortUrl}</code>
      </div>
      <footer class="flex-right">
        <button type="button" class="btn small flex items-center gap-half" onclick={copyShort} aria-label="Copy short link">
          <Icon icon={copiedShort ? "check" : "copy"} />
          <span>{copiedShort ? "Copied" : "Copy"}</span>
        </button>
      </footer>
    </article>

    <!-- Full Link Card -->
    <article class="card share-card">
      <header>
        <h3>Full Link</h3>
        <Icon icon="ph:link-simple" width="1cap" height="1cap" />
      </header>
      <div>
        <p class="muted micro">Complete URL with full domain</p>
        <code class="url-display block border radius p-half bg-surface-sunken font-mono small ellipsis select-all">{longUrl}</code>
      </div>
      <footer class="flex-right">
        <button type="button" class="btn small flex items-center gap-half" onclick={copyLong} aria-label="Copy full link">
          <Icon icon={copiedLong ? "check" : "copy"} />
          <span>{copiedLong ? "Copied" : "Copy"}</span>
        </button>
      </footer>
    </article>

    <!-- Native Share Button -->
    {#if navigator.share}
      <div class="text-center mt">
        <button type="button" class="btn accent outline flex items-center justify-center gap-half mx-auto" onclick={shareNative}>
          <Icon icon="share" />
          <span>Share via...</span>
        </button>
      </div>
    {/if}

    <!-- Info Callout -->
    <div class="callout compact mt" data-callout="info">
      <div class="callout-content">
        <p class="micro mb-0">
          <strong class="font-mono">{SHORT_DOMAIN}</strong> is our short domain
          for easy sharing. Short links use the note ID (e.g.,
          <code class="font-mono">{SHORT_DOMAIN}/abc123</code>). Both links point
          to the same note.
        </p>
      </div>
    </div>
  {/if}
</div>

<style>
  .share-card {
    transition: all 0.2s ease;
  }

  .share-card.primary {
    border-color: var(--color-accent) !important;
  }


  .url-display {
    border: 1px solid var(--color-border);
  }

  .copy-btn {
    background: var(--color-foreground);
    color: var(--color-background);
    border: none;
    border-radius: var(--radius);
    padding: var(--space-d2);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: var(--scale);
    transition: background-color 0.2s, transform 0.2s;
    flex-shrink: 0;
    width: 2.25rem;
    height: 2.25rem;
  }

  .copy-btn:hover {
    background: var(--color-accent);
    transform: scale(1.05);
  }

  .copy-btn:active {
    transform: scale(0.95);
  }

  @media (max-width: 640px) {
    .url-display code {
      font-size: var(--scale-d2);
      max-width: 180px;
    }
  }
</style>
