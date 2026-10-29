<script>
  /**
   * @component ChooseUsername
   * @description The step Standard Garden adds after the code: a new account picks its public
   * username (part of every link to its notes), checked for availability as it is typed.
   *
   * @property {(user: object) => void} done - Called with the user once the username is set.
   * @property {() => void} [onRegistered] - Called when this was a new account choosing a name.
   */
  import Icon from "@stnd/icon/Icon.svelte";
  import Loader from "@stnd/icon/Loader.svelte";
  import { setUser } from "@modules/core/models/User";

  let { done, onRegistered = () => {} } = $props();
  let loading = $state(false);
  let usernameInput = $state();

  let username = $state("");
  let usernameStatus = $state(""); // "checking" | "available" | "taken" | "invalid"
  let usernameMessage = $state("");
  let checkingTimeout = null;

  $effect(() => usernameInput?.focus());

  // Cleanup timeout on unmount
  $effect(() => {
    return () => {
      if (checkingTimeout) clearTimeout(checkingTimeout);
    };
  });

  // Real-time username checking with debouncing
  async function checkUsernameAvailability(value) {
    // Clear previous timeout
    if (checkingTimeout) {
      clearTimeout(checkingTimeout);
    }

    // Reset status if empty
    if (!value) {
      usernameStatus = "";
      usernameMessage = "";
      return;
    }

    // Quick client-side validation
    if (value.length < 3) {
      usernameStatus = "invalid";
      usernameMessage = "Too short (min 3 characters)";
      return;
    }

    if (value.length > 30) {
      usernameStatus = "invalid";
      usernameMessage = "Too long (max 30 characters)";
      return;
    }

    if (!/^[a-zA-Z0-9_-]+$/.test(value)) {
      usernameStatus = "invalid";
      usernameMessage = "Only letters, numbers, _ and - allowed";
      return;
    }

    // Debounce the API call
    usernameStatus = "checking";
    usernameMessage = "Checking availability...";

    checkingTimeout = setTimeout(async () => {
      try {
        const { actions } = await import("astro:actions");
        // Is the username free?
        const { data } = await actions.checkUsername({ username: value });

        if (data?.available) {
          usernameStatus = "available";
          usernameMessage = "✓ Available";
        } else {
          usernameStatus = "taken";
          usernameMessage =
            data?.reason && data.reason !== "taken" ? data.reason : "Username not available";
        }
      } catch (e) {
        console.error("Failed to check username:", e);
        usernameStatus = "";
        usernameMessage = "";
      }
    }, 500); // 500ms debounce
  }

  // The username is checked as it is typed
  $effect(() => {
    checkUsernameAvailability(username);
  });

  // Step 3: Set Username
  async function submitUsername() {
    if (username.length < 3) {
      window.toast("Username must be at least 3 characters", "error");
      return;
    }

    if (usernameStatus !== "available") {
      window.toast("What would you like as a username?", "warning");
      return;
    }

    loading = true;

    try {
      // Set it through the Astro action
      const { actions } = await import("astro:actions");
      const { data, error } = await actions.setGardenername({ username });

      if (error) {
        window.toast(error.message || "Failed to set username", "error");
      } else if (data.success) {
        setUser(data.user); // Update with new username
        window.toast("Username set successfully!", "success");
        onRegistered();
        done(data.user);
      } else {
        window.toast(data.error || "Failed to set username", "error");
      }
    } catch (e) {
      window.toast(e.message || "Failed to set username", "error");
      console.error(e);
    } finally {
      loading = false;
    }
  }

  function handleKey(e) {
    if (e.key === "Enter") submitUsername();
  }
</script>

  <div class="box p-1-half rhythm">
    <div class="avatar-display mx-auto mb-half flex items-center justify-center" style="width: 3.5rem; height: 3.5rem; background: var(--color-surface); border-radius: 50%; border: 1px solid var(--color-border);">
      <Icon icon="ph:user" style="font-size: 1.75rem; color: var(--color-accent);" />
    </div>

    <div class="rhythm-compact text-center">
      <h3 class="mb-quarter">Choose Your Identity</h3>
      <p class="muted small mb-0">
        How would you like to be identified in the garden? This will be your public username, and it is part of every link to your notes (standard.garden/@username). Choose carefully: it is not meant to change.
      </p>
    </div>

    <div class="flex-col gap-half w-full mt text-left">
      <label for="register-username" class="micro bold muted mb-quarter">Username</label>
      <div class="flex gap-half w-full items-stretch">
        <input
          id="register-username"
          bind:this={usernameInput}
          type="text"
          bind:value={username}
          placeholder="username"
          onkeydown={handleKey}
          disabled={loading}
          class="mb-0 flex-1 input-compact font-mono"
          class:warn={usernameStatus === "checking"}
          class:success={usernameStatus === "available"}
          class:error={usernameStatus === "taken" || usernameStatus === "invalid"}
        />
        <button type="button"
          onclick={submitUsername}
          disabled={loading || usernameStatus !== "available"}
          class="btn flex items-center justify-center px"
          style="min-width: 6rem;"
        >
          {#if loading}
            <Loader />
          {:else}
            <span>Register</span>
          {/if}
        </button>
      </div>
    </div>

    {#if usernameMessage}
      <div
        class="callout compact mt-half"
        data-callout={usernameStatus === "available"
          ? "success"
          : usernameStatus === "checking"
            ? "info"
            : "warning"}
      >
        <div class="callout-content">
          <p class="micro mb-0">{usernameMessage}</p>
        </div>
      </div>
    {/if}

    <p class="micro muted text-center mt-half mb-0">
      3-30 characters; letters, numbers, underscores, and hyphens only.
    </p>
  </div>

<style>
  .input-compact {
    padding: var(--space-d3) var(--space-d2);
    font-size: var(--scale-d2);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface);
    transition: all var(--transition-fast);
  }
  .input-compact:focus {
    outline: none;
    border-color: var(--color-accent);
  }
  .success {
    border-color: var(--color-success) !important;
  }
  .error {
    border-color: var(--color-error) !important;
  }
  .warn {
    border-color: var(--color-warning) !important;
  }
</style>
