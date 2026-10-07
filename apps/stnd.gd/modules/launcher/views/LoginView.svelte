<script>
  import Icon from "@stnd/icon/Icon.svelte";
  import Loader from "@stnd/icon/Loader.svelte";
  import { userStore, setUser } from "@modules/core/models/User";
  import { signIn, emailOtp } from "@stnd/account/client";
  import { launcherView } from "@stnd/launcher/launcher";
  import { inject } from "@stnd/store";
  import { continueHandoff } from "@modules/core/client/handoff-return.js";

  // On a personal domain there are no local accounts: the whole domain is run
  // by Garden, so signing in means signing in on the commons and coming back
  // recognised (see models/ownerHandoff.ts). Every way into this view — the
  // ::login command, the footer button, the settings views — lands here, so
  // this is the one place that has to know.
  const garden = inject("garden", { isPersonal: false });
  const handoffUrl = garden.isPersonal
    ? `${garden.commons}/handoff?to=${encodeURIComponent(window.location.host.split(":")[0])}&next=${encodeURIComponent(window.location.pathname + window.location.search)}`
    : null;
  $effect(() => {
    if (handoffUrl) window.location.href = handoffUrl;
  });

  // Props
  let { close, back } = $props();

  // State
  let email = $state("");
  let code = $state("");
  // Already signed in but nameless (first Google sign-in): straight to the username.
  const startUser = userStore.get();
  let step = $state(
    startUser?.isAuthenticated && !startUser?.username ? "username" : "email",
  ); // email | code | success | username
  let loading = $state(false);

  // "Resend code": the email can be slow, so the code step offers another one
  // after a short wait instead of sending people back to the start.
  const RESEND_WAIT = 30;
  let resendIn = $state(0);
  let resendTimer = null;
  function startResendCountdown() {
    resendIn = RESEND_WAIT;
    if (resendTimer) clearInterval(resendTimer);
    resendTimer = setInterval(() => {
      resendIn -= 1;
      if (resendIn <= 0) {
        clearInterval(resendTimer);
        resendTimer = null;
      }
    }, 1000);
  }
  $effect(() => () => {
    if (resendTimer) clearInterval(resendTimer);
  });

  // Custom stnd.gd Username registration
  let username = $state("");
  let usernameStatus = $state(""); // "checking" | "available" | "taken" | "invalid"
  let usernameMessage = $state("");
  let checkingTimeout = null;

  // Focus management
  let emailInput = $state();
  let codeInput = $state();
  let usernameInput = $state();

  $effect(() => {
    if (step === "email" && emailInput) emailInput.focus();
    if (step === "code" && codeInput) codeInput.focus();
    if (step === "username" && usernameInput) usernameInput.focus();
  });

  // Cleanup timeout on unmount
  $effect(() => {
    return () => {
      if (checkingTimeout) {
        clearTimeout(checkingTimeout);
      }
    };
  });

  // Step 1: Send Code via @stnd/account emailOTP
  async function sendCode() {
    if (!email.includes("@")) {
      window.toast(
        "We need a valid email address to send you the code",
        "error",
      );
      return;
    }

    loading = true;

    try {
      const { data, error } = await emailOtp.sendVerificationOtp({
        email,
        type: "sign-in",
      });

      if (error) {
        window.toast(error.message || "Failed to send code", "error");
      } else {
        const resent = step === "code";
        step = "code";
        startResendCountdown();
        window.toast(resent ? "New code sent. Check your inbox." : "Code sent! Check your inbox.", "success");
        console.info("Code sent to", email);
      }
    } catch (e) {
      window.toast("Network error. Please try again.", "error");
      console.error(e);
    } finally {
      loading = false;
    }
  }

  // Step 2: Verify Code via @stnd/account emailOTP
  async function verifyCode() {
    if (code.length < 6) {
      window.toast("Code must be 6 digits", "error");
      return;
    }

    loading = true;

    try {
      const { data, error } = await signIn.emailOtp({
        email,
        otp: code,
        type: "sign-in",
        callbackURL: window.location.href,
      });

      if (error) {
        window.toast(error.message || "Invalid code", "error");
      } else {
        // Because BetterAuth handles session, data.user has the standard info
        if (!data.user.username) {
          step = "username";
          setUser(data.user); // Update global store
          console.info("Login successful, username required", data.user);
        } else {
          step = "success";
          setUser(data.user); // Update global store
          console.info("Login successful", data.user);
          setTimeout(() => {
            // Came from a personal domain's ::login? Go straight back there.
            if (!continueHandoff()) close(); // else close gate on success
          }, 1500);
        }
      }
    } catch (e) {
      window.toast("Verification failed.", "error");
      console.error(e);
    } finally {
      loading = false;
    }
  }

  // Alternative: Passkey Login
  async function handlePasskeyLogin() {
    loading = true;
    try {
      const { data, error } = await signIn.passkey({
        fetchOptions: {
          onSuccess: (data) => {
            const ctx = data?.context;
            if (ctx && ctx.user && !ctx.user.username) {
              step = "username";
              setUser(ctx.user);
              console.info("Passkey login successful, username required");
            } else {
              step = "success";
              if (ctx?.user) setUser(ctx.user);
              window.toast("Passkey verification successful!", "success");
              setTimeout(() => {
                if (!continueHandoff()) close();
              }, 1000);
            }
          },
        },
      });

      if (error) {
        window.toast("Passkey login failed.", "error");
      }
    } catch (e) {
      window.toast("Network error. Please try again.", "error");
      console.error(e);
    } finally {
      loading = false;
    }
  }

  // Alternative: Google Login
  async function handleGoogleLogin() {
    loading = true;
    try {
      const { data, error } = await signIn.social({
        provider: "google",
        callbackURL: window.location.href, // This will auto-redirect so the frontend logic doesn't strictly matter until after redirect
      });

      if (error) {
        window.toast(
          error.message || "Failed to initiate Google login",
          "error",
        );
        loading = false;
      }
    } catch (e) {
      window.toast("Network error. Please try again.", "error");
      console.error(e);
      loading = false;
    }
  }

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
        // Vérification de la disponibilité du nom d'utilisateur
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

  // Watch username changes
  $effect(() => {
    if (step === "username") {
      checkUsernameAvailability(username);
    }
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
      // Utiliser l'action Astro pour définir le nom d'utilisateur
      const { actions } = await import("astro:actions");
      const { data, error } = await actions.setGardenername({ username });

      if (error) {
        window.toast(error.message || "Failed to set username", "error");
      } else if (data.success) {
        step = "success";
        setUser(data.user); // Update with new username
        window.toast("Username set successfully!", "success");
        console.info("You now have your identity!", data.user);
        // Brand-new account: show the map (::help) so they can find their way.
        // Obsidian and Reveal connect through /connect/[app], so the API key is
        // an advanced feature (::api), not an onboarding step.
        setTimeout(() => {
          if (continueHandoff()) return;
          // On /connect/<app> the person is mid-connection: just get out of the way.
          if (window.location.pathname.startsWith("/connect/")) close();
          else launcherView("::help");
        }, 1200);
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

  // Handle Enter key
  function handleKey(e) {
    if (e.key === "Enter") {
      if (step === "email") sendCode();
      if (step === "code") verifyCode();
      if (step === "username") submitUsername();
    }
  }
</script>

<div class="rhythm p">
  {#if handoffUrl}
    <div class="text-center rhythm-compact">
      <p>Signing you in on standard.garden…</p>
      <p class="text-muted text-sm"><a href={handoffUrl}>Continue</a></p>
    </div>
  {:else if step === "email"}
    <div class="text-center rhythm-compact">
      <!-- Title -->
      <h3 class="mt mb-2">Welcome to Standard Garden</h3>

      <!-- The two ways in that work for everyone come first; a passkey only
           exists once you have an account, so it is offered after them. -->
      <div class="flex-col gap-half w-full mb">
        <button
          onclick={handleGoogleLogin}
          disabled={loading}
          class="btn login-btn w-full flex items-center justify-center gap-half"
        >
          <Icon icon="ph:google-logo" />
          <span>Continue with Google</span>
        </button>

        <!-- Email OTP Form -->
        <form
          onsubmit={(e) => {
            e.preventDefault();
            sendCode();
          }}
          class="email-row w-full flex m-0 items-center gap-half"
          onclick={() => emailInput?.focus()}
        >
          <Icon icon="ph:envelope" class="email-icon" />
          <input
            id="login-email"
            bind:this={emailInput}
            type="email"
            bind:value={email}
            placeholder="name@example.com"
            aria-label="Email address"
            autocomplete="email"
            onkeydown={handleKey}
            disabled={loading}
            class="email-input flex-1"
          />
          <button
            type="submit"
            onclick={(e) => {
              e.stopPropagation();
              sendCode();
            }}
            disabled={loading || !email.includes("@")}
            class="email-submit-btn flex items-center justify-center"
            title="Send code"
            aria-label="Send code"
          >
            {#if loading}
              <Loader />
            {:else}
              <Icon icon="ph:arrow-right" />
            {/if}
          </button>
        </form>

        <p class="micro muted text-center mb-0">
          No password. We email you a 6-digit code, and your garden is created the first time you sign in.
        </p>

        <button
          onclick={handlePasskeyLogin}
          disabled={loading}
          class="btn ghost small text-subtle w-full flex items-center justify-center gap-half"
        >
          <Icon icon="ph:key" />
          <span>Use a passkey instead</span>
        </button>
      </div>
    </div>
  {:else if step === "code"}
    <div class="box p-1-half text-center rhythm">
      <div class="avatar-display mx-auto mb-half flex items-center justify-center" style="width: 3.5rem; height: 3.5rem; background: var(--color-surface); border-radius: 50%; border: 1px solid var(--color-border);">
        <Icon icon="ph:envelope" style="font-size: 1.75rem; color: var(--color-accent);" />
      </div>

      <div class="rhythm-compact">
        <h3 class="mb-quarter">Verification Code</h3>
        <p class="muted small mb-0">
          Enter the 6-digit code sent to <strong class="accent">{email}</strong>.
        </p>
      </div>

      <div class="flex-col gap-half items-center w-full mt">
        <input
          bind:this={codeInput}
          type="text"
          inputmode="numeric"
          pattern="[0-9]*"
          bind:value={code}
          placeholder="000000"
          maxlength="6"
          onkeydown={handleKey}
          disabled={loading}
          class="center font-mono bold text-center tracking-widest input-code w-full mb-half"
          style="font-size: 1.5rem; letter-spacing: 0.5rem;"
        />

        <button
          onclick={verifyCode}
          disabled={loading || code.length !== 6}
          class="btn w-full flex items-center justify-center gap-half"
        >
          {#if loading}
            <Loader />
            <span>Verifying...</span>
          {:else}
            <span>Continue</span>
          {/if}
        </button>
      </div>

      <div class="text-center mt flex-col gap-quarter items-center">
        <button
          class="btn ghost small text-subtle"
          onclick={sendCode}
          disabled={loading || resendIn > 0}
        >
          {resendIn > 0 ? `Resend code in ${resendIn}s` : "Didn't get it? Resend code"}
        </button>
        <p class="micro muted mb-0">Still nothing? Check your spam folder.</p>
        <button class="btn ghost small text-subtle" onclick={() => (step = "email")}>
          Wrong email? Go back
        </button>
      </div>
    </div>
  {:else if step === "username"}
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
          <button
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
  {:else if step === "success"}
    <div class="box p-2 text-center rhythm-compact">
      <div class="success-icon mb-half flex justify-center"><Icon icon="stnd:garden" width="3rem" height="3rem" /></div>
      <h3 class="mb-quarter">Welcome!</h3>
      <p class="muted small mb-0">You are now logged in.</p>
    </div>
  {/if}
</div>

<style>
  :global(.login-btn),
  .email-row {
    height: 2.25rem;
    min-height: 2.25rem;
    box-sizing: border-box;
    border-radius: var(--radius);
  }

  .email-row {
    padding: 0 var(--space-d2);
    border: var(--border);
    background-color: var(--color-surface-sunken);
    box-shadow: var(--shadow);
    transition: all var(--transition-fast);
    cursor: text;
  }

  .email-row:hover {
    background-color: var(--color-surface-raised);
  }

  .email-row:focus-within {
    border-color: var(--color-accent);
    box-shadow: var(--shadow-raised), 0 0 0 1px var(--color-accent);
  }

  :global(.email-icon) {
    color: var(--color-foreground);
    opacity: 0.8;
    font-size: 1em;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .email-input {
    border: none !important;
    background: transparent !important;
    box-shadow: none !important;
    outline: none !important;
    color: var(--color-foreground);
    font-family: var(--font-interface);
    font-size: 1em;
    line-height: 1;
    height: 100%;
    padding: 0 !important;
    margin: 0 !important;
    min-width: 0;
    width: 100%;
  }

  .email-input::placeholder {
    color: var(--color-muted);
    opacity: 0.75;
  }

  .email-submit-btn {
    border: none !important;
    background: transparent !important;
    box-shadow: none !important;
    padding: 0 0.25rem !important;
    margin: 0 !important;
    height: 100%;
    min-height: unset !important;
    color: var(--color-muted);
    cursor: pointer;
    border-radius: var(--radius);
    transition: all var(--transition-fast);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .email-submit-btn:disabled {
    opacity: 0.25;
    cursor: not-allowed;
  }

  .email-submit-btn:not(:disabled) {
    color: var(--color-accent);
  }

  .email-submit-btn:not(:disabled):hover {
    background: var(--color-surface);
    color: var(--color-foreground);
  }

  .input-compact {
    padding: 0.5rem 0.75rem;
    font-size: var(--scale-d2);
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
    background: var(--color-surface);
    transition: all 0.2s ease;
  }

  .input-compact:focus {
    outline: none;
    border-color: var(--color-accent);
    box-shadow: 0 0 0 2px var(--color-surface-hover);
  }

  .input-code {
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
    background: var(--color-surface);
    padding: var(--space-half);
  }

  .input-code:focus {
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
