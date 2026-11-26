<script>
  import Icon from "@stnd/icon/Icon.svelte";

  let {
    currentUser,
    apiKeyDisplay,
    showApiKey = $bindable(false),
    apiCopied,
    apiRotating,
    onLogin,
    onCopyApiKey,
    onRotateApiKey,
  } = $props();
</script>

<header>
  <h3>Obsidian & Clé d'API</h3>
  <p class="muted">Connectez votre coffre Obsidian pour publier en un clic sans friction.</p>
</header>

{#if !currentUser || !currentUser.isAuthenticated}
  <div class="pro-locked-banner mb-1">
    <Icon icon="ph:lock-key" />
    <span>Connectez-vous pour obtenir votre clé d'API personnelle pour Obsidian.</span>
  </div>
  <button type="button" class="accent small" onclick={onLogin}>
    Se connecter au Jardin
  </button>
{:else}
  <div class="settings-group">
    <div class="settings-row vertical">
      <div class="row-label full-width flex justify-between items-center mb-half">
        <div>
          <span class="title">Clé d'API personnelle</span>
          <span class="subtitle">Nécessaire pour autoriser l'extension Obsidian Standard Garden</span>
        </div>
        <div class="flex items-center gap-half">
          <button type="button"
            class="ghost small icon"
            onclick={() => (showApiKey = !showApiKey)}
            title={showApiKey ? "Masquer la clé" : "Afficher la clé"}
          >
            <Icon icon={showApiKey ? "ph:eye-slash" : "ph:eye"} />
          </button>
          <button type="button"
            class="ghost small icon"
            onclick={onCopyApiKey}
            disabled={!currentUser?.api_key}
            title="Copier la clé"
          >
            <Icon icon={apiCopied ? "ph:check" : "ph:copy"} />
          </button>
          <button type="button"
            class="destructive ghost small icon"
            onclick={onRotateApiKey}
            disabled={apiRotating}
            title="Générer une nouvelle clé"
          >
            <Icon icon="ph:arrows-clockwise" class={apiRotating ? "spin" : ""} />
          </button>
        </div>
      </div>
      <div class="api-key-box full-width">
        <code class="font-mono">{apiKeyDisplay}</code>
      </div>
    </div>
  </div>

  <h4 class="section-title">Configuration du plugin Obsidian</h4>
  <div class="settings-group">
    <div class="settings-row">
      <div class="row-label">
        <span class="title">Point d'entrée du serveur (API Endpoint)</span>
        <span class="subtitle">À coller dans les paramètres de l'extension Obsidian</span>
      </div>
      <div class="row-control">
        <code class="code-badge">https://standard.garden/api/sync</code>
      </div>
    </div>
  </div>
{/if}
