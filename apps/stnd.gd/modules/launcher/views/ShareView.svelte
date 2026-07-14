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

<div class="rhythm my-half px">
  <!-- Header -->
  <div class="flex justify-between items-center mb border-b pb">
    <h2 class="mb-0">Share Note</h2>
    <button class="ghost icon" onclick={close} aria-label="Close">
      <Icon icon="close" />
    </button>
  </div>

  {#if !isValidPage}
    <!-- Empty State -->
    <div class="center-content py-3">
      <div class="text-center rhythm-compact">
        <div class="display warning text-center" style="font-size: 2.5rem;">⚠️</div>
        <h3 class="mb-half">No Note to Share</h3>
        <p class="muted small mb-0">Navigate to a note page to share it.</p>
      </div>
    </div>
  {:else}
    <!-- Short Link Card (Primary) -->
    <div class="card share-card primary border p-1-half bg-surface-lowest">
      <div class="flex items-start gap-half mb">
        <span class="share-icon accent display">🔗</span>
        <div class="rhythm-compact">
          <h3 class="small bold mb-0">Short Link</h3>
          <p class="muted micro mb-0">Perfect for sharing on social media</p>
        </div>
      </div>

      <div
        class="url-display flex items-center gap-half border radius p-half bg-surface-lowest"
      >
        <code class="font-mono small flex-1 ellipsis px-half select-all">{shortUrl}</code>
        <button
          class="copy-btn"
          onclick={copyShort}
          aria-label="Copy short link"
        >
          {#if copiedShort}
            <Icon icon="check" />
          {:else}
            <Icon icon="copy" />
          {/if}
        </button>
      </div>
    </div>

    <!-- Full Link Card (Secondary) -->
    <div class="card share-card secondary border p-1-half bg-surface-lowest">
      <div class="flex items-start gap-half mb">
        <span class="share-icon muted">🔗</span>
        <div class="rhythm-compact">
          <h3 class="small bold mb-0">Full Link</h3>
          <p class="muted micro mb-0">Complete URL with full domain</p>
        </div>
      </div>

      <div
        class="url-display flex items-center gap-half border radius p-half bg-surface-lowest"
      >
        <code class="font-mono small flex-1 ellipsis px-half select-all">{longUrl}</code>
        <button class="copy-btn" onclick={copyLong} aria-label="Copy full link">
          {#if copiedLong}
            <Icon icon="check" />
          {:else}
            <Icon icon="copy" />
          {/if}
        </button>
      </div>
    </div>

    <!-- Native Share Button -->
    {#if navigator.share}
      <div class="text-center mt">
        <button class="btn secondary outline flex items-center justify-center gap-half mx-auto" onclick={shareNative}>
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

  .share-icon {
    font-size: var(--size-lg);
    line-height: 1;
    flex-shrink: 0;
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
    font-size: var(--scale-0);
    transition: all 0.2s;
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
      font-size: var(--size-sm);
      max-width: 180px;
    }
  }
</style>
