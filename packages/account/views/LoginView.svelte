<script module>
  /** Every word the view writes, in English. A host passes `labels` to change any of them. */
  export const DEFAULT_LABELS = {
    title: "Log in",
    provider: "Continue with {provider}",
    passkey: "Use a passkey instead",
    emailLabel: "Email address",
    emailPlaceholder: "name@example.com",
    sendCode: "Send code",
    hint: "No password. We email you a 6-digit code.",
    codeTitle: "Verification code",
    codeHelp: "Enter the 6-digit code sent to {email}.",
    codePlaceholder: "000000",
    verify: "Continue",
    verifying: "Verifying…",
    resend: "Didn't get it? Resend code",
    resendIn: "Resend code in {seconds}s",
    spam: "Still nothing? Check your spam folder.",
    wrongEmail: "Wrong email? Go back",
    welcome: "Welcome!",
    welcomeText: "You are now logged in.",
    invalidEmail: "We need a valid email address to send you the code",
    codeSent: "Code sent! Check your inbox.",
    newCodeSent: "New code sent. Check your inbox.",
    sendFailed: "Failed to send the code",
    codeLength: "The code is 6 digits",
    invalidCode: "Invalid code",
    verifyFailed: "Verification failed.",
    passkeyDone: "Passkey verification successful!",
    passkeyFailed: "Passkey login failed.",
    socialFailed: "Failed to start the sign-in",
    network: "Network error. Please try again.",
  };
</script>

<script>
  /**
   * @component LoginView
   * @description The sign-in view of the launcher, complete: an email and the six-digit code sent to
   * it (with a "resend" that waits), a passkey, and the social providers you list. It sets the user
   * store when it is done, and says so with a short welcome. What differs from one app to the next
   * is the app's to give: the words (`labels`), the providers, a heading, and an extra step after
   * the code for what an account needs next (a username, a plan): `needsMore` says when, and the
   * `more` snippet is that step.
   *
   * @property {() => void} close - Closes the launcher; called when the welcome is over.
   * @property {() => void} [back] - Goes back to the previous launcher view.
   * @property {Record<string, string>} [labels] - Any of the words, for another language. A word may carry `{email}`, `{seconds}` or `{provider}`; see `DEFAULT_LABELS` in the source.
   * @property {string[]} [providers] - The social providers offered, by their name in the auth client. Defaults to ["google"]; [] offers none.
   * @property {boolean} [passkey] - Offer "use a passkey instead". Defaults to true.
   * @property {(user: object) => boolean} [needsMore] - After sign-in: does this account need the extra step?
   * @property {import('svelte').Snippet<[{ user: object, done: (user?: object) => void }]>} [more] - The extra step. Call `done(user)` when it is finished.
   * @property {(user: object) => void} [onDone] - Called after the welcome instead of closing the launcher.
   * @property {number} [welcomeMs] - How long the welcome stays. Defaults to 1500.
   * @property {import('svelte').Snippet} [heading] - Replaces the title above the sign-in methods.
   * @property {object} [client] - The auth client; defaults to `@stnd/account/client`'s.
   *
   * @example svelte
   * <LoginView {close} providers={["google"]} labels={{ title: "Connexion", provider: "Continuer avec {provider}" }} />
   *
   * @example svelte
   * <LoginView {close} needsMore={(u) => !u.username}>
   *   {#snippet more({ user, done })}<ChooseUsername {user} onchosen={done} />{/snippet}
   * </LoginView>
   */
  import { onDestroy, untrack } from "svelte";
  import Icon from "@stnd/icon/Icon.svelte";
  import Loader from "@stnd/icon/Loader.svelte";
  import { accountClient } from "../client.svelte.js";
  import { setUser, userStore } from "../models/User.js";


  let {
    close,
    back = undefined,
    labels = {},
    providers = ["google"],
    passkey = true,
    needsMore = undefined,
    more = undefined,
    onDone = undefined,
    welcomeMs = 1500,
    heading = undefined,
    client = accountClient,
  } = $props();

  const words = $derived({ ...DEFAULT_LABELS, ...labels });
  /** @param {string} key @param {Record<string, string | number>} [vars] */
  const t = (key, vars = {}) =>
    String(words[key] ?? key).replace(/\{(\w+)\}/g, (_, name) => String(vars[name] ?? `{${name}}`));

  const PROVIDER_ICONS = { google: "ph:google-logo", github: "ph:github-logo", apple: "ph:apple-logo", microsoft: "ph:microsoft-outlook-logo" };
  const providerName = (id) => id.charAt(0).toUpperCase() + id.slice(1);

  // Already signed in but with something left to do (a first sign-in with Google): straight to it.
  const startUser = userStore.get();
  // Where it starts is decided once, from what the props are when it opens.
  let step = $state(
    untrack(() => (startUser?.isAuthenticated && more && needsMore?.(startUser) ? "more" : "email")),
  ); // email | code | more | success
  let user = $state(startUser?.isAuthenticated ? startUser : null);
  let email = $state("");
  let code = $state("");
  let loading = $state(false);
  let emailInput = $state();
  let codeInput = $state();

  const toast = (message, kind = "info") => globalThis.window?.toast?.(message, kind);

  // The email can be slow: after a short wait the code step offers another one instead of
  // sending people back to the start.
  const RESEND_WAIT = 30;
  let resendIn = $state(0);
  let resendTimer;
  function startCountdown() {
    resendIn = RESEND_WAIT;
    clearInterval(resendTimer);
    resendTimer = setInterval(() => {
      resendIn -= 1;
      if (resendIn <= 0) clearInterval(resendTimer);
    }, 1000);
  }

  let welcomeTimer;
  onDestroy(() => {
    clearInterval(resendTimer);
    clearTimeout(welcomeTimer);
  });

  $effect(() => {
    if (step === "email") emailInput?.focus();
    if (step === "code") codeInput?.focus();
  });

  /** Signed in: the store knows, and either the app has more to ask or the welcome shows. */
  function signedIn(next) {
    user = next;
    setUser(next);
    if (more && needsMore?.(next)) {
      step = "more";
      return;
    }
    finish(next);
  }

  function finish(next = user) {
    step = "success";
    welcomeTimer = setTimeout(() => (onDone ? onDone(next) : close()), welcomeMs);
  }

  async function sendCode() {
    if (loading) return;
    if (!email.includes("@")) return toast(t("invalidEmail"), "error");
    loading = true;
    try {
      const { error } = await client.emailOtp.sendVerificationOtp({ email, type: "sign-in" });
      if (error) {
        toast(error.message || t("sendFailed"), "error");
      } else {
        const resent = step === "code";
        step = "code";
        startCountdown();
        toast(resent ? t("newCodeSent") : t("codeSent"), "success");
      }
    } catch {
      toast(t("network"), "error");
    } finally {
      loading = false;
    }
  }

  async function verifyCode() {
    if (loading) return;
    if (code.length !== 6) return toast(t("codeLength"), "error");
    loading = true;
    try {
      const { data, error } = await client.signIn.emailOtp({
        email,
        otp: code,
        type: "sign-in",
        callbackURL: globalThis.window?.location.href,
      });
      if (error) toast(error.message || t("invalidCode"), "error");
      else signedIn(data.user);
    } catch {
      toast(t("verifyFailed"), "error");
    } finally {
      loading = false;
    }
  }

  async function usePasskey() {
    loading = true;
    try {
      const { error } = await client.signIn.passkey();
      if (error) return toast(t("passkeyFailed"), "error");
      toast(t("passkeyDone"), "success");
      const { data } = await client.getSession();
      if (data?.user) signedIn({ ...data.user, isAuthenticated: true });
      else finish();
    } catch {
      toast(t("network"), "error");
    } finally {
      loading = false;
    }
  }

  /** @param {string} provider */
  async function useProvider(provider) {
    loading = true;
    try {
      // The provider redirects away, so what follows this only matters if it fails.
      const { error } = await client.signIn.social({ provider, callbackURL: globalThis.window?.location.href });
      if (error) {
        toast(error.message || t("socialFailed"), "error");
        loading = false;
      }
    } catch {
      toast(t("network"), "error");
      loading = false;
    }
  }
</script>

<div class="login">
  {#if step === "email"}
    <div class="stack">
      {#if heading}{@render heading()}{:else}<h3>{t("title")}</h3>{/if}

      {#each providers as provider (provider)}
        <button type="button" class="method" disabled={loading} onclick={() => useProvider(provider)}>
          <Icon icon={PROVIDER_ICONS[provider] ?? "ph:sign-in"} />
          <span>{t("provider", { provider: providerName(provider) })}</span>
        </button>
      {/each}

      <form
        class="email-row"
        onsubmit={(event) => {
          event.preventDefault();
          sendCode();
        }}
      >
        <Icon icon="ph:envelope" />
        <input
          bind:this={emailInput}
          bind:value={email}
          type="email"
          autocomplete="email"
          placeholder={t("emailPlaceholder")}
          aria-label={t("emailLabel")}
          disabled={loading}
        />
        <button type="submit" class="send" disabled={loading || !email.includes("@")} title={t("sendCode")} aria-label={t("sendCode")}>
          {#if loading}<Loader />{:else}<Icon icon="ph:arrow-right" />{/if}
        </button>
      </form>

      <p class="hint">{t("hint")}</p>

      {#if passkey}
        <button type="button" class="ghost small" disabled={loading} onclick={usePasskey}>
          <Icon icon="ph:key" />
          <span>{t("passkey")}</span>
        </button>
      {/if}
    </div>
  {:else if step === "code"}
    {@const [before, after] = t("codeHelp", { email: "\u0000" }).split("\u0000")}
    <form
      class="stack"
      onsubmit={(event) => {
        event.preventDefault();
        verifyCode();
      }}
    >
      <Icon icon="ph:envelope" width="2rem" height="2rem" />
      <h3>{t("codeTitle")}</h3>
      <p class="hint">{before}<strong>{email}</strong>{after}</p>
      <input
        bind:this={codeInput}
        bind:value={code}
        class="code"
        inputmode="numeric"
        pattern="[0-9]*"
        maxlength="6"
        autocomplete="one-time-code"
        placeholder={t("codePlaceholder")}
        aria-label={t("codeTitle")}
        disabled={loading}
      />
      <button type="submit" disabled={loading || code.length !== 6}>
        {#if loading}<Loader /> <span>{t("verifying")}</span>{:else}<span>{t("verify")}</span>{/if}
      </button>
      <button type="button" class="ghost small" disabled={loading || resendIn > 0} onclick={sendCode}>
        {resendIn > 0 ? t("resendIn", { seconds: resendIn }) : t("resend")}
      </button>
      <p class="hint">{t("spam")}</p>
      <button type="button" class="ghost small" onclick={() => (step = "email")}>{t("wrongEmail")}</button>
    </form>
  {:else if step === "more" && more}
    {@render more({ user, done: (next) => finish(next ?? user) })}
  {:else if step === "success"}
    <div class="stack">
      <h3>{t("welcome")}</h3>
      <p class="hint">{t("welcomeText")}</p>
    </div>
  {/if}
</div>

<style>
  .login {
    padding: var(--space-d2);
  }
  .stack {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-d2);
    text-align: center;
  }
  .stack > :is(button, form, input) {
    width: 100%;
  }
  .method,
  .stack > button,
  .email-row {
    min-height: calc(var(--space) + var(--space-half));
    border-radius: var(--radius);
  }
  .method {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-d3);
  }
  .email-row {
    display: flex;
    align-items: center;
    gap: var(--space-d3);
    padding-inline: var(--space-d2);
    border: var(--border);
    background: var(--color-surface-sunken);
    cursor: text;
  }
  .email-row:focus-within {
    border-color: var(--color-accent);
  }
  .email-row input {
    flex: 1;
    min-width: 0;
    border: none;
    background: transparent;
    box-shadow: none;
    outline: none;
    padding: 0;
    margin: 0;
  }
  .send {
    display: inline-flex;
    align-items: center;
    padding: var(--space-d4);
    border: none;
    background: transparent;
    box-shadow: none;
    color: var(--color-accent);
  }
  .send:disabled {
    color: var(--color-muted);
    opacity: 0.4;
  }
  .code {
    text-align: center;
    font-family: var(--font-monospace);
    font-size: var(--scale-2);
    letter-spacing: var(--space-d3);
  }
  .hint {
    margin: 0;
    font-size: var(--scale-d3);
    color: var(--color-muted);
  }
  .ghost {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-d3);
  }
</style>
