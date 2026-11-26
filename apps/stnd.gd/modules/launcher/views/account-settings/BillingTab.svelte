<script>
  import Icon from "@stnd/icon/Icon.svelte";
  import Loader from "@stnd/icon/Loader.svelte";

  let {
    currentUser,
    isPro,
    stripeLoading,
    proSettings,
    isSavingProSetting,
    domainData,
    domainInput = $bindable(""),
    isSavingDomain,
    apiKeyDisplay,
    showApiKey = $bindable(false),
    apiCopied,
    quotaData,
    onBilling,
    onToggleProSetting,
    onSetDomain,
    onCopyApiKey,
  } = $props();
</script>

<header>
  <h3>Abonnement Standard Pro</h3>
  <p class="muted">Un sanctuaire pérenne pour votre réflexion et vos écrits indépendants.</p>
</header>

{#if !isPro}
  <div class="pro-plan-card mb-1">
    <div class="plan-header">
      <div>
        <span class="plan-tier-tag">Standard Pro</span>
        <h3 class="plan-price">80 $ / an</h3>
      </div>
      <button type="button"
        class="accent"
        onclick={onBilling}
        disabled={stripeLoading}
      >
        {#if stripeLoading}
          <Loader class="mr-quarter" />
          <span>Chargement...</span>
        {:else if !currentUser?.isAuthenticated}
          <Icon icon="ph:sparkle" class="mr-quarter" />
          <span>S'abonner à Pro (80 $/an)</span>
        {:else}
          <Icon icon="ph:sparkle" class="mr-quarter" />
          <span>Passer à Pro (80 $/an)</span>
        {/if}
      </button>
    </div>

    <p class="muted small mb-half">
      Soutenez le développement d'un web calme et souverain, sans pistage ni algorithmes.
    </p>

    <div class="plan-perks-grid">
      <div class="perk-item">
        <Icon icon="ph:check" class="perk-check" />
        <span>Domaine personnalisé illimité</span>
      </div>
      <div class="perk-item">
        <Icon icon="ph:check" class="perk-check" />
        <span>Notes privées & notes protégées par mot de passe</span>
      </div>
      <div class="perk-item">
        <Icon icon="ph:check" class="perk-check" />
        <span>25 GB de stockage médias & images R2</span>
      </div>
      <div class="perk-item">
        <Icon icon="ph:check" class="perk-check" />
        <span>Synchronisation Obsidian en temps réel</span>
      </div>
    </div>
  </div>
{:else}
  <div class="pro-active-card mb-1">
    <div class="pro-active-header">
      <div class="pro-active-badge">
        <span class="plan-pill pro">PRO</span>
        <span class="pro-active-title">Abonnement Standard Pro actif</span>
      </div>
      <button type="button"
        class="outline small"
        onclick={onBilling}
        disabled={stripeLoading}
      >
        {#if stripeLoading}
          <Loader class="mr-quarter" />
          <span>Chargement...</span>
        {:else}
          <Icon icon="ph:credit-card" class="mr-quarter" />
          <span>Gérer la facturation sur Stripe</span>
        {/if}
      </button>
    </div>
    <p class="muted small mb-0">
      Votre formule Standard Pro (80 $/an) est active. Vous bénéficiez de toutes les fonctionnalités et réglages de souveraineté.
    </p>
  </div>
{/if}

<div class="pro-settings-section" class:locked={!isPro}>
  {#if !isPro}
    <div class="pro-locked-banner">
      <Icon icon="ph:lock-key" />
      <span>Réglages débloqués avec votre abonnement Standard Pro</span>
    </div>
  {/if}

  <h4 class="section-title">Facturation & Reçus fiscaux</h4>
  <div class="settings-group mb-1">
    <div class="settings-row">
      <div class="row-label">
        <span class="title">Portail client Stripe</span>
        <span class="subtitle">Consultez l'historique de vos paiements, téléchargez vos reçus et modifiez votre carte.</span>
      </div>
      <div class="row-control">
        <button type="button"
          class="outline small"
          onclick={onBilling}
          disabled={!isPro || stripeLoading}
        >
          <Icon icon="ph:credit-card" class="mr-quarter" />
          <span>Accéder au portail Stripe</span>
        </button>
      </div>
    </div>
  </div>

  <h4 class="section-title">Réseau Mycelium & Souveraineté</h4>
  <div class="settings-group mb-1">
    <div class="settings-row">
      <div class="row-label">
        <span class="title">Participer au réseau Mycelium</span>
        <span class="subtitle">
          Si activé, vos notes publiques participent au graphe de connaissances global et aux suggestions de notes similaires. Si désactivé, votre jardin devient un sanctuaire totalement isolé, exclu de la recherche publique.
        </span>
      </div>
      <div class="row-control">
        <button
          type="button"
          class="apple-switch"
          data-active={proSettings.gardenMycelium ? "" : undefined}
          disabled={!isPro || isSavingProSetting}
          onclick={() => onToggleProSetting("gardenMycelium", !proSettings.gardenMycelium)}
          aria-label="Basculer le réseau Mycelium"
        >
          <span class="apple-switch-thumb"></span>
        </button>
      </div>
    </div>
  </div>

  <h4 class="section-title">Expérience Visiteurs & Marque Blanche</h4>
  <div class="settings-group mb-1">
    <div class="settings-row">
      <div class="row-label">
        <span class="title">Palette de commande (Launcher) pour visiteurs</span>
        <span class="subtitle">
          Permet aux visiteurs d'utiliser la palette Cmd+K sur votre domaine personnalisé. Si désactivé, votre site agit comme un site web classique sans launcher visiteur (vous conservez l'accès en tant qu'auteur).
        </span>
      </div>
      <div class="row-control">
        <button
          type="button"
          class="apple-switch"
          data-active={proSettings.gardenLauncher ? "" : undefined}
          disabled={!isPro || isSavingProSetting}
          onclick={() => onToggleProSetting("gardenLauncher", !proSettings.gardenLauncher)}
          aria-label="Basculer le launcher pour les visiteurs"
        >
          <span class="apple-switch-thumb"></span>
        </button>
      </div>
    </div>
    <div class="settings-row">
      <div class="row-label">
        <span class="title">Masquer la marque Standard Garden</span>
        <span class="subtitle">
          Masque l'en-tête et le pied de page Standard Garden pour une expérience 100% en marque blanche souveraine (<code>garden-brand: false</code>).
        </span>
      </div>
      <div class="row-control">
        <button
          type="button"
          class="apple-switch"
          data-active={proSettings.gardenBrand === false ? "" : undefined}
          disabled={!isPro || isSavingProSetting}
          onclick={() => onToggleProSetting("gardenBrand", proSettings.gardenBrand === false ? null : false)}
          aria-label="Masquer la marque Standard Garden"
        >
          <span class="apple-switch-thumb"></span>
        </button>
      </div>
    </div>
  </div>

  <h4 class="section-title">Domaine personnalisé</h4>
  <div class="settings-group mb-1">
    <div class="settings-row">
      <div class="row-label">
        <span class="title">Nom de domaine propre</span>
        <span class="subtitle">Publiez votre jardin sous votre propre domaine avec SSL automatique mondial.</span>
      </div>
      <div class="row-control">
        {#if isPro && domainData?.domain}
          <span class="code-badge">{domainData.domain}</span>
        {:else}
          <div class="input-with-button">
            <input
              type="text"
              class="apple-input small"
              placeholder="ex: notes.monsite.com"
              bind:value={domainInput}
              disabled={!isPro || isSavingDomain}
            />
            <button type="button"
              class="accent small"
              onclick={onSetDomain}
              disabled={!isPro || !domainInput.trim() || isSavingDomain}
            >
              {#if isSavingDomain}
                <Loader />
              {:else}
                <span>Lier</span>
              {/if}
            </button>
          </div>
        {/if}
      </div>
    </div>
    <div class="settings-row">
      <div class="row-label">
        <span class="title">Cible DNS (CNAME)</span>
        <span class="subtitle">Enregistrement CNAME à pointer chez votre registraire DNS.</span>
      </div>
      <div class="row-control">
        <code class="dns-code">cname.standard.garden</code>
      </div>
    </div>
  </div>

  <h4 class="section-title">Obsidian & Synchronisation</h4>
  <div class="settings-group mb-1">
    <div class="settings-row">
      <div class="row-label">
        <span class="title">Jeton d'API sécurisé</span>
        <span class="subtitle">À renseigner dans les réglages du plugin Obsidian Standard Garden.</span>
      </div>
      <div class="row-control">
        <div class="api-key-box">
          <span class="key-text ellipsis font-mono">
            {isPro ? apiKeyDisplay : "stnd_live_••••••••••••••••••••••••"}
          </span>
          <button type="button"
            class="ghost small icon"
            onclick={() => (showApiKey = !showApiKey)}
            disabled={!isPro}
            title="Afficher / Masquer"
          >
            <Icon icon={showApiKey ? "ph:eye-slash" : "ph:eye"} />
          </button>
          <button type="button"
            class="ghost small icon"
            onclick={onCopyApiKey}
            disabled={!isPro}
            title="Copier la clé"
          >
            <Icon icon={apiCopied ? "ph:check" : "ph:copy"} />
          </button>
        </div>
      </div>
    </div>
  </div>

  <h4 class="section-title">Stockage & Quota étendu</h4>
  <div class="settings-group">
    <div class="settings-row">
      <div class="row-label">
        <span class="title">Stockage R2 Cloudflare</span>
        <span class="subtitle">Capacité étendue pour vos images, illustrations et pièces jointes.</span>
      </div>
      <div class="row-control">
        <span class="code-badge">
          {isPro ? (quotaData?.formattedQuota || "25 GB") : "25 GB (Actuellement 1 GB)"}
        </span>
      </div>
    </div>
    <div class="settings-row">
      <div class="row-label">
        <span class="title">Limite de notes</span>
        <span class="subtitle">Nombre de notes publiables sur votre jardin.</span>
      </div>
      <div class="row-control">
        <span class="code-badge">Illimité</span>
      </div>
    </div>
  </div>
</div>
