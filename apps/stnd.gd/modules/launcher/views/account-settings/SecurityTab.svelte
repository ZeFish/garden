<script>
  import Icon from "@stnd/icon/Icon.svelte";
  import Loader from "@stnd/icon/Loader.svelte";

  let {
    currentUser,
    isLoadingPasskeys,
    passkeys,
    isAddingPasskey,
    deletingPasskeyId,
    onLogin,
    onAddPasskey,
    onDeletePasskey,
  } = $props();
</script>

<header>
  <h3>Sécurité & Passkeys</h3>
  <p class="muted">Accédez instantanément à votre espace grâce à Touch ID, Face ID ou Windows Hello.</p>
</header>

{#if !currentUser || !currentUser.isAuthenticated}
  <div class="pro-locked-banner mb-1">
    <Icon icon="ph:lock-key" />
    <span>Connectez-vous pour enregistrer des passkeys biométriques sur cet appareil.</span>
  </div>
  <button type="button" class="accent small" onclick={onLogin}>
    Se connecter au Jardin
  </button>
{:else}
  <div class="settings-group">
    <div class="settings-row">
      <div class="row-label">
        <span class="title">Authentification biométrique</span>
        <span class="subtitle">Enregistrez cet appareil pour vous connecter sans code courriel</span>
      </div>
      <div class="row-control">
        <button type="button"
          class="accent small"
          onclick={onAddPasskey}
          disabled={isAddingPasskey}
        >
          {#if isAddingPasskey}
            <Loader class="mr-quarter" />
            <span>Enregistrement...</span>
          {:else}
            <Icon icon="ph:fingerprint" class="mr-quarter" />
            <span>Ajouter une passkey</span>
          {/if}
        </button>
      </div>
    </div>
  </div>

  <h4 class="section-title">Passkeys actives sur votre compte</h4>
  {#if isLoadingPasskeys}
    <div class="loading-box">
      <Loader />
      <p class="muted small mt-half">Chargement des clés...</p>
    </div>
  {:else if passkeys.length > 0}
    <div class="settings-group">
      {#each passkeys as pk (pk.id)}
        <div class="settings-row">
          <div class="flex items-center gap-half">
            <div class="passkey-icon">
              <Icon icon="ph:fingerprint" />
            </div>
            <div>
              <span class="title block">{pk.name || "Passkey appareil"}</span>
              <span class="subtitle block">Ajoutée le {new Date(pk.createdAt).toLocaleDateString()}</span>
            </div>
          </div>
          <button type="button"
            class="destructive ghost small icon"
            onclick={() => onDeletePasskey(pk.id)}
            disabled={deletingPasskeyId === pk.id}
            title="Supprimer la passkey"
          >
            {#if deletingPasskeyId === pk.id}
              <Loader />
            {:else}
              <Icon icon="ph:trash" />
            {/if}
          </button>
        </div>
      {/each}
    </div>
  {:else}
    <div class="empty-inset-card">
      <Icon icon="ph:fingerprint" />
      <p class="muted small mb-0">Aucune passkey enregistrée. Ajoutez-en une pour accélérer vos connexions.</p>
    </div>
  {/if}
{/if}
