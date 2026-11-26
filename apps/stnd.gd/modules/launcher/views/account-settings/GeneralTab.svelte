<script>
  import Icon from "@stnd/icon/Icon.svelte";

  let { currentUser, preferences, onLogin, onUpdatePreference } = $props();
</script>

<header>
  <h3>Profil & Identité</h3>
  <p class="muted">Gérez vos coordonnées publiques et votre identité d'auteur.</p>
</header>

{#if !currentUser || !currentUser.isAuthenticated}
  <div class="pro-locked-banner mb-1">
    <Icon icon="ph:lock-key" />
    <span>Connectez-vous pour gérer votre pseudonyme et votre identité d'auteur.</span>
  </div>
  <button type="button" class="accent small mb-1" onclick={onLogin}>
    Se connecter au Jardin
  </button>
{:else}
  <div class="settings-group">
    <div class="settings-row">
      <div class="row-label">
        <span class="title">Pseudonyme</span>
        <span class="subtitle">Votre identifiant souverain sur le réseau</span>
      </div>
      <div class="row-control">
        <span class="code-badge">@{currentUser?.username || "non-défini"}</span>
      </div>
    </div>

    <div class="settings-row">
      <div class="row-label">
        <span class="title">Adresse courriel</span>
        <span class="subtitle">Utilisée pour vos connexions par code magique</span>
      </div>
      <div class="row-control">
        <span class="muted small">{currentUser?.email}</span>
      </div>
    </div>

    <div class="settings-row">
      <div class="row-label">
        <span class="title">Profil public</span>
        <span class="subtitle">Page personnelle accessible par vos lecteurs</span>
      </div>
      <div class="row-control">
        {#if currentUser?.username}
          <a href="/@{currentUser.username}" class="btn small outline" target="_blank">
            <Icon icon="ph:globe" />
            <span>Ouvrir mon profil</span>
          </a>
        {:else}
          <span class="muted small">Non disponible</span>
        {/if}
      </div>
    </div>
  </div>
{/if}

<h4 class="section-title">Paramètres par défaut des notes</h4>
<div class="settings-group">
  <div class="settings-row">
    <div class="row-label">
      <span class="title">Visibilité par défaut</span>
      <span class="subtitle">Visibilité attribuée aux nouvelles notes sans frontmatter</span>
    </div>
    <div class="row-control">
      <select
        class="apple-select"
        value={preferences.defaultVisibility}
        onchange={(e) => onUpdatePreference("defaultVisibility", e.target.value)}
      >
        <option value="private">Privé (Seulement moi)</option>
        <option value="unlisted">Non listé (Lien direct)</option>
        <option value="public">Public (Visible par tous)</option>
      </select>
    </div>
  </div>
</div>
