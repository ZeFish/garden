<script>
  import { onMount } from "svelte";
  import { userStore } from "@modules/core/models/User";
  import { actions } from "astro:actions";
  import { launcherView } from "@stnd/launcher/launcher";
  import { appKeyLabel } from "@modules/core/models/connectedApps";

  // Props using Svelte 5 runes
  // NOTE: prop is named `connectState`, not `state` — a plain `state`
  // binding shadows the `$state` rune and silently breaks every `$state(...)`
  // call below (Svelte reparses them as store-subscription syntax instead).
  let { app, callback, appLabel, connectState = "", device = "" } = $props();

  let currentUser = $state(userStore.get());
  onMount(() => {
    const unsubscribe = userStore.subscribe((value) => {
      currentUser = value;
    });
    return unsubscribe;
  });

  let connecting = $state(false);
  let error = $state("");
  let handedOff = $state(false);
  let handoffUrl = $state("");
  // The same parameters the link carries, as one string to paste: for a phone,
  // where Obsidian is often restarted while the browser is open and a link that
  // arrives before plugins have loaded is dropped ("Unrecognized URI action").
  let connectCode = $state("");
  let codeCopied = $state(false);

  function toBase64Url(text) {
    return btoa(unescape(encodeURIComponent(text)))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(connectCode);
      codeCopied = true;
      setTimeout(() => (codeCopied = false), 2500);
    } catch {
      /* the code stays on screen to select by hand */
    }
  }

  // Someone who opens this page already signed in gets the explicit button: it
  // shows which account is about to be connected. Someone who has just signed
  // in HERE, having come from the app, has already said yes: connecting is
  // automatic, so there is no second click on the way back. The mark survives
  // the Google redirect (a full page load) in sessionStorage, for ten minutes,
  // for this app only, and only when the app sent its one-time token.
  const AUTO_KEY = "stnd:connect-auto";
  function markAutoConnect() {
    if (!connectState) return;
    try {
      sessionStorage.setItem(AUTO_KEY, JSON.stringify({ app, at: Date.now() }));
    } catch {
      /* storage blocked: they just press Connect */
    }
  }
  function takeAutoConnect() {
    try {
      const raw = sessionStorage.getItem(AUTO_KEY);
      if (!raw) return false;
      sessionStorage.removeItem(AUTO_KEY);
      const mark = JSON.parse(raw);
      return mark.app === app && Date.now() - mark.at < 10 * 60 * 1000;
    } catch {
      return false;
    }
  }
  function startSignIn() {
    markAutoConnect();
    launcherView("::login");
  }

  // Ready = signed in with a username. When that happens after a sign-in that
  // started on this page, hand the key over without asking again.
  let autoTried = false;
  $effect(() => {
    if (autoTried || !connectState) return;
    if (currentUser?.isAuthenticated && currentUser?.username && !connecting && !handedOff) {
      if (takeAutoConnect()) {
        autoTried = true;
        handleConnect();
      }
    }
  });

  async function handleConnect() {
    connecting = true;
    error = "";
    try {
      const { data, error: actionError } = await actions.createAppKey({
        label: appKeyLabel(app, device),
      });
      if (actionError) {
        throw new Error(actionError.message || "Failed to create API key");
      }
      if (!data?.success || !data.apiKey) {
        throw new Error("No key returned");
      }

      // Hand the fresh key to the native app via its own URL scheme — never
      // via a caller-supplied redirect (that would let anyone phish a key by
      // sending a logged-in user a crafted link with their own callback).
      const url = new URL(callback);
      url.searchParams.set("key", data.apiKey);
      url.searchParams.set("username", data.username || "");
      if (data.tier) url.searchParams.set("tier", data.tier);
      // Echo back whatever nonce the app opened us with (Obsidian validates
      // this on its end); a link without one just gets none.
      if (connectState) url.searchParams.set("state", connectState);
      handoffUrl = url.toString();
      connectCode = toBase64Url(
        JSON.stringify({
          key: data.apiKey,
          username: data.username || "",
          tier: data.tier || "",
          state: connectState || "",
        }),
      );
      handedOff = true;
      connecting = false;
      window.location.href = handoffUrl;
    } catch (e) {
      console.error(e);
      error = e.message || "Connection failed";
      connecting = false;
    }
  }
</script>

<div class="connect-app center-content py-3">
  <div class="card border p-1-half rhythm" style="max-width: 420px; margin: 0 auto;">
    {#if !currentUser?.isAuthenticated}
      <div class="rhythm-compact center">
        <div class="display muted">🌱</div>
        <h2 class="mb-0">Connect {appLabel}</h2>
        <p class="muted">Sign in to connect {appLabel} to your garden.</p>
        <button class="btn primary mt" onclick={startSignIn}>
          Sign in
        </button>
      </div>
    {:else if !currentUser?.username}
      <div class="rhythm-compact center">
        <div class="display muted">🌱</div>
        <h2 class="mb-0">One more step</h2>
        <p class="muted">Choose your username, the address of your garden, then {appLabel} can connect.</p>
        <button class="btn primary mt" onclick={startSignIn}>
          Choose a username
        </button>
      </div>
    {:else if handedOff}
      <div class="rhythm-compact center">
        <div class="display muted">🌱</div>
        <h2 class="mb-0">{appLabel} is connected</h2>
        <p class="muted">Your browser may ask to open {appLabel}: say yes. You can close this tab afterwards.</p>
        <p class="micro muted mb-0"><a href={handoffUrl}>Nothing happened? Open {appLabel} again</a></p>
        {#if app === "obsidian" && connectCode}
          <div class="mt">
            <p class="micro muted">
              Obsidian did not open, or said &ldquo;Unrecognized URI action&rdquo;? Copy this code, then in Obsidian run
              <strong>Paste connection code</strong> (Settings, Standard Garden).
            </p>
            <button class="btn small" onclick={copyCode}>{codeCopied ? "Copied" : "Copy connection code"}</button>
          </div>
        {/if}
      </div>
    {:else if connecting}
      <div class="rhythm-compact center">
        <p class="muted">Connecting {appLabel}…</p>
      </div>
    {:else}
      <div class="rhythm-compact">
        <h2 class="mb-0">Connect {appLabel}</h2>
        <p class="muted micro mb">
          {appLabel} will be able to publish notes and read your stats as
          <strong>@{currentUser.username}</strong>. Other apps you have
          connected stay as they are.
        </p>
        {#if error}
          <div class="callout compact mb" data-callout="warning">
            <div class="callout-content">
              <p class="micro mb-0">{error}</p>
            </div>
          </div>
        {/if}
        <button class="btn primary" onclick={handleConnect} disabled={connecting}>
          Connect {appLabel}
        </button>
      </div>
    {/if}
  </div>
</div>
