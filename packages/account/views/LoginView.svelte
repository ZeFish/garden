<script>
  import { accountClient } from "@stnd/account/client";

  // Props
  let { close, back } = $props();

  // State
  let email = $state("");
  let otp = $state("");
  let loading = $state(false);
  let step = $state("email"); // "email" | "otp"

  async function handleEmailLogin() {
    if (!email.includes("@")) {
      window.toast("Please enter a valid email address.", "error");
      return;
    }

    loading = true;
    try {
      // Trigger BOTH Magic Link and OTP email using the emailOTP plugin's magic-link feature.
      const { data, error } = await accountClient.emailOtp.sendVerificationOtp({
        email,
        type: "sign-in",
      });

      if (error) {
        window.toast(error.message || "Failed to send login link.", "error");
      } else {
        window.toast("Check your email for the code!", "success");
        step = "otp";
      }
    } catch (e) {
      window.toast("Network error. Please try again.", "error");
      console.error(e);
    } finally {
      loading = false;
    }
  }

  async function handleVerifyOTP() {
    if (otp.length !== 6) {
      window.toast("Please enter the 6-digit code.", "error");
      return;
    }

    loading = true;
    try {
      // We pass callbackURL so BetterAuth resolves the session correctly if needed
      const { data, error } = await accountClient.signIn.emailOtp({
        email,
        otp,
        type: "sign-in",
        callbackURL: window.location.href,
      });

      if (error) {
        window.toast(error.message || "Invalid code.", "error");
      } else {
        window.toast("Login successful!", "success");
        setTimeout(() => close(), 1000);
      }
    } catch (e) {
      window.toast("Network error. Please try again.", "error");
      console.error(e);
    } finally {
      loading = false;
    }
  }

  async function handleGoogleLogin() {
    loading = true;
    try {
      const { data, error } = await accountClient.signIn.social({
        provider: "google",
        callbackURL: window.location.href,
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

  async function handlePasskeyLogin() {
    loading = true;
    try {
      const { data, error } = await accountClient.signIn.passkey({
        fetchOptions: {
          onSuccess: () => {
            window.toast("Passkey verification successful!", "success");
            setTimeout(() => {
              close();
            }, 1000);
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

  function handleKey(e) {
    if (e.key === "Enter") {
      if (step === "email") {
        handleEmailLogin();
      } else {
        handleVerifyOTP();
      }
    }
  }
</script>

<div class="p pt-2">
  {#if step === "email"}
    <div class="text-center">
      <h3 class="text-center">Log in to your account</h3>

      <div class="flex justify-center no-rhythm">
        <button onclick={handleGoogleLogin} disabled={loading} class="h-2 px">
          Sign in with Google
        </button>
        <button onclick={handlePasskeyLogin} disabled={loading} class="h-2 px">
          Passkey (FaceID / TouchID)
        </button>
      </div>
      <hr class="my" />

      <div class="flex justify-center no-rhythm">
        <input
          type="email"
          bind:value={email}
          placeholder="name@example.com"
          onkeydown={handleKey}
          disabled={loading}
          class="mb-0 w-12"
        />
        <button onclick={handleEmailLogin} disabled={loading}>
          {loading ? "Sending..." : "Continue with Email"}
        </button>
      </div>
    </div>
  {:else}
    <div class="text-center flex-col">
      <h3>Enter verification code</h3>
      <p class="text-sm text-muted">
        We sent a 6-digit code to {email}
      </p>
      <input
        type="text"
        inputmode="numeric"
        pattern="[0-9]*"
        maxlength="6"
        bind:value={otp}
        placeholder="000000"
        onkeydown={handleKey}
        disabled={loading}
        class="m-auto text-center w-10"
        style="letter-spacing: 0.5rem; font-size: 1.5rem; font-weight: bold;"
      />

      <button
        onclick={handleVerifyOTP}
        disabled={loading || otp.length !== 6}
        class="mx-auto secondary"
      >
        {loading ? "Verifying..." : "Verify Code"}
      </button>
      <button
        class="ghost small text-subtle"
        onclick={() => (step = "email")}
        disabled={loading}
      >
        Use a different email
      </button>
    </div>
  {/if}
</div>
