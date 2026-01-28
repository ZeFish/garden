<script>
  import Icon from "@landscape/stones/Icon.svelte";
  import Loader from "@landscape/stones/Loader.svelte";
  import { getIconName } from "@landscape/stones/icons.js";
  import { copyToClipboard } from "@stnd/client/copy-to-clipboard";
  import {
    getCurrentSlug,
    getCurrentWriterPath,
    getCurrentShortUrl,
    isLikelyNotePage,
  } from "@/client/urls.js";
  import { visitorStore } from "@garden/Visitor.ts";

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
    <button class="ghost icon" onclick={close} aria-label="Close">
      <Icon icon="ph:x" />
    </button>
  </div>

  {#if !isValidPage}
    <!-- Empty State -->
    <div class="center-content py-3">
      <div class="center rhythm-compact">
        <div class="display warning">⚠️</div>
        <h3 class="mb-half">No Note to Share</h3>
        <p class="muted small mb-0">Navigate to a note page to share it.</p>
      </div>
    </div>
  {:else}
    <!-- Short Link Card (Primary) -->
    <div class="card share-card primary">
      <div class="flex items-start gap-half mb">
        <span class="share-icon accent display">🔗</span>
        <div class="rhythm-compact">
          <h3 class="small bold mb-0">Short Link</h3>
          <p class="muted micro mb-0">Perfect for sharing on social media</p>
        </div>
      </div>

      <div
        class="url-display flex items-center gap-half border radius p-half bg"
      >
        <code class="font-mono small flex-1 ellipsis">{shortUrl}</code>
        <button
          class="copy-btn"
          onclick={copyShort}
          aria-label="Copy short link"
        >
          {#if copiedShort}
            <Icon icon="ph:check-bold" />
          {:else}
            <Icon icon="ph:copy" />
          {/if}
        </button>
      </div>
    </div>

    <!-- Full Link Card (Secondary) -->
    <div class="card share-card secondary">
      <div class="flex items-start gap-half mb">
        <span class="share-icon muted">🔗</span>
        <div class="rhythm-compact">
          <h3 class="small bold mb-0">Full Link</h3>
          <p class="muted micro mb-0">Complete URL with full domain</p>
        </div>
      </div>

      <div
        class="url-display flex items-center gap-half border radius p-half bg"
      >
        <code class="font-mono small flex-1 ellipsis">{longUrl}</code>
        <button class="copy-btn" onclick={copyLong} aria-label="Copy full link">
          {#if copiedLong}
            <Icon icon="ph:check-bold" />
          {:else}
            <Icon icon="ph:copy" />
          {/if}
        </button>
      </div>
    </div>

    <!-- Native Share Button -->
    {#if navigator.share}
      <div class="center mt-half">
        <button class="secondary" onclick={shareNative}>
          <Icon icon="ph:share-network" />
          <span>Share via...</span>
        </button>
      </div>
    {/if}

    <!-- Info Callout -->
    <div class="callout compact" data-callout="info">
      <div class="callout-content">
        <p class="micro mb-0">
          <strong class="font-mono">stdn.gd</strong> is our short domain for
          easy sharing. Short links use the note ID (e.g.,
          <code class="font-mono">stdn.gd/abc123</code>). Both links point to
          the same note.
        </p>
      </div>
    </div>
  {/if}
</div>

<style>
  /* Minimal custom styles */

  .share-card {
    transition: all 0.2s;
  }

  .share-card.primary {
    border-color: var(--color-accent);
    background: var(--color-accent-subtle, var(--color-surface));
  }

  .share-card.secondary {
    opacity: 0.9;
  }

  .share-icon {
    font-size: var(--scale-2);
    line-height: 1;
    flex-shrink: 0;
  }

  .url-display {
    background: var(--color-paper);
  }

  .copy-btn {
    background: var(--color-ink);
    color: var(--color-paper);
    border: none;
    border-radius: var(--radius);
    padding: var(--space-half);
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

  button.secondary {
    display: flex;
    align-items: center;
    gap: var(--space-half);
  }

  /* Responsive */
  @media (max-width: 640px) {
    .url-display code {
      font-size: var(--scale-d2);
    }
  }
</style>
