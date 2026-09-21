<script>
  import { onMount } from "svelte";
  import {
    userStore,
    setUser,
    clearUser,
  } from "@modules/core/models/User";
  import Icon from "@stnd/icon/Icon.svelte";
  import { actions } from "astro:actions";
  import { launcherView } from "@stnd/launcher/launcher";
  import { accountClient } from "@stnd/account/client";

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

  // Passkey States
  let passkeys = $state([]);
  let isLoadingPasskeys = $state(false);
  let isAddingPasskey = $state(false);
  let deletingPasskeyId = $state(null);

  // Danger Zone / Account Deletion States
  let showDeleteModal = $state(false);
  let deleteConfirmationInput = $state("");
  let isDeletingAccount = $state(false);

  async function handleDeleteAccount() {
    const trimmed = deleteConfirmationInput.trim().toUpperCase();
    if (trimmed !== "SUPPRIMER" && trimmed !== "DELETE") {
      return;
    }

    isDeletingAccount = true;
    try {
      const { error } = await actions.deleteAccount({
        confirmation: deleteConfirmationInput.trim(),
      });
      if (error) throw new Error(error.message);

      clearUser();
      localStorage.removeItem("stnd:hasPasskey");
      window.dispatchEvent(
        new CustomEvent("toast", {
          detail: {
            message: "Votre compte et toutes vos données ont été définitivement supprimés.",
            type: "success",
          },
        })
      );
      showDeleteModal = false;
      close();
      window.location.href = "/";
    } catch (err) {
      window.dispatchEvent(
        new CustomEvent("toast", {
          detail: {
            message: err.message || "Échec de la suppression du compte",
            type: "error",
          },
        })
      );
    } finally {
      isDeletingAccount = false;
    }
  }

  onMount(() => {
    const unsubscribe = userStore.subscribe((value) => {
      currentUser = value;
    });

    if (currentUser && currentUser.isAuthenticated) {
      loadDomain();
      loadPasskeys();
    }

    return unsubscribe;
  });

  async function loadPasskeys() {
    isLoadingPasskeys = true;
    try {
      const { data } = await accountClient.passkey.listPasskeys();
      passkeys = data || [];
    } catch (err) {
      console.error("Failed to load passkeys:", err);
    } finally {
      isLoadingPasskeys = false;
    }
  }

  async function handleAddPasskey() {
    isAddingPasskey = true;
    try {
      // "platform" pins registration to the device's built-in authenticator
      // (Touch ID / Face ID / Windows Hello) instead of also offering a
      // roaming security key or cross-device QR flow.
      const { error } = await accountClient.passkey.addPasskey({
        authenticatorAttachment: "platform",
      });
      if (error) throw new Error(error.message);
      localStorage.setItem("stnd:hasPasskey", "1");
      await loadPasskeys();
      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: "Passkey added successfully.", type: "success" }
      }));
    } catch (err) {
      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: err.message || "Failed to add passkey", type: "error" }
      }));
    } finally {
      isAddingPasskey = false;
    }
  }

  async function handleDeletePasskey(id) {
    if (!confirm("Remove this passkey? You won't be able to sign in with it anymore.")) return;
    deletingPasskeyId = id;
    try {
      const { error } = await accountClient.passkey.deletePasskey({ id });
      if (error) throw new Error(error.message);
      await loadPasskeys();
      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: "Passkey removed.", type: "success" }
      }));
    } catch (err) {
      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: err.message || "Failed to remove passkey", type: "error" }
      }));
    } finally {
      deletingPasskeyId = null;
    }
  }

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
      console.error("Failed to load custom domain:", err);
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
          detail: { message: "Custom domain linked successfully.", type: "success" }
        }));
      }
    } catch (err) {
      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: err.message || "Configuration error", type: "error" }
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
          detail: { message: "Domain verified successfully!", type: "success" }
        }));
      }
    } catch (err) {
      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: err.message || "DNS verification failed. Please try again in a few moments.", type: "error" }
      }));
    } finally {
      isVerifyingDomain = false;
    }
  }

  async function handleRemoveDomain() {
    if (!confirm("Are you sure you want to unlink this custom domain?")) return;
    isRemovingDomain = true;
    try {
      const { data, error } = await actions.removeCustomDomain();
      if (error) throw new Error(error.message);
      if (data?.success) {
        domainData = { domain: null, verified: false, verificationToken: null, verifiedAt: null };
        domainInput = "";
        window.dispatchEvent(new CustomEvent("toast", {
          detail: { message: "Custom domain unlinked.", type: "success" }
        }));
      }
    } catch (err) {
      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: err.message || "Unlinking failed", type: "error" }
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
        throw new Error("Billing portal URL not found");
      }
    } catch (err) {
      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: err.message || "Billing error", type: "error" }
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
      return "No API key. Click Rotate to generate one.";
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
    if (!confirm("Are you sure you want to generate a new API key? The current key will stop working immediately.")) return;
    apiRotating = true;
    try {
      const { data, error } = await actions.rotateApiKey();
      if (error) throw new Error(error.message);
      if (data?.success && data.apiKey) {
        const updatedUser = { ...currentUser, api_key: data.apiKey };
        setUser(updatedUser);
        window.dispatchEvent(new CustomEvent("toast", {
          detail: { message: "API key rotated successfully", type: "success" }
        }));
      }
    } catch (e) {
      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: "Failed to rotate API key", type: "error" }
      }));
    } finally {
      apiRotating = false;
    }
  }
</script>

<div class="rhythm">
  <!-- Header -->
  <div class="flex items-center gap mb border-b pb">
    <button class="back-btn ghost icon" onclick={back}>
      <Icon icon="back" />
    </button>
    <h2 class="mb-0">My Account</h2>
  </div>

  {#if !currentUser || !currentUser.isAuthenticated}
    <div class="center-content py-3 text-center">
      <div class="empty-state center rhythm-compact">
        <div class="display muted">👤</div>
        <p class="muted">You must be logged in to access your account settings.</p>
        <button
          class="mt"
          onclick={() => launcherView("::login")}
        >
          Log In
        </button>
      </div>
    </div>
  {:else}
    <!-- Profile Section -->
    <div class="card bg-surface-lowest">
      <div class="flex items-center gap">
        <div class="avatar-display">
          <Icon icon="ph:user" style="font-size: 2rem; color: var(--color-accent);" />
        </div>
        <div class="rhythm-compact">
          <h3 class="small bold mb-0">Profile</h3>
          <p class="muted micro mb-0">Connected as <strong>@{currentUser.username}</strong> ({currentUser.email})</p>
        </div>
      </div>
    </div>

    <!-- Passkeys Section -->
    <div class="card">
      <div class="rhythm-compact">
        <div class="flex justify-between items-center">
          <div>
            <h3 class="small bold mb-0">Passkeys</h3>
            <p class="muted micro mb-0">
              Sign in instantly with Touch ID, Face ID, or Windows Hello.
            </p>
          </div>
          <button
            class="btn ghost small flex items-center gap-half"
            onclick={handleAddPasskey}
            disabled={isAddingPasskey}
          >
            {#if isAddingPasskey}
              <Icon icon="ph:spinner" class="spin" />
            {:else}
              <Icon icon="ph:fingerprint" />
            {/if}
            <span>Add a Passkey</span>
          </button>
        </div>

        {#if isLoadingPasskeys}
          <div class="py-1 text-center">
            <Icon icon="ph:spinner" class="spin" style="font-size: 1.5rem;" />
          </div>
        {:else if passkeys.length > 0}
          <div class="rhythm-compact mt-half">
            {#each passkeys as pk (pk.id)}
              <div class="flex justify-between items-center border radius p-half bg-surface-lowest">
                <div class="flex items-center gap-half">
                  <Icon icon="ph:fingerprint" class="accent" />
                  <div>
                    <p class="small bold mb-0">{pk.name || "Passkey"}</p>
                    <p class="muted micro mb-0">
                      Added {new Date(pk.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <button
                  class="key-action-btn icon ghost small warning"
                  onclick={() => handleDeletePasskey(pk.id)}
                  disabled={deletingPasskeyId === pk.id}
                  title="Remove passkey"
                >
                  {#if deletingPasskeyId === pk.id}
                    <Icon icon="ph:spinner" class="spin" />
                  {:else}
                    <Icon icon="ph:trash" />
                  {/if}
                </button>
              </div>
            {/each}
          </div>
        {:else}
          <p class="muted micro mt-half mb-0">
            No passkeys yet. Add one to skip the email code next time.
          </p>
        {/if}
      </div>
    </div>

    <!-- Subscription & Billing Section -->
    <div class="card">
      <div class="rhythm-compact">
        <div class="flex justify-between items-center">
          <div>
            <h3 class="small bold mb-0">Subscription</h3>
            <p class="muted micro mb-0">
              Current plan: 
              <span class="badge {currentUser.tier === 'paid' ? 'paid-badge' : 'free-badge'}">
                {currentUser.tier === 'paid' ? 'Paid (Unlimited) 🌱' : 'Free (10 notes) 🍁'}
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
              <span>{currentUser.tier === 'paid' ? 'Manage Subscription' : 'Upgrade to Paid ($4/month)'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Custom Domain Section -->
    <div class="card">
      <div class="rhythm-compact">
        <h3 class="small bold mb-half">Custom Domain</h3>
        <p class="muted micro mb">
          Link your own domain name to publish your garden under your custom brand.
        </p>

        {#if currentUser.tier !== 'paid'}
          <!-- Locked for free users -->
          <div class="callout compact" data-callout="info">
            <div class="callout-content flex items-center gap-half">
              <Icon icon="ph:lock-key-open" style="font-size: 1.2rem; flex-shrink: 0;" />
              <p class="micro mb-0">
                Custom domain configuration is reserved for **Paid** subscribers.
              </p>
            </div>
          </div>
        {:else if isLoadingDomain}
          <div class="py-1 text-center">
            <Icon icon="ph:spinner" class="spin" style="font-size: 1.5rem;" />
            <p class="micro muted">Loading configuration...</p>
          </div>
        {:else if domainData.domain}
          <!-- Existing domain -->
          <div class="border radius p-half bg-surface-lowest rhythm-compact">
            <div class="flex justify-between items-center">
              <div class="flex items-center gap-half">
                <Icon icon="ph:globe" class={domainData.verified ? "accent" : "muted"} />
                <span class="font-mono small bold">{domainData.domain}</span>
                <span class="badge {domainData.verified ? 'verified-badge' : 'pending-badge'}">
                  {domainData.verified ? 'Active' : 'Verification Pending'}
                </span>
              </div>
              <button 
                class="btn ghost small warning icon" 
                onclick={handleRemoveDomain}
                disabled={isRemovingDomain}
                title="Unlink domain"
              >
                {#if isRemovingDomain}
                  <Icon icon="ph:spinner" class="spin" />
                {:else}
                  <Icon icon="ph:trash" />
                {/if}
              </button>
            </div>

            {#if !domainData.verified}
              <!-- DNS verification instructions -->
              <div class="callout compact mt-half" data-callout="warning">
                <div class="callout-content">
                  <p class="micro mb-half">
                    To verify your domain ownership, configure the following DNS record with your registrar:
                  </p>
                  <div class="dns-config-box border p-quarter radius mb-half font-mono micro bg-surface-lowest">
                    <div><strong>Type:</strong> TXT</div>
                    <div><strong>Name:</strong> <code>stnd-verify.{domainData.domain}</code></div>
                    <div><strong>Value:</strong> <code>{domainData.verificationToken}</code></div>
                  </div>
                  <p class="micro mb-half">
                    Also create a CNAME record pointing to our fallback origin:
                  </p>
                  <div class="dns-config-box border p-quarter radius mb-half font-mono micro bg-surface-lowest">
                    <div><strong>Type:</strong> CNAME</div>
                    <div><strong>Name:</strong> <code>@</code> (or your subdomain)</div>
                    <div><strong>Target:</strong> <code>fallback.standard.garden</code></div>
                  </div>
                  <div class="flex gap-half mt-half">
                    <button 
                      class="btn primary small" 
                      onclick={handleVerifyDomain} 
                      disabled={isVerifyingDomain}
                    >
                      {#if isVerifyingDomain}
                        <Icon icon="ph:spinner" class="spin" />
                        Verifying...
                      {:else}
                        Verify DNS Record
                      {/if}
                    </button>
                  </div>
                </div>
              </div>
            {/if}
          </div>
        {:else}
          <!-- Link new domain -->
          <div class="flex gap-half">
            <input 
              type="text" 
              placeholder="e.g. notes.my-site.com" 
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
                Link Domain
              {/if}
            </button>
          </div>
        {/if}
      </div>
    </div>

    <!-- API Key Section -->
    <div class="card">
      <div class="rhythm-compact">
        <h3 class="small bold mb-half">Personal API Key</h3>
        <p class="muted micro mb">
          Use this key to authenticate external integrations like Obsidian or CLI scripts.
        </p>

        <div class="key-display flex items-center gap-half border radius p-half bg-surface-lowest">
          <code class="font-mono small accent flex-1 ellipsis">{apiKey}</code>
          <div class="flex gap-quarter border-l pl-half">
            <button
              class="key-action-btn icon ghost small"
              onclick={copyKey}
              disabled={!currentUser.api_key || currentUser.api_key.startsWith("••")}
              title={currentUser?.api_key?.startsWith("••") ? "Key hidden for security" : "Copy Key"}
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
              title="Rotate Key"
            >
              <Icon
                icon={apiRotating ? "ph:spinner" : "ph:arrows-clockwise"}
                class={apiRotating ? "spin" : ""}
              />
            </button>
          </div>
        </div>

        <p class="muted micro mt-half mb-0">
          *An API key is required to connect Obsidian or publish from automation scripts.*
        </p>
      </div>

      <!-- Danger Zone / Delete Account -->
      <div class="card p-1 border-danger-subtle mt-1 mb-1">
        <div class="flex items-center gap-half mb-half text-danger">
          <Icon icon="ph:warning-octagon" />
          <h4 class="mb-0 text-danger">Zone de danger</h4>
        </div>
        <p class="muted small mb-1">
          La suppression de compte est immédiate et irréversible. Toutes vos notes, vos images et attachements hébergés, vos clés d'API et vos informations personnelles seront définitivement effacés de nos serveurs conformément au droit à l'oubli.
        </p>

        <button
          class="button danger small"
          onclick={() => {
            showDeleteModal = true;
            deleteConfirmationInput = "";
          }}
        >
          <Icon icon="ph:trash" />
          Supprimer définitivement mon compte
        </button>
      </div>
    </div>
  {/if}

  {#if showDeleteModal}
    <div class="modal-overlay">
      <div class="modal-content card p-1-half max-w-md">
        <div class="flex items-center gap-half mb-half text-danger">
          <Icon icon="ph:warning-octagon" class="text-xl" />
          <h3 class="mb-0 text-danger">Confirmer la suppression</h3>
        </div>
        <p class="small mb-1">
          Cette action est <strong>définitive et irréversible</strong>. Toutes vos données seront purgées de la base et du stockage de façon permanente.
        </p>
        <p class="small mb-half">
          Veuillez taper <strong>SUPPRIMER</strong> pour confirmer :
        </p>
        <input
          type="text"
          class="input-compact mb-1 w-full"
          placeholder="SUPPRIMER"
          bind:value={deleteConfirmationInput}
        />
        <div class="flex justify-end gap-half">
          <button
            class="button ghost small"
            onclick={() => {
              showDeleteModal = false;
              deleteConfirmationInput = "";
            }}
            disabled={isDeletingAccount}
          >
            Annuler
          </button>
          <button
            class="button danger small"
            disabled={isDeletingAccount || (deleteConfirmationInput.trim().toUpperCase() !== "SUPPRIMER" && deleteConfirmationInput.trim().toUpperCase() !== "DELETE")}
            onclick={handleDeleteAccount}
          >
            {#if isDeletingAccount}
              <Icon icon="ph:spinner" class="spin mr-quarter" />
              Suppression en cours...
            {:else}
              <Icon icon="ph:trash" class="mr-quarter" />
              Confirmer la suppression
            {/if}
          </button>
        </div>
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

  .border-danger-subtle {
    border: 1px solid rgba(239, 68, 68, 0.35);
    background: rgba(239, 68, 68, 0.03);
  }

  .text-danger {
    color: #ef4444;
  }

  .modal-overlay {
    position: fixed;
    top: 0;
    left: 0;
    width: 100vw;
    height: 100vh;
    background: rgba(0, 0, 0, 0.6);
    backdrop-filter: blur(2px);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 9999;
    padding: var(--space-1);
  }

  .modal-content {
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    box-shadow: 0 10px 25px rgba(0, 0, 0, 0.3);
    width: 100%;
  }
</style>
