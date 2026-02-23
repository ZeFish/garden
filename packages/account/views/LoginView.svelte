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
            const { data, error } =
                await accountClient.emailOtp.sendVerificationOtp({
                    email,
                    type: "sign-in",
                });

            if (error) {
                window.toast(
                    error.message || "Failed to send login link.",
                    "error",
                );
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
                        window.toast(
                            "Passkey verification successful!",
                            "success",
                        );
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

<div class="rhythm mb">
    {#if step === "email"}
        <div class="text-center px">
            <h4 class="text-center mt mb-leading">Log in to your account</h4>

            <input
                type="email"
                bind:value={email}
                placeholder="name@example.com"
                onkeydown={handleKey}
                disabled={loading}
                class="mb-0 center"
            />
            <button
                onclick={handleEmailLogin}
                disabled={loading}
                class="mx-auto secondary"
            >
                {loading ? "Sending..." : "Continue with Email"}
            </button>
        </div>

        <hr class="dim mb-half mt" />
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
    {:else}
        <div class="text-center px">
            <h4 class="text-center mt mb-leading">Enter verification code</h4>
            <p
                class="mb-half mt-0"
                style="font-size: var(--size-sm); color: var(--color-muted)"
            >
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
                class="mb-0 center"
                style="letter-spacing: 0.5rem; font-size: 1.5rem; font-weight: bold;"
            />
            <button
                onclick={handleVerifyOTP}
                disabled={loading || otp.length !== 6}
                class="mx-auto primary"
            >
                {loading ? "Verifying..." : "Verify Code"}
            </button>
            <button
                class="mx-auto secondary subtle-link mt-half text-sm"
                onclick={() => (step = "email")}
                disabled={loading}
                style="background: transparent; border: none; font-size: var(--size-xs); text-decoration: underline; cursor: pointer;"
            >
                Use a different email
            </button>
        </div>
    {/if}
</div>
