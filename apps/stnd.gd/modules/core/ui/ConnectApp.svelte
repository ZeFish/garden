<script>
  import { onMount } from "svelte";
  import { userStore } from "@modules/core/models/User";
  import { actions } from "astro:actions";
  import { launcherView } from "@stnd/launcher/launcher";

  // Props using Svelte 5 runes
  // NOTE: prop is named `connectState`, not `state` — a plain `state`
  // binding shadows the `$state` rune and silently breaks every `$state(...)`
  // call below (Svelte reparses them as store-subscription syntax instead).
  let { app, callback, appLabel, connectState = "" } = $props();

  let currentUser = $state(userStore.get());
  onMount(() => {
    const unsubscribe = userStore.subscribe((value) => {
      currentUser = value;
    });
    return unsubscribe;
  });

  let connecting = $state(false);
  let error = $state("");

  async function handleConnect() {
    connecting = true;
    error = "";
    try {
      const { data, error: actionError } = await actions.createAppKey({
        label: app,
      });
      if (actionError) {
        throw new Error(actionError.message || "Échec de la création de la clé");
      }
      if (!data?.success || !data.apiKey) {
        throw new Error("Aucune clé retournée");
      }

      // Hand the fresh key to the native app via its own URL scheme — never
      // via a caller-supplied redirect (that would let anyone phish a key by
      // sending a logged-in user a crafted link with their own callback).
      const url = new URL(callback);
      url.searchParams.set("key", data.apiKey);
      url.searchParams.set("username", data.username || "");
      if (data.tier) url.searchParams.set("tier", data.tier);
      // Echo back whatever nonce the app opened us with (Obsidian validates
      // this on its end); apps that don't send one (Reveal) just get none.
      if (connectState) url.searchParams.set("state", connectState);
      window.location.href = url.toString();
    } catch (e) {
      console.error(e);
      error = e.message || "La connexion a échoué";
      connecting = false;
    }
  }
</script>

<div class="connect-app center-content py-3">
  <div class="card border p-1-half rhythm" style="max-width: 420px; margin: 0 auto;">
    {#if !currentUser?.isAuthenticated}
      <div class="rhythm-compact center">
        <div class="display muted">🔑</div>
        <h2 class="mb-0">Connecter {appLabel}</h2>
        <p class="muted">Vous devez être connecté pour lier {appLabel} à votre Jardin.</p>
        <button class="btn primary mt" onclick={() => launcherView("::login")}>
          Se connecter
        </button>
      </div>
    {:else if connecting}
      <div class="rhythm-compact center">
        <p class="muted">Connexion de {appLabel} en cours…</p>
      </div>
    {:else}
      <div class="rhythm-compact">
        <h2 class="mb-0">Connecter {appLabel}</h2>
        <p class="muted micro mb">
          {appLabel} pourra publier des notes et lire vos statistiques avec le
          compte <strong>@{currentUser.username}</strong>. Une clé propre à
          {appLabel} sera créée — elle n'affecte aucune autre intégration déjà
          connectée (l'extension Obsidian, par exemple).
        </p>
        {#if error}
          <div class="callout compact mb" data-callout="warning">
            <div class="callout-content">
              <p class="micro mb-0">{error}</p>
            </div>
          </div>
        {/if}
        <button class="btn primary" onclick={handleConnect} disabled={connecting}>
          Autoriser {appLabel}
        </button>
      </div>
    {/if}
  </div>
</div>
