<script>
  import { onMount } from "svelte";
  import {
    userStore,
    setUser,
  } from "@modules/core/models/User";
  import Icon from "@stnd/icon/Icon.svelte";
  import { actions } from "astro:actions";
  import { launcherView } from "@stnd/launcher/launcher";

  // Props
  let { close, back } = $props();

  let currentUser = $state(userStore.get());
  
  // Custom Domain States
  let domainData = $state({ domain: null, verified: false, verificationToken: null, verifiedAt: null });
  let domainInput = $state("");
  let isLoadingDomain = $state(false);
  let isSavingDomain = $state(false);
  let isVerifyingDomain = $state(false);
  let isRemovingDomain = $state(false);
  
  // Stripe & API States
  let stripeLoading = $state(false);
  let apiCopied = $state(false);
  let apiRotating = $state(false);

  onMount(() => {
    const unsubscribe = userStore.subscribe((value) => {
      currentUser = value;
    });

    if (currentUser && currentUser.isAuthenticated) {
      loadDomain();
    }

    return unsubscribe;
  });

  async function loadDomain() {
    isLoadingDomain = true;
    try {
      const { data, error } = await actions.getCustomDomain();
      if (!error && data?.success) {
        domainData = data.data;
        if (domainData.domain) {
          domainInput = domainData.domain;
        }
      }
    } catch (err) {
      console.error("Impossible de charger le domaine personnalisé:", err);
    } finally {
      isLoadingDomain = false;
    }
  }

  async function handleSetDomain() {
    if (!domainInput.trim()) return;
    isSavingDomain = true;
    try {
      const { data, error } = await actions.setCustomDomain({ domain: domainInput.trim() });
      if (error) throw new Error(error.message);
      if (data?.success) {
        await loadDomain();
        window.dispatchEvent(new CustomEvent("toast", {
          detail: { message: "Domaine personnalisé enregistré.", type: "success" }
        }));
      }
    } catch (err) {
      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: err.message || "Erreur de configuration", type: "error" }
      }));
    } finally {
      isSavingDomain = false;
    }
  }

  async function handleVerifyDomain() {
    isVerifyingDomain = true;
    try {
      const { data, error } = await actions.verifyCustomDomain();
      if (error) throw new Error(error.message);
      if (data?.success) {
        await loadDomain();
        window.dispatchEvent(new CustomEvent("toast", {
          detail: { message: "Domaine vérifié avec succès !", type: "success" }
        }));
      }
    } catch (err) {
      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: err.message || "La vérification DNS a échoué. Veuillez réessayer dans quelques instants.", type: "error" }
      }));
    } finally {
      isVerifyingDomain = false;
    }
  }

  async function handleRemoveDomain() {
    if (!confirm("Voulez-vous vraiment détacher ce domaine personnalisé ?")) return;
    isRemovingDomain = true;
    try {
      const { data, error } = await actions.removeCustomDomain();
      if (error) throw new Error(error.message);
      if (data?.success) {
        domainData = { domain: null, verified: false, verificationToken: null, verifiedAt: null };
        domainInput = "";
        window.dispatchEvent(new CustomEvent("toast", {
          detail: { message: "Domaine personnalisé supprimé.", type: "success" }
        }));
      }
    } catch (err) {
      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: err.message || "Erreur lors de la suppression", type: "error" }
      }));
    } finally {
      isRemovingDomain = false;
    }
  }

  async function handleBilling() {
    stripeLoading = true;
    try {
      const isPaid = currentUser?.tier === "paid";
      const action = isPaid ? actions.createPortalSession : actions.createCheckoutSession;
      const { data, error } = await action();
      if (error) throw new Error(error.message);
      if (data?.url) {
        window.location.href = data.url;
      } else {
        throw new Error("Lien de facturation introuvable");
      }
    } catch (err) {
      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: err.message || "Erreur Stripe", type: "error" }
      }));
    } finally {
      stripeLoading = false;
    }
  }

  // API Key Derivations
  let apiKey = $derived.by(() => {
    if (currentUser && currentUser.api_key) {
      return currentUser.api_key;
    } else if (currentUser && currentUser.api_key_hash) {
      return "••••••••••••••••••••••••••••••••";
    } else {
      return "Aucune clé. Générez-en une.";
    }
  });

  function copyKey() {
    if (!currentUser || !currentUser.api_key || currentUser.api_key.startsWith("••")) return;
    navigator.clipboard.writeText(currentUser.api_key).then(() => {
      apiCopied = true;
      setTimeout(() => { apiCopied = false; }, 2000);
    });
  }

  async function handleRotateApiKey() {
    if (!confirm("Voulez-vous vraiment générer une nouvelle clé API ? La clé actuelle cessera de fonctionner immédiatement.")) return;
    apiRotating = true;
    try {
      const { data, error } = await actions.rotateApiKey();
      if (error) throw new Error(error.message);
      if (data?.success && data.apiKey) {
        const updatedUser = { ...currentUser, api_key: data.apiKey };
        setUser(updatedUser);
        window.dispatchEvent(new CustomEvent("toast", {
          detail: { message: "Clé API régénérée avec succès", type: "success" }
        }));
      }
    } catch (e) {
      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: "Erreur de rotation de la clé", type: "error" }
      }));
    } finally {
      apiRotating = false;
    }
  }
</script>

<div class="rhythm">
  <!-- En-tête -->
  <div class="flex items-center gap mb border-b pb">
    <button class="back-btn ghost icon" onclick={back}>
      <Icon icon="back" />
    </button>
    <h2 class="mb-0">Mon compte</h2>
  </div>

  {#if !currentUser || !currentUser.isAuthenticated}
    <div class="center-content py-3 text-center">
      <div class="empty-state center rhythm-compact">
        <div class="display muted">👤</div>
        <p class="muted">Vous devez être connecté pour accéder aux paramètres de votre compte.</p>
        <button
          class="mt"
          onclick={() => launcherView("::login")}
        >
          Se connecter
        </button>
      </div>
    </div>
  {:else}
    <!-- Section Profil / Profil utilisateur -->
    <div class="card bg-surface-lowest">
      <div class="flex items-center gap">
        <div class="avatar-display">
          <Icon icon="settings" style="font-size: 2rem; color: var(--color-accent);" />
        </div>
        <div class="rhythm-compact">
          <h3 class="small bold mb-0">Profil</h3>
          <p class="muted micro mb-0">Connecté en tant que <strong>@{currentUser.username}</strong> ({currentUser.email})</p>
        </div>
      </div>
    </div>

    <!-- Section Plan & Facturation -->
    <div class="card">
      <div class="rhythm-compact">
        <div class="flex justify-between items-center">
          <div>
            <h3 class="small bold mb-0">Abonnement</h3>
            <p class="muted micro mb-0">
              Formule actuelle : 
              <span class="badge {currentUser.tier === 'paid' ? 'paid-badge' : 'free-badge'}">
                {currentUser.tier === 'paid' ? 'Payant (Illimité) 🌱' : 'Gratuit (10 notes) 🍁'}
              </span>
            </p>
          </div>
          <div>
            <button 
              class="btn ghost small flex items-center gap-half" 
              onclick={handleBilling}
              disabled={stripeLoading}
            >
              {#if stripeLoading}
                <Icon icon="ph:spinner" class="spin" />
              {:else}
                <Icon icon="ph:credit-card" />
              {/if}
              <span>{currentUser.tier === 'paid' ? 'Gérer mon abonnement' : 'Passer à la formule Payante ($4/mois)'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Section Domaine Personnalisé -->
    <div class="card">
      <div class="rhythm-compact">
        <h3 class="small bold mb-half">Domaine personnalisé</h3>
        <p class="muted micro mb">
          Associez votre propre nom de domaine pour diffuser votre jardin sous votre propre marque.
        </p>

        {#if currentUser.tier !== 'paid'}
          <!-- Verrouillé pour les utilisateurs gratuits -->
          <div class="callout compact" data-callout="info">
            <div class="callout-content flex items-center gap-half">
              <Icon icon="ph:lock-key-open" style="font-size: 1.2rem; flex-shrink: 0;" />
              <p class="micro mb-0">
                La configuration de domaine personnalisé est réservée aux abonnés de la formule **Payante**.
              </p>
            </div>
          </div>
        {:else if isLoadingDomain}
          <div class="py-1 text-center">
            <Icon icon="ph:spinner" class="spin" style="font-size: 1.5rem;" />
            <p class="micro muted">Chargement de la configuration...</p>
          </div>
        {:else if domainData.domain}
          <!-- Domaine existant -->
          <div class="border radius p-half bg-surface-lowest rhythm-compact">
            <div class="flex justify-between items-center">
              <div class="flex items-center gap-half">
                <Icon icon="ph:globe" class={domainData.verified ? "accent" : "muted"} />
                <span class="font-mono small bold">{domainData.domain}</span>
                <span class="badge {domainData.verified ? 'verified-badge' : 'pending-badge'}">
                  {domainData.verified ? 'Actif' : 'Vérification en attente'}
                </span>
              </div>
              <button 
                class="btn ghost small warning icon" 
                onclick={handleRemoveDomain}
                disabled={isRemovingDomain}
                title="Détacher le domaine"
              >
                {#if isRemovingDomain}
                  <Icon icon="ph:spinner" class="spin" />
                {:else}
                  <Icon icon="ph:trash" />
                {/if}
              </button>
            </div>

            {#if !domainData.verified}
              <!-- Instructions de vérification TXT -->
              <div class="callout compact mt-half" data-callout="warning">
                <div class="callout-content">
                  <p class="micro mb-half">
                    Pour valider la propriété de votre domaine, veuillez configurer l'enregistrement DNS suivant chez votre registraire :
                  </p>
                  <div class="dns-config-box border p-quarter radius mb-half font-mono micro bg-surface-lowest">
                    <div><strong>Type :</strong> TXT</div>
                    <div><strong>Nom :</strong> <code>stnd-verify.{domainData.domain}</code></div>
                    <div><strong>Valeur :</strong> <code>{domainData.verificationToken}</code></div>
                  </div>
                  <p class="micro mb-half">
                    Créez également un enregistrement CNAME pointant vers notre origine de secours :
                  </p>
                  <div class="dns-config-box border p-quarter radius mb-half font-mono micro bg-surface-lowest">
                    <div><strong>Type :</strong> CNAME</div>
                    <div><strong>Nom :</strong> <code>@</code> (ou votre sous-domaine)</div>
                    <div><strong>Cible :</strong> <code>fallback.standard.garden</code></div>
                  </div>
                  <div class="flex gap-half mt-half">
                    <button 
                      class="btn primary small" 
                      onclick={handleVerifyDomain} 
                      disabled={isVerifyingDomain}
                    >
                      {#if isVerifyingDomain}
                        <Icon icon="ph:spinner" class="spin" />
                        Vérification...
                      {:else}
                        Valider le domaine
                      {/if}
                    </button>
                  </div>
                </div>
              </div>
            {/if}
          </div>
        {:else}
          <!-- Entrée d'un nouveau domaine -->
          <div class="flex gap-half">
            <input 
              type="text" 
              placeholder="ex: notes.mon-site.com" 
              bind:value={domainInput}
              class="flex-1 input-compact"
              disabled={isSavingDomain}
            />
            <button 
              class="btn small" 
              onclick={handleSetDomain}
              disabled={isSavingDomain || !domainInput}
            >
              {#if isSavingDomain}
                <Icon icon="ph:spinner" class="spin" />
              {:else}
                Lier le domaine
              {/if}
            </button>
          </div>
        {/if}
      </div>
    </div>

    <!-- Section Clé API (Copie de ApiView) -->
    <div class="card">
      <div class="rhythm-compact">
        <h3 class="small bold mb-half">Clé API personnelle</h3>
        <p class="muted micro mb">
          Utilisez cette clé pour authentifier vos intégrations externes avec l'API Standard Garden.
        </p>

        <div class="key-display flex items-center gap-half border radius p-half bg-surface-lowest">
          <code class="font-mono small accent flex-1 ellipsis">{apiKey}</code>
          <div class="flex gap-quarter border-l pl-half">
            <button
              class="key-action-btn icon ghost small"
              onclick={copyKey}
              disabled={!currentUser.api_key || currentUser.api_key.startsWith("••")}
              title={currentUser?.api_key?.startsWith("••") ? "Clé masquée pour la sécurité" : "Copier la clé"}
            >
              {#if apiCopied}
                <Icon icon="check" />
              {:else}
                <Icon icon="copy" />
              {/if}
            </button>
            <button
              class="key-action-btn icon ghost small {apiRotating ? '' : 'warning'}"
              onclick={handleRotateApiKey}
              disabled={apiRotating}
              title="Régénérer la clé"
            >
              <Icon
                icon={apiRotating ? "ph:spinner" : "ph:arrows-clockwise"}
                class={apiRotating ? "spin" : ""}
              />
            </button>
          </div>
        </div>

        <p class="muted micro mt-half mb-0">
          *La clé API est requise pour configurer le plugin Obsidian ou publier depuis des scripts automatisés.*
        </p>
      </div>
    </div>
  {/if}
</div>

<style>
  .back-btn {
    font-size: var(--size-base);
  }

  .avatar-display {
    width: 3rem;
    height: 3rem;
    background: var(--color-surface);
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 1px solid var(--color-border);
  }

  .badge {
    font-size: var(--size-3xs);
    padding: 2px 6px;
    border-radius: var(--radius-s);
    font-weight: var(--font-weight-bold);
    text-transform: uppercase;
  }

  .paid-badge {
    background: rgba(34, 197, 94, 0.15);
    color: #22c55e;
  }

  .free-badge {
    background: rgba(239, 68, 68, 0.15);
    color: #ef4444;
  }

  .verified-badge {
    background: rgba(34, 197, 94, 0.15);
    color: #22c55e;
  }

  .pending-badge {
    background: rgba(245, 158, 11, 0.15);
    color: #f59e0b;
  }

  .dns-config-box {
    line-height: 1.4;
  }

  .key-display {
    background: var(--color-background);
  }

  .key-action-btn {
    padding: var(--space-quarter);
    min-width: 2rem;
  }

  .key-action-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .input-compact {
    padding: 0.25rem 0.5rem;
    font-size: var(--size-sm);
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
    background: var(--color-surface);
  }

  @media (max-width: 640px) {
    .key-display code {
      max-width: 180px;
    }
  }
</style>
