<script>
  import { onMount } from "svelte";

  import {
    visitorStore,
    setVisitor,
    ANONYMOUS_CONSTANTS,
  } from "@modules/core/models/Visitor";
  import Icon from "@stnd/ui/Icon.svelte";
  import { actions } from "astro:actions";

  // Props using Svelte 5 runes
  let { close, back } = $props();

  let copied = $state(false);
  let isRotating = $state(false);

  import { launcherView } from "@stnd/ui/launcher/launcher";

  let currentUser = $state(visitorStore.get());
  onMount(() => {
    const unsubscribe = visitorStore.subscribe((value) => {
      currentUser = value;
    });
    return unsubscribe;
  });

  // Derive the API key display value from current user state
  let apiKey = $derived.by(() => {
    if (currentUser && currentUser.api_key) {
      // This is a newly generated key (plaintext)
      return currentUser.api_key;
    } else if (currentUser && currentUser.api_key_hash) {
      // User has a key but it's hashed (not shown for security)
      return "••••••••••••••••••••••••••••••••";
    } else if (currentUser) {
      return "No API key. Rotate to generate one.";
    } else {
      return "Not logged in";
    }
  });

  function copyKey() {
    // Only allow copying if we have the actual plaintext key
    if (
      !currentUser ||
      !currentUser.api_key ||
      currentUser.api_key.startsWith("••")
    )
      return;

    navigator.clipboard.writeText(currentUser.api_key).then(() => {
      copied = true;
      setTimeout(() => {
        copied = false;
      }, 2000);
    });
  }

  async function handleRotate() {
    if (
      !confirm(
        "Are you sure? This will invalidate your current API key immediately. Any scripts or integrations using the old key will stop working.",
      )
    ) {
      return;
    }

    isRotating = true;
    try {
      // Use Astro Action instead of fetch
      const { data, error } = await actions.rotateApiKey();

      if (error) {
        throw new Error(error.message || "Failed to rotate key");
      }

      if (data.success && data.apiKey) {
        // Update local store immediately
        const updatedUser = { ...currentUser, api_key: data.apiKey };
        setVisitor(updatedUser);

        // Show success toast (using global event)
        window.dispatchEvent(
          new CustomEvent("toast", {
            detail: {
              message: "API Key rotated successfully",
              type: "success",
            },
          }),
        );
      } else {
        throw new Error("Failed to rotate key");
      }
    } catch (e) {
      console.error(e);
      window.dispatchEvent(
        new CustomEvent("toast", {
          detail: {
            message: "Failed to rotate API key",
            type: "error",
          },
        }),
      );
    } finally {
      isRotating = false;
    }
  }
</script>

<div class="rhythm">
  <!-- Header -->
  <div class="flex items-center gap mb border-b pb">
    <button class="back-btn ghost icon" onclick={back}>
      <Icon icon="ph:arrow-left" />
    </button>
    <h2 class="mb-0">API Key</h2>
  </div>

  {#if !currentUser}
    <!-- Not Logged In State -->
    <div class="center-content py-3">
      <div class="empty-state center rhythm-compact">
        <div class="display muted">🔑</div>
        <p class="muted">You must be logged in to view your API key.</p>
        <button
          class="mt"
          onclick={() => {
            launcherView("::login");
          }}
        >
          Log In
        </button>
      </div>
    </div>
  {:else}
    <!-- API Key Display -->
    <div class="card">
      <div class="rhythm-compact">
        <div class="rhythm-compact mb">
          <h3 class="small bold mb-0">Your Personal API Key</h3>
          <p class="muted micro mb-0">
            Use this key to authenticate with Standard Garden API.
          </p>
        </div>

        <!-- Key Display Box -->
        <div
          class="key-display flex items-center gap-half border radius p-half bg"
        >
          <code class="font-mono small accent flex-1 ellipsis">{apiKey}</code>
          <div class="flex gap-quarter border-l pl-half">
            <button
              class="key-action-btn icon ghost small"
              onclick={copyKey}
              disabled={!currentUser.api_key ||
                currentUser.api_key.startsWith("••")}
              title={currentUser?.api_key?.startsWith("••")
                ? "Key hidden for security - rotate to see new key"
                : "Copy Key"}
            >
              {#if copied}
                <Icon icon="ph:check" />
              {:else}
                <Icon icon="ph:copy" />
              {/if}
            </button>
            <button
              class="key-action-btn icon ghost small {isRotating
                ? ''
                : 'warning'}"
              onclick={handleRotate}
              disabled={isRotating}
              title="Rotate Key (Generate New)"
            >
              <Icon
                icon={isRotating ? "ph:spinner" : "ph:arrows-clockwise"}
                class={isRotating ? "spin" : ""}
              />
            </button>
          </div>
        </div>

        <!-- Warning Callout -->
        <div class="callout compact" data-callout="warning">
          <div class="callout-content">
            <p class="micro mb-0">
              {#if currentUser?.api_key && !currentUser.api_key.startsWith("••")}
                <strong>Keep this key secret.</strong> Do not share it with
                anyone.
                <br />
                This is the only time you'll see this key!
              {:else if currentUser?.api_key_hash}
                Your API key is securely stored. <strong
                  >Rotate to generate a new one.</strong
                >
                <br />
                Rotating will invalidate the old key immediately.
              {:else}
                You don't have an API key yet. <strong
                  >Click rotate to generate one.</strong
                >
              {/if}
            </p>
          </div>
        </div>
      </div>
    </div>

    <!-- Usage Instructions -->
    <div class="card rhythm-compact">
      <h3 class="small bold mb-half">Usage</h3>
      <p class="muted micro mb">Include your API key in request headers:</p>
      <pre class="compact"><code class="small"
          >Authorization: Bearer YOUR_API_KEY</code
        ></pre>
      <p class="muted micro mb-0">
        See the <a href="/api-docs" class="accent">API documentation</a> for complete
        integration guide.
      </p>
    </div>
  {/if}
</div>

<style>
  /* Minimal custom styles */

  .back-btn {
    font-size: var(--size-base);
  }

  .empty-state {
    min-height: 300px;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }

  .key-display {
    background: var(--color-background);
  }

  .key-action-btn {
    padding: var(--space-quarter);
    min-width: 2rem;
  }

  .key-action-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  /* Responsive */
  @media (max-width: 640px) {
    .key-display code {
      max-width: 200px;
    }
  }
</style>
