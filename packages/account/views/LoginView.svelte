<script>
    import { signIn } from "@stnd/account/client";

    // Props
    let { close, back } = $props();

    // State
    let email = $state("");
    let loading = $state(false);

    async function handleEmailLogin() {
        if (!email.includes("@")) {
            window.toast("Please enter a valid email address.", "error");
            return;
        }

        loading = true;
        try {
            // Use passkey or magic link based on our setup. Let's use emailOTP/magic link for now.
            // Assuming Magic Link was enabled in BetterAuth config.
            const { data, error } = await signIn.magicLink({
                email,
                callbackURL: window.location.href, // Redirect back to current page
            });

            if (error) {
                window.toast(
                    error.message || "Failed to send login link.",
                    "error",
                );
            } else {
                window.toast("Check your email for a login link!", "success");
                setTimeout(() => {
                    close();
                }, 1500);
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
            const { data, error } = await signIn.social({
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
            const { data, error } = await signIn.passkey({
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
            handleEmailLogin();
        }
    }
</script>

<div class="rhythm mb">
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
            {loading ? "Sending..." : "Send Magic Link"}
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
</div>
