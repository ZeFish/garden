<script>
  import { getCurrentShortUrl } from "@modules/core/client/urls";
  import { copyToClipboard } from "@stnd/client/copy-to-clipboard";
  import { navigate } from "astro:transitions/client";
  import { launcherView } from "@stnd/launcher/launcher";
  import Icon from "@stnd/icon/Icon.svelte";

  // Props
  let { close, back } = $props();

  // State
  let shortUrl = $state("");
  let longUrl = $state("");
  let copiedShort = $state(false);
  let copiedLong = $state(false);

  // Initialize URLs
  $effect(() => {
    shortUrl = getCurrentShortUrl();
    longUrl = window.location.href;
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

  function openLogin() {
    launcherView("::login");
  }
</script>

<div class="rhythm">
  <!-- Header -->
  <div class="flex justify-between items-center mb border-b pb">
    <h2 class="mb-0 flex items-center gap-half"><Icon icon="stnd:garden" width="1.25em" height="1.25em" /> <span>Your thought is planted!</span></h2>
    <button class="ghost icon" onclick={close} aria-label="Close">
      <Icon icon="close" />
    </button>
  </div>

  <!-- Welcome Message -->
  <div class="center-content">
    <div class="text-center rhythm-compact mb">
      <p class="bold mb-0">Welcome to Standard Garden!</p>
      <p class="muted small mb-0">
        Your note is now live and ready to share. Here's what you need to know:
      </p>
    </div>
  </div>

  <!-- Short Link Card (Primary) -->
  <div class="card share-card primary border p-1-half bg-surface-dark-2">
    <div class="flex items-start gap-half mb">
      <span class="share-icon accent display">🔗</span>
      <div class="rhythm-compact">
        <h3 class="small bold mb-0">Your Note URL</h3>
        <p class="muted micro mb-0">Share this link with anyone</p>
      </div>
    </div>

    <div class="url-display flex items-center gap-half border radius p-half bg-surface-dark-2">
      <code class="font-mono small flex-1 ellipsis px-half select-all">{shortUrl}</code>
      <button class="copy-btn" onclick={copyShort} aria-label="Copy short link">
        {#if copiedShort}
          <Icon icon="check" />
        {:else}
          <Icon icon="copy" />
        {/if}
      </button>
    </div>
  </div>

  <!-- 7-Day Rule Callout -->
  <div class="callout compact" data-callout="warning">
    <div class="callout-content">
      <p class="small mb-half">
        <strong>⏰ Anonymous notes expire in 7 days</strong>
      </p>
      <p class="micro mb-0">
        Your note will be automatically removed after 7 days. Create a free
        account to keep your notes forever.
      </p>
    </div>
  </div>

  <!-- Join Us Section -->
  <div class="card join-card border p-1-half bg-surface-dark-2">
    <div class="text-center rhythm-compact">
      <h3 class="small bold mb-half">Become one of us</h3>
      <p class="muted small mb">
        Sign up for a <strong>free account</strong> to:
      </p>
      <ul class="benefit-list small rhythm-compact pl-0 text-left">
        <li class="flex items-center gap-half"><span class="accent"><Icon icon="stnd:garden" /></span> Keep your notes forever (no 7-day limit)</li>
        <li class="flex items-center gap-half"><span class="accent">🎨</span> Customize typography and themes</li>
        <li class="flex items-center gap-half"><span class="accent">🔒</span> Create private notes</li>
        <li class="flex items-center gap-half"><span class="accent">🌐</span> Get your own garden at <code class="font-mono">@username</code></li>
      </ul>
      <button class="btn primary w-full mt" onclick={openLogin}> Sign Up / Login </button>
      <p class="micro muted mt-half mb-0">
        No passwords. We'll email you a magic code.
      </p>
    </div>
  </div>

  <!-- Full Link (Secondary) -->
  <details class="mt">
    <summary class="small muted cursor-pointer">Show full URL</summary>
    <div
      class="url-display flex items-center gap-half border radius p-half bg-surface-dark-2 mt-half"
    >
      <code class="font-mono micro flex-1 ellipsis px-half select-all">{longUrl}</code>
      <button
        class="copy-btn small"
        onclick={copyLong}
        aria-label="Copy full link"
      >
        {#if copiedLong}
          <Icon icon="check" />
        {:else}
          <Icon icon="copy" />
        {/if}
      </button>
    </div>
  </details>
</div>

<style>
  .share-card {
    transition: all 0.2s ease;
  }

  .share-card.primary {
    border-color: var(--color-accent) !important;
  }

  .share-icon {
    font-size: var(--scale-2);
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

  .copy-btn.small {
    width: 1.75rem;
    height: 1.75rem;
    padding: var(--space-d3);
  }

  .join-card {
    border-color: var(--color-accent) !important;
  }

  .benefit-list {
    list-style: none;
    padding: 0;
    margin: 0;
  }

  .benefit-list li {
    padding: var(--space-quarter) 0;
    margin: 0;
  }

  @media (max-width: 640px) {
    .url-display code {
      font-size: var(--scale-d2);
      max-width: 180px;
    }
  }
</style>
