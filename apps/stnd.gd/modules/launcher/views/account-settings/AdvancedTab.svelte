<script>
  import Icon from "@stnd/icon/Icon.svelte";
  import Loader from "@stnd/icon/Loader.svelte";

  let {
    currentUser,
    showDeleteModal = $bindable(false),
    deleteConfirmationInput = $bindable(""),
    isDeletingAccount,
    onResetPreferences,
    onExportGarden,
    onDeleteAccount,
  } = $props();
</script>

<header>
  <h3>Avancé & Données</h3>
  <p class="muted">Maintenance du navigateur et gestion de la suppression définitive du compte.</p>
</header>

<h4 class="section-title">Préférences locales</h4>
<div class="settings-group mb-1">
  <div class="settings-row">
    <div class="row-label">
      <span class="title">Réinitialiser les préférences système</span>
      <span class="subtitle">Efface le cookie de préférences et restaure les valeurs par défaut</span>
    </div>
    <div class="row-control">
      <button type="button" class="outline small" onclick={onResetPreferences}>
        <Icon icon="ph:arrow-counter-clockwise" />
        <span>Réinitialiser</span>
      </button>
    </div>
  </div>
</div>

{#if currentUser && currentUser.isAuthenticated}
  <h4 class="section-title">Portabilité & Export</h4>
  <div class="settings-group mb-1">
    <div class="settings-row">
      <div class="row-label">
        <span class="title">Exporter tout mon jardin (ZIP)</span>
        <span class="subtitle">
          Téléchargez l'ensemble de vos notes en Markdown et leurs pièces jointes en un seul clic. Vos fichiers vous appartiennent.
        </span>
      </div>
      <div class="row-control">
        <button type="button" class="outline small" onclick={onExportGarden}>
          <Icon icon="ph:download-simple" />
          <span>Exporter (.zip)</span>
        </button>
      </div>
    </div>
  </div>

  <h4 class="section-title danger-title">Zone de danger</h4>
  <div class="settings-group danger-group">
    <div class="settings-row">
      <div class="row-label">
        <span class="title text-danger">Supprimer définitivement mon compte</span>
        <span class="subtitle">
          Supprime immédiatement toutes vos notes, vos images R2, vos clés d'API et votre profil. Action irréversible.
        </span>
      </div>
      <div class="row-control">
        <button type="button"
          class="destructive small"
          onclick={() => {
            showDeleteModal = true;
            deleteConfirmationInput = "";
          }}
        >
          <Icon icon="ph:trash" />
          <span>Supprimer mon compte</span>
        </button>
      </div>
    </div>
  </div>
{/if}

{#if showDeleteModal}
  <div class="modal-overlay">
    <div class="modal-card">
      <div class="modal-header text-danger">
        <Icon icon="ph:warning-octagon" class="text-xl" />
        <h3>Confirmer la suppression irréversible</h3>
      </div>
      <p class="small muted mb-half">
        Cette action est <strong>définitive et immédiate</strong> conformément au droit à l'oubli. Toutes vos données seront purgées de la base Cloudflare D1 et du stockage R2.
      </p>
      <p class="small mb-half">
        Veuillez taper <strong>SUPPRIMER</strong> pour confirmer :
      </p>
      <input
        type="text"
        class="apple-input modal-input mb-1"
        placeholder="SUPPRIMER"
        bind:value={deleteConfirmationInput}
      />
      <div class="modal-actions">
        <button type="button"
          class="outline small"
          onclick={() => { showDeleteModal = false; deleteConfirmationInput = ""; }}
          disabled={isDeletingAccount}
        >
          Annuler
        </button>
        <button type="button"
          class="destructive small"
          disabled={isDeletingAccount || (deleteConfirmationInput.trim().toUpperCase() !== "SUPPRIMER" && deleteConfirmationInput.trim().toUpperCase() !== "DELETE")}
          onclick={onDeleteAccount}
        >
          {#if isDeletingAccount}
            <Loader class="mr-quarter" />
            <span>Suppression en cours...</span>
          {:else}
            <Icon icon="ph:trash" class="mr-quarter" />
            <span>Confirmer la suppression</span>
          {/if}
        </button>
      </div>
    </div>
  </div>
{/if}

<style>
  .modal-overlay {
    position: fixed;
    inset: 0;
    background: var(--color-scrim);
    backdrop-filter: blur(2px);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: var(--z-image-zoom);
    padding: 1rem;
  }

  .modal-card {
    background: var(--color-surface-overlay);
    border: 1px solid var(--color-border);
    border-radius: 12px;
    max-width: 440px;
    width: 100%;
    padding: 1.5rem;
    box-shadow: var(--shadow-lg);
  }

  .modal-header {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 0.75rem;
  }

  .modal-header h3 {
    margin: 0;
    font-size: 1rem;
  }

  .modal-input {
    width: 100%;
    padding: 0.3rem 0.6rem;
    font-size: 0.8rem;
    border: 1px solid var(--color-border);
    border-radius: 6px;
    background: var(--color-surface-sunken);
    color: var(--color-foreground);
    outline: none;
  }

  .modal-input:focus {
    border-color: var(--color-accent);
  }

  .modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
  }
</style>
