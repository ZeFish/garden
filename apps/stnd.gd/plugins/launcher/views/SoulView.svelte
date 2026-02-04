<script>
  import Icon from "@landscape/stones/Icon.svelte";
  import BoringAvatar from "@landscape/stones/BoringAvatar.svelte";
  import { visitorStore } from "@garden/Visitor.ts";
  import { ICONS } from "@landscape/stones/icons.js";
  import { actions } from "astro:actions";
  import { openLauncher } from "@launcher/launcher";
  import Author from "@garden/Author.ts";
  import { navigate } from "astro:transitions/client";

  // Component runes / reactive state (Svelte 5 runes)
  let { back, close } = $props();
  let user = $state(visitorStore.get());
  let isUpgrading = $state(false);
  let emailAddress = $state(null);
  let isLoadingEmail = $state(false);
  let showEmailInstructions = $state(false);

  async function doLogout() {
    try {
      // Use Astro Action with proper error handling
      const { data, error } = await actions.logout();

      if (error) {
        throw new Error(error.message || "Logout failed");
      }

      // Clear local state
      visitorStore.set(null);
      if (typeof localStorage !== "undefined") {
        localStorage.removeItem("std_session");
      }

      close();
      // Force reload to clear any server-side state/cookies visually
      window.location.reload();
    } catch (e) {
      console.error("Logout failed", e);
      window.dispatchEvent(
        new CustomEvent("toast", {
          detail: { message: "Logout failed", type: "error" },
        }),
      );
    }
  }

  async function upgradeToPaid() {
    if (isUpgrading) return;

    isUpgrading = true;
    try {
      const { data, error } = await actions.createCheckoutSession();

      if (error) {
        throw new Error(error.message || "Failed to create checkout session");
      }

      // Redirect to Stripe checkout
      if (data?.url) {
        window.location.href = data.url;
      } else {
        throw new Error("No checkout URL returned");
      }
    } catch (e) {
      console.error("Upgrade failed", e);
      window.dispatchEvent(
        new CustomEvent("toast", {
          detail: {
            message: e.message || "Upgrade failed",
            type: "error",
          },
        }),
      );
      isUpgrading = false;
    }
  }

  async function loadEmailAddress() {
    if (isLoadingEmail || emailAddress) return;

    isLoadingEmail = true;
    try {
      const { data, error } = await actions.getEmailAddress();

      if (error) {
        throw new Error(error.message || "Failed to load email address");
      }

      emailAddress = data.data.email_address;
    } catch (e) {
      console.error("Failed to load email address", e);
      window.dispatchEvent(
        new CustomEvent("toast", {
          detail: {
            message: "Failed to load email address",
            type: "error",
          },
        }),
      );
    } finally {
      isLoadingEmail = false;
    }
  }

  async function copyEmailAddress() {
    if (!emailAddress) return;

    try {
      await navigator.clipboard.writeText(emailAddress);
      window.dispatchEvent(
        new CustomEvent("toast", {
          detail: {
            message: "Email address copied!",
            type: "success",
          },
        }),
      );
    } catch (e) {
      console.error("Failed to copy email address", e);
      window.dispatchEvent(
        new CustomEvent("toast", {
          detail: {
            message: "Failed to copy to clipboard",
            type: "error",
          },
        }),
      );
    }
  }

  async function toggleEmailView() {
    showEmailInstructions = !showEmailInstructions;
    if (showEmailInstructions && !emailAddress) {
      await loadEmailAddress();
    }
  }
</script>

<div class="p mb">
  <!-- Soul Identity Card -->
  <header class="card flex items-center gap bg-secondary">
    <div class="soul-avatar">
      <BoringAvatar name={user?.username || "anonymous"} size={64} />
    </div>
    <div>
      <div class="my-half bold">
        @{user?.username || "anonymous"}
      </div>
      <div class="my-half muted small font-mono">
        {user?.email || "Guest"}
      </div>
      <div class="my-half flex gap-half micro muted font-mono uppercase">
        <span class="accent bold">{user?.tier || "FREE"} GARDENER</span>
        <span>SOUL: {user?.id?.toString().padStart(6, "0") || "000000"}</span>
      </div>
    </div>
  </header>

  <!-- Actions -->
  {#if user?.tier !== "paid"}
    <button
      class="card clickable w-full my-half p-half accent"
      onclick={upgradeToPaid}
      disabled={isUpgrading}
    >
      <span class="action-icon">
        <Icon icon={ICONS.meta.signal} />
      </span>
      <div class="action-content rhythm-compact">
        <div class="action-title small bold">
          {isUpgrading ? "Loading..." : "Upgrade to Paid"}
        </div>
        <div class="action-desc micro muted">
          $4/month - Unlimited notes, forever
        </div>
      </div>
    </button>
  {/if}

  {#if user?.username}
    <button
      class="card clickable w-full my-half p-half"
      onclick={() => {
        close();
        const profilePath = Author.constructProfileUrl(user?.username || "");
        if (profilePath) {
          navigate(profilePath);
        }
      }}
    >
      <span class="action-icon">
        <Icon icon={ICONS.meta.author} />
      </span>
      <div class="action-content rhythm-compact">
        <div class="action-title small bold">The Imprint</div>
        <div class="action-desc micro muted">
          Your public presence in the garden
        </div>
      </div>
    </button>
  {/if}

  <button class="card clickable w-full p-half" use:openCompass={"::api"}>
    <span class="action-icon">
      <Icon icon={ICONS.type.key} />
    </span>
    <div class="action-content rhythm-compact">
      <div class="action-title small bold">API Key</div>
      <div class="action-desc micro muted">View and copy your API key</div>
    </div>
  </button>

  <button
    class="card clickable w-full mt-half p-half"
    onclick={toggleEmailView}
  >
    <span class="action-icon">
      <Icon icon={ICONS.type.link} />
    </span>
    <div class="action-content rhythm-compact">
      <div class="action-title small bold">The Conduit</div>
      <div class="action-desc micro muted">Send thoughts via email</div>
    </div>
  </button>

  {#if showEmailInstructions}
    <div class="card w-full mt-half p rhythm-compact bg-secondary">
      <div class="small bold mb-half">Your Magic Email Address</div>
      {#if isLoadingEmail}
        <div class="micro muted">Loading...</div>
      {:else if emailAddress}
        <div class="email-display font-mono micro mb-half">
          {emailAddress}
        </div>
        <button
          class="btn btn-sm btn-accent mb-half"
          onclick={copyEmailAddress}
        >
          Copy Email Address
        </button>
        <div class="micro muted rhythm-compact">
          <p><strong>How it works:</strong></p>
          <ul class="pl">
            <li>Send an email to this address from your registered email</li>
            <li>Subject becomes the note title</li>
            <li>Body becomes the note content</li>
            <li>Notes are created as public by default</li>
          </ul>
        </div>
      {/if}
    </div>
  {/if}

  <button class="card clickable w-full mt-half p-half" onclick={doLogout}>
    <span class="action-icon warning">
      <Icon icon={ICONS.action.logout} />
    </span>
    <div class="action-content rhythm-compact">
      <div class="action-title small warning bold">Release Session</div>
      <div class="action-desc micro muted">Disconnect from this device</div>
    </div>
  </button>
</div>

<style>
  .soul-avatar {
    width: 64px;
    height: 64px;
    border-radius: 50%;
    overflow: hidden;
    flex-shrink: 0;
  }

  .email-display {
    background: var(--color-background);
    padding: var(--space-half);
    border-radius: var(--radius);
    border: 1px solid var(--color-border);
    word-break: break-all;
  }

  .btn {
    display: inline-block;
    padding: var(--space-half) var(--space);
    border: none;
    border-radius: var(--radius);
    cursor: pointer;
    font-weight: 600;
    text-align: center;
  }

  .btn-sm {
    font-size: var(--font-size-micro);
  }

  .btn-accent {
    background: var(--color-accent);
    color: var(--color-background);
  }

  .btn-accent:hover {
    opacity: 0.9;
  }
</style>
