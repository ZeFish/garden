<script>
  import Icon from "@stnd/icon/Icon.svelte";

  let {
    currentUser,
    isPro,
    quotaData,
    proSettings,
    isSavingProSetting,
    onLogin,
    onToggleProSetting,
  } = $props();
</script>

<header>
  <h3>Mon Jardin & Quota</h3>
  <p class="muted">Surveillez l'utilisation de vos ressources et vos canaux de diffusion.</p>
</header>

{#if !currentUser || !currentUser.isAuthenticated}
  <div class="pro-locked-banner mb-1">
    <Icon icon="ph:lock-key" />
    <span>Connectez-vous pour surveiller vos quotas de stockage et canaux de diffusion.</span>
  </div>
  <button type="button" class="accent small" onclick={onLogin}>
    Se connecter au Jardin
  </button>
{:else}
  <div class="settings-group">
    <div class="settings-row vertical">
      <div class="row-label full-width flex justify-between items-center mb-half">
        <div>
          <span class="title">Stockage des Médias & Pièces Jointes</span>
          <span class="subtitle">Images, PDFs et pièces jointes stockés sur R2</span>
        </div>
        <span class="storage-fraction">
          <strong>{quotaData?.formattedUsed || "0 B"}</strong> / {quotaData?.formattedQuota || (isPro ? "25 GB" : "1 GB")}
        </span>
      </div>
      <div class="progress-track full-width">
        <div
          class="progress-fill {quotaData?.percentUsed > 85 ? 'danger' : ''}"
          style="width: {Math.min(100, Math.max(2, quotaData?.percentUsed || 0))}%;"
        ></div>
      </div>
    </div>

    <div class="settings-row">
      <div class="row-label">
        <span class="title">Nombre de notes actives</span>
        <span class="subtitle">Notes pérennes créées dans votre jardin</span>
      </div>
      <div class="row-control">
        <span class="counter-badge">
          <strong>{quotaData?.notesCount ?? "..."}</strong> {isPro ? "notes (Illimité)" : "notes (Illimité, 1 Go de stockage)"}
        </span>
      </div>
    </div>
  </div>

  <h4 class="section-title">Flux de syndication</h4>
  <div class="settings-group mb-1">
    <div class="settings-row">
      <div class="row-label">
        <span class="title">Flux RSS public</span>
        <span class="subtitle">Permet à vos lecteurs de s'abonner via leur lecteur RSS</span>
      </div>
      <div class="row-control">
        <a href="/feed.xml" class="btn small ghost" target="_blank">
          <Icon icon="ph:rss" />
          <span>/feed.xml</span>
        </a>
      </div>
    </div>
  </div>

  <h4 class="section-title">Hyphe (IA) & Confidentialité</h4>
  <div class="settings-group">
    <div class="settings-row">
      <div class="row-label">
        <span class="title">Activer Hyphe (IA sémantique)</span>
        <span class="subtitle">
          {proSettings.gardenHyphe
            ? "Actif : vos notes publiques et non listées sont vectorisées sur Cloudflare Workers AI (aucun tiers, aucun entraînement)."
            : "Désactivé : aucune de vos notes n'est envoyée à l'IA et vos vecteurs existants sont supprimés de l'index."}
        </span>
      </div>
      <div class="row-control">
        <button
          type="button"
          class="apple-switch"
          data-active={proSettings.gardenHyphe ? "" : undefined}
          disabled={isSavingProSetting}
          onclick={() => onToggleProSetting("gardenHyphe", !proSettings.gardenHyphe)}
          aria-label="Activer ou désactiver Hyphe (IA) pour tout le compte"
        >
          <span class="apple-switch-thumb"></span>
        </button>
      </div>
    </div>

    {#if proSettings.gardenHyphe}
      <div class="settings-row">
        <div class="row-label">
          <span class="title">Hyphe lit mes notes privées</span>
          <span class="subtitle">
            {proSettings.gardenHyphePrivate
              ? "Hyphe peut chercher dans vos notes privées, pour vous seul. Aucune autre personne ne les voit dans ses réponses."
              : "Désactivé : vos notes privées et protégées par mot de passe n'entrent jamais dans l'IA. Seules vos notes publiques et non listées sont lues."}
          </span>
        </div>
        <div class="row-control">
          {#if isPro}
            <button
              type="button"
              class="apple-switch"
              data-active={proSettings.gardenHyphePrivate ? "" : undefined}
              disabled={isSavingProSetting}
              onclick={() => onToggleProSetting("gardenHyphePrivate", !proSettings.gardenHyphePrivate)}
              aria-label="Basculer la lecture des notes privées par Hyphe"
            >
              <span class="apple-switch-thumb"></span>
            </button>
          {:else}
            <span class="code-badge">Pro</span>
          {/if}
        </div>
      </div>
    {/if}
  </div>

  <h4 class="section-title">Réseau Mycelium & Découvrabilité</h4>
  <div class="settings-group">
    <div class="settings-row">
      <div class="row-label">
        <span class="title">Connexion au réseau Mycelium</span>
        <span class="subtitle">
          {proSettings.gardenMycelium
            ? "Vos notes publiques participent au graphe global et aux suggestions similaires."
            : "Jardin isolé : exclu de la recherche publique globale et du graphe mondial."}
        </span>
      </div>
      <div class="row-control">
        {#if isPro}
          <button
            type="button"
            class="apple-switch"
            data-active={proSettings.gardenMycelium ? "" : undefined}
            disabled={isSavingProSetting}
            onclick={() => onToggleProSetting("gardenMycelium", !proSettings.gardenMycelium)}
            aria-label="Basculer le réseau Mycelium"
          >
            <span class="apple-switch-thumb"></span>
          </button>
        {:else}
          <span class="code-badge">Actif (Pro pour isoler)</span>
        {/if}
      </div>
    </div>
  </div>
{/if}
