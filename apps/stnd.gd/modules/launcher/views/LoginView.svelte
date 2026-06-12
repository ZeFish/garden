<script>
  import { userStore, setUser } from "@modules/core/models/User";
  import { signIn } from "@stnd/account/client";
  import { launcherView } from "@stnd/launcher/launcher";

  // Props
  let { close, back } = $props();

  // State
  let email = $state("");
  let code = $state("");
  let step = $state("email"); // email | code | success | username
  let loading = $state(false);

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
      const { data, error } = await signIn.emailOtp({
        email,
        type: "sign-in",
      });

      if (error) {
        window.toast(error.message || "Failed to send code", "error");
      } else {
        step = "code";
        window.toast("Code sent successfully!", "success");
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
            close(); // Close gate on success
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
                close();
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
        const result = await actions.checkUsername({ username: value });

        if (result.available) {
          usernameStatus = "available";
          usernameMessage = "✓ Available";
        } else {
          usernameStatus = "taken";
          usernameMessage = "Username not available";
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
      // Use Astro Action instead of fetch
      const { actions } = await import("astro:actions");
      const { data, error } = await actions.setWardname({ username });

      if (error) {
        window.toast(error.message || "Failed to set username", "error");
      } else if (data.success) {
        step = "success";
        setUser(data.user); // Update with new username
        window.toast("Username set successfully!", "success");
        console.info("You now have your identity!", data.user);
        // A username was just chosen = the account is brand new. There is no
        // dashboard — hand over the API key right away (it unlocks Obsidian,
        // the CLI and the API; ApiView offers Rotate + Copy).
        setTimeout(() => {
          launcherView("::api");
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

<div class="rhythm mb">
  {#if step === "email"}
    <div class="text-center px">
      <h4 class="text-center mt mb-leading">
        What's your email so you can have your code?
      </h4>

      <input
        bind:this={emailInput}
        type="email"
        bind:value={email}
        placeholder="name@example.com"
        onkeydown={handleKey}
        disabled={loading}
        class="mb-0"
      />
      <button
        onclick={sendCode}
        disabled={loading}
        class="mx-auto secondary mt"
      >
        {loading ? "Sending..." : "Continue with Email"}
      </button>

      <hr class="dim mb-half mt-half" />
      <div class="text-center">
        <button
          onclick={handlePasskeyLogin}
          disabled={loading}
          class="mx-auto primary"
        >
          Passkey (FaceID / TouchID)
        </button>
      </div>

      <div class="text-center mt-half">
        <button
          onclick={handleGoogleLogin}
          disabled={loading}
          class="mx-auto secondary outline"
        >
          Sign in with Google
        </button>
      </div>
    </div>
  {:else if step === "code"}
    <div class="box p text-center">
      <p class="muted small mb-half">
        Enter the 6-digit code sent to <strong class="accent">{email}</strong>.
      </p>
      <fieldset class="mb-0">
        <input
          bind:this={codeInput}
          type="text"
          bind:value={code}
          placeholder="123456"
          maxlength="6"
          onkeydown={handleKey}
          disabled={loading}
          class="center"
        />
        <button onclick={verifyCode} disabled={loading}>
          {loading ? "Verifying..." : "Login"}
        </button>
      </fieldset>

      <a class="small mt-half" href="void(0);" onclick={() => (step = "email")}>
        Wrong email?
      </a>
    </div>
  {:else if step === "username"}
    <div class="box p">
      <p class="muted small mb-half">
        How would you like to be identified in the garden? This will be your
        public username.
      </p>

      <fieldset class="mb-0">
        <input
          bind:this={usernameInput}
          type="text"
          bind:value={username}
          placeholder="Wanted username here..."
          onkeydown={handleKey}
          disabled={loading}
          class:warn={usernameStatus === "checking"}
          class:success={usernameStatus === "available"}
          class:error={usernameStatus === "taken" ||
            usernameStatus === "invalid"}
        />
        <button
          onclick={submitUsername}
          disabled={loading || usernameStatus !== "available"}
        >
          {loading ? "Setting..." : "Continue"}
        </button>
      </fieldset>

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

      <p class="micro muted mt-half font-interface mb-0">
        3-30 characters, letters, numbers, underscores, and hyphens only
      </p>
    </div>
  {:else if step === "success"}
    <div class="box p text-center">
      <div class="success-icon display mb-half">🌱</div>
      <h3 class="mb-half">Welcome!</h3>
      <p class="muted small mb-0">You are now logged in.</p>
    </div>
  {/if}
</div>

<style>
  @keyframes pulse {
    0%,
    100% {
      opacity: 1;
    }
    50% {
      opacity: 0.7;
    }
  }
</style>
