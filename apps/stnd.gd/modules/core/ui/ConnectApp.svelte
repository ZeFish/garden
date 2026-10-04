<script>
  import { onMount } from "svelte";
  import Icon from "@stnd/icon/Icon.svelte";
  import Loader from "@stnd/icon/Loader.svelte";
  import { signOut } from "@stnd/account/client";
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

  // "Not this account?": sign out right here and go straight to the sign-in, so
  // switching accounts does not mean leaving for another tab to log out first.
  // The page reloads once signed out (the session lives in a cookie), and the
  // mark below opens the sign-in on the other side of that reload.
  const SWITCH_KEY = "stnd:connect-switch";
  let switching = $state(false);
  async function useAnotherAccount() {
    switching = true;
    try {
      await signOut();
    } catch (e) {
      console.error(e);
    }
    try {
      sessionStorage.setItem(SWITCH_KEY, String(Date.now()));
    } catch {
      /* storage blocked: they press Sign in */
    }
    window.location.reload();
  }
  onMount(() => {
    try {
      const at = Number(sessionStorage.getItem(SWITCH_KEY) || 0);
      sessionStorage.removeItem(SWITCH_KEY);
      if (at && Date.now() - at < 60 * 1000 && !userStore.get()?.isAuthenticated) startSignIn();
    } catch {
      /* nothing to resume */
    }
  });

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

<div class="connect-app center-content py-3" style="padding-inline: var(--space);">
  <div class="card" style="max-width: 420px; margin: 0 auto;">
    {#if !currentUser?.isAuthenticated}
      <header>
        <h3 class="connect-title"><span>Connect {appLabel}</span><Icon icon="stnd:garden" width="1cap" height="1cap" /></h3>
      </header>
      <div class="rhythm-compact">
        <p>Sign in to connect {appLabel} to your garden.</p>
        <button class="btn primary w-full" onclick={startSignIn}>Sign in</button>
      </div>
    {:else if !currentUser?.username}
      <header>
        <h3 class="connect-title"><span>One more step</span><Icon icon="stnd:garden" width="1cap" height="1cap" /></h3>
      </header>
      <div class="rhythm-compact">
        <p>Choose your username, the address of your garden, then {appLabel} can connect.</p>
        <button class="btn primary w-full" onclick={startSignIn}>Choose a username</button>
      </div>
      <footer>
        <button class="btn ghost small" onclick={useAnotherAccount} disabled={switching}>Use another account</button>
      </footer>
    {:else if handedOff}
      <header>
        <h3 class="connect-title"><span>{appLabel} is connected</span><Icon icon="stnd:garden" width="1cap" height="1cap" /></h3>
      </header>
      <div class="rhythm-compact">
        <p>Your browser may ask to open {appLabel}: say yes. You can close this tab afterwards.</p>
        <p class="micro muted mb-0"><a href={handoffUrl}>Nothing happened? Open {appLabel} again</a></p>
        {#if app === "obsidian" && connectCode}
          <div>
            <p class="micro muted">
              Obsidian did not open, or said &ldquo;Unrecognized URI action&rdquo;? Copy this code, then in Obsidian run
              <strong>Paste connection code</strong> (Settings, Standard Garden).
            </p>
            <button class="btn small" onclick={copyCode}>{codeCopied ? "Copied" : "Copy connection code"}</button>
          </div>
        {/if}
      </div>
    {:else if connecting}
      <header>
        <h3 class="connect-title"><span>Connecting {appLabel}</span><Loader /></h3>
      </header>
    {:else}
      <header>
        <h3 class="connect-title"><span>Connect {appLabel}</span><Icon icon="stnd:garden" width="1cap" height="1cap" /></h3>
      </header>
      <div class="rhythm-compact">
        <p>
          {appLabel} will be able to publish notes and read your stats as
          <strong>@{currentUser.username}</strong>. Other apps you have connected stay as they are.
        </p>
        {#if error}
          <div class="callout compact" data-callout="warning">
            <div class="callout-content">
              <p class="micro mb-0">{error}</p>
            </div>
          </div>
        {/if}
        <button class="btn primary w-full" onclick={handleConnect} disabled={connecting}>
          Connect {appLabel} as @{currentUser.username}
        </button>
      </div>
      <footer>
        <button class="btn ghost small" onclick={useAnotherAccount} disabled={switching}>
          Not @{currentUser.username}? Use another account
        </button>
      </footer>
    {/if}
  </div>
</div>

<style>
  /* The mark lives inside the title, at the end of its line: 1cap is the cap
     height of the title's own type, so it follows the title's size and sits on
     its baseline instead of being centred in the block. */
  .connect-title {
    display: flex;
    justify-content: space-between;
    align-items: first baseline;
    gap: var(--space-d2);
  }
</style>
