<script>
  import Icon from "@stnd/icon/Icon.svelte";
  import Loader from "@stnd/icon/Loader.svelte";

  let {
    currentUser,
    isPro,
    isLoadingDomain,
    domainData,
    domainInput = $bindable(""),
    isSavingDomain,
    isVerifyingDomain,
    isRemovingDomain,
    onBilling,
    onSetDomain,
    onVerifyDomain,
    onRemoveDomain,
  } = $props();
</script>

<header>
  <h3>Domaine personnalisé</h3>
  <p class="muted">Publiez votre jardin sous votre propre nom de domaine en toute souveraineté.</p>
</header>

{#if !isPro}
  <div class="callout-card pro-banner">
    <div class="banner-icon">
      <Icon icon="ph:sparkle" />
    </div>
    <div class="banner-body">
      <h3>Fonctionnalité réservée à Standard Pro</h3>
      <p class="small muted mb-half">
        Connectez n'importe quel domaine apex ou sous-domaine (ex: <code>francisfontaine.com</code>, <code>notes.monsite.com</code>) avec certificat SSL automatique mondial.
      </p>
      <button type="button" class="accent small" onclick={onBilling}>
        {#if !currentUser?.isAuthenticated}
          S'abonner à Pro (80 $/an)
        {:else}
          Passer à Standard Pro (80 $/an)
        {/if}
      </button>
    </div>
  </div>
{:else if isLoadingDomain}
  <div class="loading-box">
    <Loader />
    <p class="muted small mt-half">Chargement des informations DNS...</p>
  </div>
{:else if domainData.domain}
  <div class="settings-group">
    <div class="settings-row">
      <div class="row-label">
        <span class="title font-mono">{domainData.domain}</span>
        <span class="subtitle">
          {domainData.verified ? "Domaine actif et sécurisé via Cloudflare Edge" : "En attente de vérification DNS"}
        </span>
      </div>
      <div class="row-control flex items-center gap-half">
        <span class="status-badge" data-status={domainData.verified ? "active" : "pending"}>
          {domainData.verified ? "Vérifié" : "En attente"}
        </span>
        <button type="button"
          class="destructive ghost icon"
          onclick={onRemoveDomain}
          disabled={isRemovingDomain}
          title="Dissocier le domaine"
        >
          <Icon icon="ph:trash" />
        </button>
      </div>
    </div>
  </div>

  {#if !domainData.verified}
    <div class="dns-box mt-1">
      <h4 class="mb-half">Instructions de configuration DNS</h4>
      <p class="small muted mb-half">
        Ajoutez les deux enregistrements suivants chez votre registraire DNS :
      </p>

      <div class="dns-record-card mb-half">
        <div class="record-row"><span class="k">Type :</span> <code>TXT</code></div>
        <div class="record-row"><span class="k">Nom d'hôte :</span> <code>stnd-verify.{domainData.domain}</code></div>
        <div class="record-row"><span class="k">Valeur :</span> <code class="break-all">{domainData.verificationToken}</code></div>
      </div>

      <div class="dns-record-card mb-half">
        <div class="record-row"><span class="k">Type :</span> <code>CNAME</code></div>
        <div class="record-row"><span class="k">Nom d'hôte :</span> <code>@</code> (ou votre sous-domaine)</div>
        <div class="record-row"><span class="k">Cible :</span> <code>fallback.standard.garden</code></div>
      </div>

      <button type="button"
        class="accent small mt-half"
        onclick={onVerifyDomain}
        disabled={isVerifyingDomain}
      >
        {#if isVerifyingDomain}
          <Loader />
          <span>Vérification en cours...</span>
        {:else}
          <Icon icon="ph:check" />
          <span>Vérifier les enregistrements DNS</span>
        {/if}
      </button>
    </div>
  {/if}
{:else}
  <div class="settings-group">
    <div class="settings-row">
      <div class="row-label">
        <span class="title">Relier un nom de domaine</span>
        <span class="subtitle">Entrez votre domaine apex ou sous-domaine</span>
      </div>
      <div class="row-control flex gap-half">
        <input
          type="text"
          placeholder="ex: notes.mon-site.com"
          bind:value={domainInput}
          class="apple-input"
          disabled={isSavingDomain}
        />
        <button type="button"
          class="accent small"
          onclick={onSetDomain}
          disabled={isSavingDomain || !domainInput.trim()}
        >
          {#if isSavingDomain}
            <Loader />
          {:else}
            Lier
          {/if}
        </button>
      </div>
    </div>
  </div>
{/if}
