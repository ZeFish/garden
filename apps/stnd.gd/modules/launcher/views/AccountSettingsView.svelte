<script>
  import { onMount } from "svelte";
  import {
    userStore,
    setUser,
    clearUser,
    fetchUserPreferences,
    saveUserPreferences,
  } from "@modules/core/models/User";
  import Icon from "@stnd/icon/Icon.svelte";
  import { setMode } from "@stnd/ui/color-mode.js";
  import Loader from "@stnd/icon/Loader.svelte";
  import { actions } from "astro:actions";
  import { get } from "svelte/store";
  import { launcherView, palette } from "@stnd/launcher/launcher";
  import { accountClient } from "@stnd/account/client";

  // Props from Launcher
  let { close, back, setSize, tab = "general" } = $props();

  let currentUser = $state(userStore.get());

  let isPro = $derived(Boolean(currentUser?.isAuthenticated && currentUser?.tier === "paid"));

  // Active Category (Apple System Settings Navigation)
  let activeTab = $state(tab || (currentUser?.isAuthenticated ? "general" : "billing"));
  let searchQuery = $state("");
  let mobileViewingDetail = $state(Boolean(tab && tab !== (currentUser?.isAuthenticated ? "general" : "billing")));

  $effect(() => {
    if (tab) {
      activeTab = tab;
      mobileViewingDetail = true;
    }
  });

  // User Preferences & Garden Settings
  let preferences = $state({
    theme: "humanist",
    colorMode: "auto",
    uiLanguage: "fr",
    gardenTitle: "",
    defaultVisibility: "private",
  });
  let isSavingPreferences = $state(false);

  // Quota & Storage
  let quotaData = $state(null);
  let isLoadingQuota = $state(false);

  // Custom Domain States
  let domainData = $state({ domain: null, verified: false, verificationToken: null, verifiedAt: null });
  let domainInput = $state("");
  let isLoadingDomain = $state(false);
  let isSavingDomain = $state(false);
  let isVerifyingDomain = $state(false);
  let isRemovingDomain = $state(false);

  // Stripe & Billing States
  let stripeLoading = $state(false);

  // Pro Settings (Mycelium, Launcher, Brand)
  let proSettings = $state({
    gardenMycelium: true,
    gardenLauncher: true,
    gardenBrand: null,
    gardenFavicon: null,
    gardenHyphePrivate: false,
  });
  let isLoadingProSettings = $state(false);
  let isSavingProSetting = $state(false);

  // API Key States
  let apiCopied = $state(false);
  let apiRotating = $state(false);
  let showApiKey = $state(false);

  // Passkey States
  let passkeys = $state([]);
  let isLoadingPasskeys = $state(false);
  let isAddingPasskey = $state(false);
  let deletingPasskeyId = $state(null);

  // Danger Zone / Account Deletion States
  let showDeleteModal = $state(false);
  let deleteConfirmationInput = $state("");
  let isDeletingAccount = $state(false);

  // Categories Definition (Apple System Settings Navigation)
  const tabs = [
    {
      id: "general",
      label: "Profil & Identité",
      desc: "Informations personnelles, pseudonyme et bio",
      icon: "ph:user-circle",
    },
    {
      id: "garden",
      label: "Mon Jardin & Quota",
      desc: "Stockage R2, limites de notes et flux",
      icon: "ph:plant",
    },
    {
      id: "appearance",
      label: "Apparence & Thème",
      desc: "Mode sombre/clair et thèmes typographiques",
      icon: "ph:paint-brush",
    },
    {
      id: "domain",
      label: "Domaine personnalisé",
      desc: "URL personnalisée et certificats SSL",
      icon: "ph:globe",
    },
    {
      id: "api",
      label: "Obsidian & Clé d'API",
      desc: "Synchronisation externe et jetons sécurisés",
      icon: "ph:key",
    },
    {
      id: "security",
      label: "Sécurité & Passkeys",
      desc: "Touch ID, Face ID et authentification",
      icon: "ph:fingerprint",
    },
    {
      id: "billing",
      label: "Abonnement Pro",
      desc: "Plan Standard Pro et gestion Stripe",
      icon: "ph:sparkle",
    },
    {
      id: "advanced",
      label: "Avancé & Données",
      desc: "Réinitialisation et suppression de compte",
      icon: "ph:warning-octagon",
    },
  ];

  let filteredTabs = $derived.by(() => {
    if (!searchQuery.trim()) return tabs;
    const q = searchQuery.toLowerCase().trim();
    return tabs.filter((t) => t.label.toLowerCase().includes(q) || t.desc.toLowerCase().includes(q));
  });

  // ─── The Six Classical Temperaments ───
  const classicalThemes = [
    { id: "humanist", name: "The Letter", desc: "Humanist — Chaleureux, littéraire et humaniste (Garamond)", tag: "Défaut" },
    { id: "international", name: "The Construct", desc: "International — Style suisse, net et rationnel", tag: "Classique" },
    { id: "documentation", name: "The Blueprint", desc: "Documentation — Esthétique technique, millimétrée et tracée", tag: "Classique" },
    { id: "editorial", name: "The Chronicle", desc: "Editorial — Élégance de presse littéraire, contraste", tag: "Classique" },
    { id: "academic", name: "The Treatise", desc: "Academic — Rigueur universitaire et notes savantes", tag: "Classique" },
    { id: "gallery", name: "The Exhibit", desc: "Gallery — Visuel, aéré pour portfolios et arts", tag: "Classique" },
  ];

  const companionThemes = [
    { id: "forest", name: "Forest", desc: "Tonalités naturelles, terreuses et organiques", tag: "Favori" },
    { id: "eink", name: "E-Ink", desc: "Inspiré des liseuses électroniques et du papier", tag: "Favori" },
  ];

  const extendedThemes = [
    { id: "maker", name: "Maker", desc: "Épuré, classique et équilibré", tag: "Système" },
    { id: "apex", name: "Apex", desc: "Moderniste, précis et ultra-lisible" },
    { id: "avantgarde", name: "Avant-Garde", desc: "Audacieux, géométrique et éditorial" },
    { id: "book", name: "Book", desc: "Livre relié — Typographie de roman et lecture longue" },
    { id: "calm", name: "Calm", desc: "Anti-surcharge mentale, reposant et aéré" },
    { id: "chalky", name: "Chalky", desc: "Craie et ardoise — Contraste doux et texturé" },
    { id: "claude", name: "Claude", desc: "Inspiré des interfaces d'écriture conversationnelle" },
    { id: "contrast", name: "High Contrast", desc: "Accessibilité maximale, contrastes nets" },
    { id: "dev", name: "Dev", desc: "Code-centric, monospaced et fonctionnel" },
    { id: "dyslexia", name: "Dyslexia", desc: "Typographie adaptée facilitant la lecture" },
    { id: "federal", name: "Federal", desc: "Institutionnel, formel et structuré" },
    { id: "frank", name: "Frank", desc: "Contemporain, expressif et dynamique" },
    { id: "manifeste", name: "Manifeste", desc: "Engagé, percutant et affirmations typographiques" },
    { id: "mono", name: "Mono", desc: "Machine à écrire et grille à espacement fixe" },
    { id: "occult", name: "Occult", desc: "Mystique, ésotérique et ténébreux" },
    { id: "reveal", name: "Reveal", desc: "Conçu pour les présentations et la projection" },
    { id: "venetian", name: "Venetian", desc: "Renaissance vénitienne, empattements organiques" },
    { id: "2064", name: "2064", desc: "Rétro-futuriste, cyberpunk et terminal" },
  ];

  let showAllThemes = $state(false);

  onMount(() => {
    // Request large window from launcher
    setSize?.({ width: "large", height: "large" });

    try {
      const currentView = get(palette)?.view;
      const currentProps = get(palette)?.props;
      if (currentProps?.tab) {
        activeTab = currentProps.tab;
        mobileViewingDetail = true;
      } else if (currentView === "::domain") {
        activeTab = "domain";
        mobileViewingDetail = true;
      } else if (currentView === "::api" || currentView === "::api-key") {
        activeTab = "api";
        mobileViewingDetail = true;
      }
    } catch (_) {}

    const unsubscribe = userStore.subscribe((value) => {
      currentUser = value;
      if (value?.isAuthenticated) {
        loadProSettings();
      }
    });

    if (currentUser && currentUser.isAuthenticated) {
      loadDomain();
      loadPasskeys();
      loadQuota();
      loadPreferences();
      loadProSettings();
    }

    return unsubscribe;
  });

  async function loadPreferences() {
    try {
      const prefs = await fetchUserPreferences();
      if (prefs) {
        preferences = {
          theme: prefs.theme || "humanist",
          colorMode: prefs.colorMode || "auto",
          uiLanguage: prefs.uiLanguage || "fr",
          gardenTitle: prefs.gardenTitle || "",
          defaultVisibility: prefs.defaultVisibility || "private",
        };
      }
    } catch (e) {
      console.warn("Failed to load user preferences", e);
    }
  }

  async function handleUpdatePreference(key, value) {
    preferences[key] = value;
    isSavingPreferences = true;
    try {
      if (key === "colorMode") {
        setMode(value, { storage: "none" }); // the account keeps it, not this browser
      }
      if (key === "theme") {
        if (value) {
          document.documentElement.setAttribute("data-theme", value);
        } else {
          document.documentElement.removeAttribute("data-theme");
        }
      }
      await saveUserPreferences({ [key]: value });
      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: "Préférence enregistrée", type: "success" }
      }));
    } catch (err) {
      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: err.message || "Échec de sauvegarde", type: "error" }
      }));
    } finally {
      isSavingPreferences = false;
    }
  }

  async function loadQuota() {
    isLoadingQuota = true;
    try {
      const { data, error } = await actions.getUserQuota();
      if (!error && data) {
        quotaData = data;
      }
    } catch (err) {
      console.warn("Failed to load quota", err);
    } finally {
      isLoadingQuota = false;
    }
  }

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
      const { error } = await accountClient.passkey.addPasskey({
        authenticatorAttachment: "platform",
      });
      if (error) throw new Error(error.message);
      localStorage.setItem("stnd:hasPasskey", "1");
      await loadPasskeys();
      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: "Passkey enregistrée avec succès.", type: "success" }
      }));
    } catch (err) {
      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: err.message || "Échec de l'enregistrement de la passkey", type: "error" }
      }));
    } finally {
      isAddingPasskey = false;
    }
  }

  async function handleDeletePasskey(id) {
    if (!confirm("Voulez-vous vraiment supprimer cette passkey ?")) return;
    deletingPasskeyId = id;
    try {
      const { error } = await accountClient.passkey.deletePasskey({ id });
      if (error) throw new Error(error.message);
      await loadPasskeys();
      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: "Passkey supprimée.", type: "success" }
      }));
    } catch (err) {
      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: err.message || "Erreur lors de la suppression", type: "error" }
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

  async function loadProSettings() {
    isLoadingProSettings = true;
    try {
      const { data, error } = await actions.getProSettings();
      if (!error && data?.success && data?.data) {
        proSettings = {
          gardenMycelium: data.data.gardenMycelium ?? data.data.mycelium ?? true,
          gardenLauncher: data.data.gardenLauncher ?? true,
          gardenBrand: data.data.gardenBrand,
          gardenFavicon: data.data.gardenFavicon,
          gardenHyphePrivate: data.data.gardenHyphePrivate ?? false,
        };
      }
    } catch (err) {
      console.warn("Failed to load pro settings:", err);
    } finally {
      isLoadingProSettings = false;
    }
  }

  async function handleToggleProSetting(key, nextVal) {
    if (!isPro) return;
    const previous = proSettings[key];
    proSettings[key] = nextVal;
    isSavingProSetting = true;
    try {
      const payload = { [key]: nextVal };
      const { data, error } = await actions.updateProSettings(payload);
      if (error) throw new Error(error.message);
      window.dispatchEvent(
        new CustomEvent("toast", {
          detail: {
            message: "Réglage Pro synchronisé avec votre note index.",
            type: "success",
          },
        })
      );
    } catch (err) {
      proSettings[key] = previous; // rollback
      window.dispatchEvent(
        new CustomEvent("toast", {
          detail: {
            message: err.message || "Échec de sauvegarde du réglage Pro",
            type: "error",
          },
        })
      );
    } finally {
      isSavingProSetting = false;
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
          detail: { message: "Domaine personnalisé configuré.", type: "success" }
        }));
      }
    } catch (err) {
      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: err.message || "Erreur de configuration du domaine", type: "error" }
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
    if (!confirm("Êtes-vous certain de vouloir dissocier ce nom de domaine ?")) return;
    isRemovingDomain = true;
    try {
      const { data, error } = await actions.removeCustomDomain();
      if (error) throw new Error(error.message);
      if (data?.success) {
        domainData = { domain: null, verified: false, verificationToken: null, verifiedAt: null };
        domainInput = "";
        window.dispatchEvent(new CustomEvent("toast", {
          detail: { message: "Domaine dissocié.", type: "success" }
        }));
      }
    } catch (err) {
      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: err.message || "Échec de la dissociation", type: "error" }
      }));
    } finally {
      isRemovingDomain = false;
    }
  }

  async function handleBilling() {
    if (!currentUser || !currentUser.isAuthenticated) {
      launcherView("::login");
      return;
    }
    stripeLoading = true;
    try {
      const isPaid = currentUser?.tier === "paid";
      const action = isPaid ? actions.createPortalSession : actions.createCheckoutSession;
      const { data, error } = await action();
      if (error) throw new Error(error.message);
      if (data?.url) {
        window.location.href = data.url;
      } else {
        throw new Error("Impossible de rediriger vers le portail de facturation");
      }
    } catch (err) {
      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: err.message || "Erreur de facturation", type: "error" }
      }));
    } finally {
      stripeLoading = false;
    }
  }

  // API Key Derivation
  let apiKeyDisplay = $derived.by(() => {
    if (currentUser?.api_key) {
      return showApiKey ? currentUser.api_key : "••••••••••••••••••••••••••••••••";
    } else if (currentUser?.api_key_hash) {
      return "••••••••••••••••••••••••••••••••";
    }
    return "Aucune clé générée.";
  });

  function copyApiKey() {
    if (!currentUser?.api_key) return;
    navigator.clipboard.writeText(currentUser.api_key).then(() => {
      apiCopied = true;
      setTimeout(() => { apiCopied = false; }, 2000);
      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: "Clé d'API copiée dans le presse-papiers", type: "success" }
      }));
    });
  }

  async function handleRotateApiKey() {
    if (!confirm("Voulez-vous générer une nouvelle clé d'API ? L'ancienne clé sera immédiatement invalidée.")) return;
    apiRotating = true;
    try {
      const { data, error } = await actions.rotateApiKey();
      if (error) throw new Error(error.message);
      if (data?.success && data.apiKey) {
        const updatedUser = { ...currentUser, api_key: data.apiKey };
        setUser(updatedUser);
        showApiKey = true;
        window.dispatchEvent(new CustomEvent("toast", {
          detail: { message: "Nouvelle clé d'API générée avec succès", type: "success" }
        }));
      }
    } catch (e) {
      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: "Échec de rotation de la clé d'API", type: "error" }
      }));
    } finally {
      apiRotating = false;
    }
  }

  async function handleResetPreferences() {
    if (!confirm("Réinitialiser les préférences (thème, mode couleur) aux valeurs d'origine ?")) return;
    document.cookie = "std_prefs=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT;";
    try {
      await actions.updatePreferences({ theme: "", colorMode: "auto", uiLanguage: "fr" });
      document.documentElement.removeAttribute("data-theme");
      setMode("auto", { storage: "none" });
      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: "Préférences réinitialisées", type: "success" }
      }));
      setTimeout(() => window.location.reload(), 400);
    } catch (_) {}
  }

  async function handleDeleteAccount() {
    const trimmed = deleteConfirmationInput.trim().toUpperCase();
    if (trimmed !== "SUPPRIMER" && trimmed !== "DELETE") return;

    isDeletingAccount = true;
    try {
      const { error } = await actions.deleteAccount({
        confirmation: deleteConfirmationInput.trim(),
      });
      if (error) throw new Error(error.message);

      clearUser();
      localStorage.removeItem("stnd:hasPasskey");
      window.dispatchEvent(new CustomEvent("toast", {
        detail: {
          message: "Votre compte et toutes vos données ont été définitivement supprimés.",
          type: "success",
        },
      }));
      showDeleteModal = false;
      close?.();
      window.location.href = "/";
    } catch (err) {
      window.dispatchEvent(new CustomEvent("toast", {
        detail: {
          message: err.message || "Échec de la suppression du compte",
          type: "error",
        },
      }));
    } finally {
      isDeletingAccount = false;
    }
  }
</script>

  <!-- macOS System Settings Layout -->
  <div class="settings-window" class:mobile-detail={mobileViewingDetail}>
    <!-- Left Sidebar -->
    <aside class="settings-sidebar">
      <!-- Sidebar Top Header -->
      <!--div class="sidebar-top-header">
        <span class="sidebar-app-title">Réglages</span>
        <button type="button" class="sidebar-close-btn" onclick={back} title="Fermer les réglages">
          <Icon icon="ph:x" />
        </button>
      </div-->

      <!-- Quick Search / Filter -->
      <!--div class="sidebar-search">
        <Icon icon="ph:magnifying-glass" class="search-icon" />
        <input
          type="text"
          placeholder="Rechercher..."
          bind:value={searchQuery}
          class="search-input"
        />
        {#if searchQuery}
          <button type="button" class="clear-search-btn" onclick={() => (searchQuery = "")} title="Effacer la recherche">
            <Icon icon="ph:x" />
          </button>
        {/if}
      </div-->

      <!-- Navigation Tabs -->
      <nav>
        {#each filteredTabs as tab (tab.id)}
          <button type="button"
            class="sidebar-item"
            data-active={activeTab === tab.id ? "" : undefined}
            onclick={() => {
              activeTab = tab.id;
              mobileViewingDetail = true;
            }}
          >
            <span class="tab-icon">
              <Icon icon={tab.icon} />
            </span>
            <div class="item-text">
              <span class="item-label">{tab.label}</span>
            </div>
            <Icon icon="ph:caret-right" class="chevron-icon" />
          </button>
        {/each}
      </nav>

      <!-- Sidebar Footer (Bottom-left User Tile + Settings Gear) -->
      <div class="sidebar-footer">
        {#if currentUser && currentUser.isAuthenticated}
          <button type="button"
            class="user-profile-tile"
            data-active={activeTab === "general" ? "" : undefined}
            onclick={() => {
              activeTab = "general";
              mobileViewingDetail = true;
            }}
            title="Gérer mon profil et mon compte"
          >
            <div class="profile-avatar">
              {#if currentUser.image}
                <img src={currentUser.image} alt={currentUser.username} />
              {:else}
                <Icon icon="ph:user" />
              {/if}
            </div>
            <div class="profile-info">
              <div class="profile-name ellipsis">{currentUser.name || currentUser.username}</div>
              <div class="profile-meta ellipsis">@{currentUser.username || "jardinier"}</div>
            </div>
            <div class="profile-badge-area">
              {#if isPro}
                <span class="plan-pill pro">PRO</span>
              {/if}
              <span class="settings-gear-btn" title="Paramètres du compte">
                <Icon icon="ph:gear" />
              </span>
            </div>
          </button>
        {:else}
          <button type="button"
            class="user-profile-tile unauth"
            onclick={() => launcherView("::login")}
            title="Se connecter au Jardin"
          >
            <div class="profile-avatar">
              <Icon icon="ph:user" />
            </div>
            <div class="profile-info">
              <div class="profile-name ellipsis">Non connecté</div>
              <div class="profile-meta ellipsis">Se connecter / S'inscrire</div>
            </div>
            <div class="profile-badge-area">
              <span class="plan-pill free">Invité</span>
            </div>
          </button>
        {/if}
      </div>
    </aside>

    <!-- Right Content Area -->
    <main class="settings-content rhythm">
      <!-- Mobile Back Bar -->
      <div class="mobile-nav-bar">
        <button type="button" class="mobile-back-btn" onclick={() => (mobileViewingDetail = false)}>
          <Icon icon="ph:arrow-left" />
          <span>Réglages</span>
        </button>
      </div>

      <!-- ── Tab 1: Général & Profil ── -->
      {#if activeTab === "general"}
        <header>
          <h3>Profil & Identité</h3>
          <p class="muted">Gérez vos coordonnées publiques et votre identité d'auteur.</p>
        </header>

        {#if !currentUser || !currentUser.isAuthenticated}
          <div class="pro-locked-banner mb-1">
            <Icon icon="ph:lock-key" />
            <span>Connectez-vous pour gérer votre pseudonyme et votre identité d'auteur.</span>
          </div>
          <button type="button" class="accent small mb-1" onclick={() => launcherView("::login")}>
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
                onchange={(e) => handleUpdatePreference("defaultVisibility", e.target.value)}
              >
                <option value="private">Privé (Seulement moi)</option>
                <option value="unlisted">Non listé (Lien direct)</option>
                <option value="public">Public (Visible par tous)</option>
              </select>
            </div>
          </div>
        </div>

      <!-- ── Tab 2: Mon Jardin & Quota ── -->
      {:else if activeTab === "garden"}
        <header>
          <h3>Mon Jardin & Quota</h3>
          <p class="muted">Surveillez l'utilisation de vos ressources et vos canaux de diffusion.</p>
        </header>

        {#if !currentUser || !currentUser.isAuthenticated}
          <div class="pro-locked-banner mb-1">
            <Icon icon="ph:lock-key" />
            <span>Connectez-vous pour surveiller vos quotas de stockage et canaux de diffusion.</span>
          </div>
          <button type="button" class="accent small" onclick={() => launcherView("::login")}>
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

          <h4 class="section-title">Hyphe (IA) et vos notes privées</h4>
          <div class="settings-group">
            <div class="settings-row">
              <div class="row-label">
                <span class="title">Hyphe lit mes notes privées</span>
                <span class="subtitle">
                  {proSettings.gardenHyphePrivate
                    ? "Hyphe peut chercher dans vos notes privées, pour vous seul. Aucune autre personne ne les voit dans ses réponses."
                    : "Désactivé : vos notes privées n'entrent jamais dans l'IA. Seules vos notes publiques et non listées sont lues. Tout tourne sur Cloudflare."}
                </span>
              </div>
              <div class="row-control">
                <button
                  type="button"
                  class="apple-switch"
                  data-active={proSettings.gardenHyphePrivate ? "" : undefined}
                  disabled={isSavingProSetting}
                  onclick={() => handleToggleProSetting("gardenHyphePrivate", !proSettings.gardenHyphePrivate)}
                  aria-label="Basculer la lecture des notes privées par Hyphe"
                >
                  <span class="apple-switch-thumb"></span>
                </button>
              </div>
            </div>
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
                    onclick={() => handleToggleProSetting("gardenMycelium", !proSettings.gardenMycelium)}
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

      <!-- ── Tab 3: Apparence & Thème ── -->
      {:else if activeTab === "appearance"}
        <header>
          <h3>Apparence & Thème</h3>
          <p class="muted">Personnalisez l'ambiance lumineuse et la typographie de votre jardin.</p>
        </header>

        <h4 class="section-title">Mode d'affichage</h4>
        <div class="color-mode-cards mb-1">
          <button type="button"
            class="color-mode-card"
            data-active={preferences.colorMode === "auto" ? "" : undefined}
            onclick={() => handleUpdatePreference("colorMode", "auto")}
          >
            <div class="preview-box auto">
              <Icon icon="ph:desktop" />
            </div>
            <span class="card-name">Automatique</span>
            <span class="card-desc">Suit l'OS</span>
          </button>

          <button type="button"
            class="color-mode-card"
            data-active={preferences.colorMode === "light" ? "" : undefined}
            onclick={() => handleUpdatePreference("colorMode", "light")}
          >
            <div class="preview-box light">
              <Icon icon="ph:sun" />
            </div>
            <span class="card-name">Clair</span>
            <span class="card-desc">Papier net</span>
          </button>

          <button type="button"
            class="color-mode-card"
            data-active={preferences.colorMode === "dark" ? "" : undefined}
            onclick={() => handleUpdatePreference("colorMode", "dark")}
          >
            <div class="preview-box dark">
              <Icon icon="ph:moon" />
            </div>
            <span class="card-name">Sombre</span>
            <span class="card-desc">Nocturne</span>
          </button>
        </div>

        <div class="flex items-center justify-between mb-half">
          <h4 class="section-title my-0">Thème typographique actif</h4>
          {#if preferences.theme && preferences.theme !== "humanist"}
            <button
              class="ghost small"
              onclick={() => handleUpdatePreference("theme", "")}
              type="button"
              title="Rétablir le thème par défaut du jardin en ligne"
            >
              <Icon icon="ph:arrow-counter-clockwise" />
              <span>Réinitialiser par défaut</span>
            </button>
          {/if}
        </div>
        <div class="themes-grid">
          {#each classicalThemes as t}
            <button type="button"
              class="theme-card"
              data-active={preferences.theme === t.id || (!preferences.theme && t.id === "humanist") ? "" : undefined}
              onclick={() => handleUpdatePreference("theme", t.id)}
            >
              <div class="theme-header">
                <span class="theme-name">{t.name}</span>
                {#if t.tag}
                  <span class="theme-badge">{t.tag}</span>
                {/if}
              </div>
              <p class="theme-desc">{t.desc}</p>
            </button>
          {/each}
          {#each companionThemes as t}
            <button type="button"
              class="theme-card"
              data-active={preferences.theme === t.id ? "" : undefined}
              onclick={() => handleUpdatePreference("theme", t.id)}
            >
              <div class="theme-header">
                <span class="theme-name">{t.name}</span>
                {#if t.tag}
                  <span class="theme-badge">{t.tag}</span>
                {/if}
              </div>
              <p class="theme-desc">{t.desc}</p>
            </button>
          {/each}
        </div>

        {#if !showAllThemes && !extendedThemes.some((t) => t.id === preferences.theme)}
          <button
            type="button"
            class="ghost small mt-1 w-full flex items-center justify-center gap-half"
            onclick={() => (showAllThemes = true)}
          >
            <Icon icon="ph:plus" />
            <span>Afficher les thèmes alternatifs ({extendedThemes.length})</span>
          </button>
        {:else}
          <div class="mt-2 mb-half">
            <span class="badge text-3xs uppercase muted">Thèmes alternatifs</span>
          </div>
          <div class="themes-grid">
            {#each extendedThemes as t}
              <button type="button"
                class="theme-card"
                data-active={preferences.theme === t.id ? "" : undefined}
                onclick={() => handleUpdatePreference("theme", t.id)}
              >
                <div class="theme-header">
                  <span class="theme-name">{t.name}</span>
                  {#if t.tag}
                    <span class="theme-badge">{t.tag}</span>
                  {/if}
                </div>
                <p class="theme-desc">{t.desc}</p>
              </button>
            {/each}
          </div>
        {/if}

      <!-- ── Tab 4: Domaine personnalisé ── -->
      {:else if activeTab === "domain"}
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
                Connectez n'importe quel domaine apex ou sous-domaine (ex: <code>elena.garden</code>, <code>notes.monsite.com</code>) avec certificat SSL automatique mondial.
              </p>
              <button type="button" class="accent small" onclick={handleBilling}>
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
          <!-- Domaine configuré -->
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
                  onclick={handleRemoveDomain}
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
                onclick={handleVerifyDomain}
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
          <!-- Nouveau domaine -->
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
                  onclick={handleSetDomain}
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

      <!-- ── Tab 5: Obsidian & Clé d'API ── -->
      {:else if activeTab === "api"}
        <header>
          <h3>Obsidian & Clé d'API</h3>
          <p class="muted">Connectez votre coffre Obsidian pour publier en un clic sans friction.</p>
        </header>

        {#if !currentUser || !currentUser.isAuthenticated}
          <div class="pro-locked-banner mb-1">
            <Icon icon="ph:lock-key" />
            <span>Connectez-vous pour obtenir votre clé d'API personnelle pour Obsidian.</span>
          </div>
          <button type="button" class="accent small" onclick={() => launcherView("::login")}>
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
                    onclick={copyApiKey}
                    disabled={!currentUser?.api_key}
                    title="Copier la clé"
                  >
                    <Icon icon={apiCopied ? "ph:check" : "ph:copy"} />
                  </button>
                  <button type="button"
                    class="destructive ghost small icon"
                    onclick={handleRotateApiKey}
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

      <!-- ── Tab 6: Sécurité & Passkeys ── -->
      {:else if activeTab === "security"}
        <header>
          <h3>Sécurité & Passkeys</h3>
          <p class="muted">Accédez instantanément à votre espace grâce à Touch ID, Face ID ou Windows Hello.</p>
        </header>

        {#if !currentUser || !currentUser.isAuthenticated}
          <div class="pro-locked-banner mb-1">
            <Icon icon="ph:lock-key" />
            <span>Connectez-vous pour enregistrer des passkeys biométriques sur cet appareil.</span>
          </div>
          <button type="button" class="accent small" onclick={() => launcherView("::login")}>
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
                  onclick={handleAddPasskey}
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
                    onclick={() => handleDeletePasskey(pk.id)}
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

      <!-- ── Tab 7: Abonnement Pro ── -->
      {:else if activeTab === "billing"}
        <header>
          <h3>Abonnement Standard Pro</h3>
          <p class="muted">Un sanctuaire pérenne pour votre réflexion et vos écrits indépendants.</p>
        </header>

        <!-- Subscription Pitch Card (Visible if !isPro) -->
        {#if !isPro}
          <div class="pro-plan-card mb-1">
            <div class="plan-header">
              <div>
                <span class="plan-tier-tag">Standard Pro</span>
                <h3 class="plan-price">80 $ / an</h3>
              </div>
              <button type="button"
                class="accent"
                onclick={handleBilling}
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
          <!-- Subscribed Status Banner (Displayed when isPro) -->
          <div class="pro-active-card mb-1">
            <div class="pro-active-header">
              <div class="pro-active-badge">
                <span class="plan-pill pro">PRO</span>
                <span class="pro-active-title">Abonnement Standard Pro actif</span>
              </div>
              <button type="button"
                class="outline small"
                onclick={handleBilling}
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

        <!-- The Pro Settings (Locked/greyed out when !isPro, Enabled when isPro) -->
        <div class="pro-settings-section" class:locked={!isPro}>
          {#if !isPro}
            <div class="pro-locked-banner">
              <Icon icon="ph:lock-key" />
              <span>Réglages débloqués avec votre abonnement Standard Pro</span>
            </div>
          {/if}

          <!-- Group 1: Facturation & Reçus Stripe -->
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
                  onclick={handleBilling}
                  disabled={!isPro || stripeLoading}
                >
                  <Icon icon="ph:credit-card" class="mr-quarter" />
                  <span>Accéder au portail Stripe</span>
                </button>
              </div>
            </div>
          </div>

          <!-- Group 2: Réseau Mycelium & Souveraineté -->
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
                  onclick={() => handleToggleProSetting("gardenMycelium", !proSettings.gardenMycelium)}
                  aria-label="Basculer le réseau Mycelium"
                >
                  <span class="apple-switch-thumb"></span>
                </button>
              </div>
            </div>
          </div>

          <!-- Group 3: Expérience Visiteurs & Marque Blanche -->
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
                  onclick={() => handleToggleProSetting("gardenLauncher", !proSettings.gardenLauncher)}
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
                  onclick={() => handleToggleProSetting("gardenBrand", proSettings.gardenBrand === false ? null : false)}
                  aria-label="Masquer la marque Standard Garden"
                >
                  <span class="apple-switch-thumb"></span>
                </button>
              </div>
            </div>
          </div>

          <!-- Group 4: Domaine personnalisé -->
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
                      onclick={handleSetDomain}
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

          <!-- Group 5: Obsidian & Clé d'API -->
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
                    onclick={copyApiKey}
                    disabled={!isPro}
                    title="Copier la clé"
                  >
                    <Icon icon={apiCopied ? "ph:check" : "ph:copy"} />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Group 4: Quota & Stockage étendu -->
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

      <!-- ── Tab 8: Avancé & Données ── -->
      {:else if activeTab === "advanced"}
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
              <button type="button" class="outline small" onclick={handleResetPreferences}>
                <Icon icon="ph:arrow-counter-clockwise" />
                <span>Réinitialiser</span>
              </button>
            </div>
          </div>
        </div>

        {#if currentUser && currentUser.isAuthenticated}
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
      {/if}
    </main>
  </div>

<!-- Modal de confirmation de suppression -->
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
        class="apple-input w-full mb-1"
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
          onclick={handleDeleteAccount}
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
  /* Root Window: Edge-to-edge macOS split view */
  .settings-window {
    display: flex;
    width: 100%;
    height: clamp(24rem, 70vh, 44rem);
    overflow: hidden;
    font-family: var(--font-interface);
    padding: var(--space-half);
  }

  .settings-window :global(.stnd-icon),
  .unauth-view :global(.stnd-icon) {
    color: var(--color-foreground);
  }

  /* ─── Left Sidebar ─── */
  .settings-sidebar {
    width: 230px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    border-right: var(--border);
  }

  .sidebar-top-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0;

  }

  .sidebar-app-title {
    font-size: 0.92rem;
    font-weight: 700;
    color: var(--color-foreground);
    letter-spacing: -0.01em;
  }

  .sidebar-close-btn {
    background: none;
    border: none;
    color: var(--color-foreground);
    font-size: 0.82rem;
    cursor: pointer;
    padding: 0.25rem;
    border-radius: 4px;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background 0.12s, color 0.12s;
  }

  .sidebar-close-btn:hover {
    background: var(--color-surface-overlay);
    color: var(--color-foreground);
  }

  .profile-avatar {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: var(--color-surface-raised);
    border: 1px solid var(--color-border);
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    flex-shrink: 0;
  }

  .profile-avatar img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .profile-info {
    flex: 1;
    min-width: 0;
  }

  .profile-name {
    font-weight: 600;
    font-size: 0.82rem;
    color: var(--color-foreground);
    line-height: 1.2;
  }

  .profile-meta {
    font-size: 0.72rem;
    color: var(--color-muted);
  }

  .plan-pill {
    font-size: 0.65rem;
    font-weight: 700;
    padding: 2px 6px;
    border-radius: 99px;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  .plan-pill.pro {
    background: color-mix(in srgb, var(--color-success) 18%, transparent);
    color: var(--color-success);
  }

  .plan-pill.free {
    background: var(--color-fill-secondary);
    color: var(--color-muted);
  }

  /* Sidebar Search */
  .sidebar-search {
    position: relative;
    display: flex;
    align-items: center;
    margin-bottom: 0.5rem;
    padding: 0 0.25rem;
  }

  .search-input {
    width: 100%;
    height: 28px;
    padding: 0 1.5rem 0 1.75rem;
    font-size: 0.78rem;
    border: 1px solid var(--color-border);
    border-radius: 6px;
    background: var(--color-surface-sunken);
    color: var(--color-foreground);
    outline: none;
    transition: border-color 0.15s;
  }

  .search-input:focus {
    border-color: var(--color-accent);
  }

  :global(.search-icon) {
    position: absolute;
    left: 0.65rem;
    color: var(--color-foreground);
    font-size: 0.85rem;
    pointer-events: none;
  }

  .clear-search-btn {
    position: absolute;
    right: 0.65rem;
    background: none;
    border: none;
    font-size: 0.8rem;
    color: var(--color-foreground);
    cursor: pointer;
    padding: 0;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  /* Sidebar Navigation */
  .settings-sidebar nav {
    flex: 1;
    overflow: visible;
    display: flex;
    flex-direction: column;

    gap: var(--space-half);
  }

  .sidebar-item {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    width: 100%;
    padding: 0.4rem 0.5rem;
    border-radius: var(--radius);
    border: none;
    background: transparent;
    color: var(--color-foreground);
    font-size: var(--scale-d3);
    cursor: pointer;
    text-align: left;
  }

  .sidebar-item:hover {
    background: var(--color-surface-overlay);
  }

  .sidebar-item[data-active] {
    background: var(--color-surface-sunken);
    color: var(--color-foreground);
    box-shadow: var(--shadow-ring), var(--shadow-inset);
  }

  .sidebar-item[data-active] :global(.chevron-icon) {
    opacity: 0.8;
  }

  .tab-icon {
    width: 20px;
    height: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--color-foreground);
    font-size: 1.05rem;
    flex-shrink: 0;
  }

  .item-text {
    flex: 1;
    min-width: 0;
  }

  .item-label {
    display: block;
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  :global(.chevron-icon) {
    font-size: 0.75rem;
    color: var(--color-foreground);
    opacity: 0.4;
    flex-shrink: 0;
  }

  .sidebar-footer {
    padding-top: 0.5rem;
    border-top: 1px solid color-mix(in oklch, var(--color-border) 40%, transparent);
    margin-top: auto;
  }

  .user-profile-tile {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    width: 100%;
    padding: 0.4rem 0.5rem;
    border-radius: 8px;
    border: 1px solid transparent;
    background: transparent;
    cursor: pointer;
    text-align: left;
    transition: all 0.15s ease;
  }

  .user-profile-tile:hover {
    background: var(--color-surface-overlay);
  }

  .user-profile-tile[data-active] {
    background: var(--color-surface-overlay);
    border-color: var(--color-border);
  }

  .user-profile-tile[data-active] .settings-gear-btn {
    color: var(--color-accent);
  }

  .profile-badge-area {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    flex-shrink: 0;
  }

  .settings-gear-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--color-foreground);
    font-size: 0.95rem;
    transition: transform 0.2s ease, opacity 0.15s ease;
  }

  .user-profile-tile:hover .settings-gear-btn {
    transform: rotate(30deg);
  }

  /* ─── Right Content Panel ─── */
  .settings-content {
    flex: 1;
    overflow-y: auto;
    padding: var(--space);
    padding-right:0;
  }

  .settings-content header {
    margin-bottom: var(--space);
    padding-bottom: var(--space-d2);
    border-bottom: var(--border);
  }




  .section-title {
    font-size: 0.76rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--color-muted);
    margin: 1.25rem 0 0.5rem 0;
  }

  .danger-title {
    color: var(--color-error);
  }

  /* macOS Inset Grouped Card */
  .settings-group {
    background: var(--color-surface-sunken);
    border: 1px solid var(--color-border);
    border-radius: 10px;
    overflow: hidden;
  }

  .settings-group.danger-group {
    border-color: color-mix(in srgb, var(--color-error) 35%, transparent);
    background: color-mix(in srgb, var(--color-error) 4%, transparent);
  }

  .settings-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.7rem 0.9rem;
    min-height: 44px;
  }

  .settings-row + .settings-row {
    border-top: 1px solid color-mix(in oklch, var(--color-border) 40%, transparent);
  }

  .settings-row.vertical {
    flex-direction: column;
    align-items: flex-start;
  }

  .row-label {
    flex: 1;
    min-width: 0;
  }

  .row-label .title {
    font-size: 0.85rem;
    font-weight: 500;
    color: var(--color-foreground);
    display: block;
  }

  .row-label .subtitle {
    font-size: 0.74rem;
    color: var(--color-muted);
    display: block;
    margin-top: 1px;
  }

  .row-control {
    flex-shrink: 0;
  }


  .apple-input {
    padding: 0.3rem 0.6rem;
    font-size: 0.8rem;
    border: 1px solid var(--color-border);
    border-radius: 6px;
    background: var(--color-surface-sunken);
    color: var(--color-foreground);
    outline: none;
  }

  .apple-input:focus {
    border-color: var(--color-accent);
  }

  .apple-select {
    padding: 0.3rem 0.6rem;
    font-size: 0.8rem;
    border: 1px solid var(--color-border);
    border-radius: 6px;
    background: var(--color-surface-sunken);
    color: var(--color-foreground);
    outline: none;
    cursor: pointer;
  }

  /* ─── Apple Switch (macOS Style Toggle) ─── */
  .apple-switch {
    position: relative;
    display: inline-flex;
    align-items: center;
    width: calc(var(--space-4) + var(--space-half));
    height: var(--space-3);
    background: var(--color-fill-tertiary);
    border-radius: var(--radius-full);
    border: 1px solid var(--color-border);
    cursor: pointer;
    transition: background-color 0.2s ease, border-color 0.2s ease;
    padding: 2px;
    box-sizing: border-box;
  }

  .apple-switch[data-active] {
    background: var(--color-foreground);
    border-color: var(--color-foreground);
  }

  .apple-switch:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .apple-switch-thumb {
    width: calc(var(--space-3) - 6px);
    height: calc(var(--space-3) - 6px);
    background: var(--color-surface-overlay);
    border-radius: var(--radius-full);
    transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), background-color 0.2s ease;
    box-shadow: var(--shadow-sm);
  }

  .apple-switch[data-active] .apple-switch-thumb {
    transform: translateX(calc(var(--space-1) + var(--space-half)));
    background: var(--color-surface-overlay);
  }

  .code-badge {
    font-family: var(--font-mono, monospace);
    font-size: 0.78rem;
    padding: 2px 6px;
    border-radius: 4px;
    background: var(--color-surface-sunken);
    border: 1px solid var(--color-border);
  }

  /* ─── Color Mode Cards ─── */
  .color-mode-cards {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.75rem;
  }

  .color-mode-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 0.75rem 0.5rem;
    border-radius: 8px;
    border: 2px solid var(--color-border);
    background: var(--color-surface-sunken);
    cursor: pointer;
    transition: all 0.15s;
  }

  .color-mode-card:hover {
    border-color: color-mix(in oklch, var(--color-accent) 50%, var(--color-border));
  }

  .color-mode-card[data-active] {
    border-color: var(--color-accent);
    background: color-mix(in oklch, var(--color-accent) 5%, var(--color-surface-raised));
  }

  .preview-box {
    width: 44px;
    height: 44px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.25rem;
    margin-bottom: 0.4rem;
    border: 1px solid var(--color-border);
    background: var(--color-surface-raised);
    color: var(--color-foreground);
  }

  .card-name {
    font-size: 0.8rem;
    font-weight: 600;
    color: var(--color-foreground);
  }

  .card-desc {
    font-size: 0.7rem;
    color: var(--color-muted);
  }

  /* ─── Themes Grid ─── */
  .themes-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 0.6rem;
  }

  .theme-card {
    padding: 0.6rem 0.75rem;
    border-radius: 8px;
    border: 1px solid var(--color-border);
    background: var(--color-surface-sunken);
    text-align: left;
    cursor: pointer;
    transition: all 0.15s;
  }

  .theme-card:hover {
    border-color: var(--color-accent);
  }

  .theme-card[data-active] {
    border-color: var(--color-accent);
    background: color-mix(in oklch, var(--color-accent) 6%, var(--color-surface-raised));
  }

  .theme-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 0.2rem;
  }

  .theme-name {
    font-size: 0.82rem;
    font-weight: 600;
    color: var(--color-foreground);
  }

  .theme-badge {
    font-size: 0.65rem;
    padding: 1px 5px;
    border-radius: 99px;
    background: var(--color-accent);
    color: var(--color-surface);
    font-weight: 600;
  }

  .theme-desc {
    font-size: 0.72rem;
    color: var(--color-muted);
    margin: 0;
  }

  /* ─── Quota & Progress Bar ─── */
  .full-width {
    width: 100%;
  }

  .storage-fraction {
    font-size: 0.78rem;
    color: var(--color-muted);
  }

  .progress-track {
    height: 8px;
    border-radius: 99px;
    background: var(--color-fill-secondary);
    overflow: hidden;
  }

  .progress-fill {
    height: 100%;
    border-radius: 99px;
    background: var(--color-accent);
    transition: width 0.3s ease;
  }

  .progress-fill.danger {
    background: var(--color-error);
  }

  .counter-badge {
    font-size: 0.8rem;
    color: var(--color-foreground);
  }

  /* ─── Domain & DNS ─── */
  .status-badge {
    font-size: 0.7rem;
    font-weight: 600;
    padding: 2px 7px;
    border-radius: 99px;
    text-transform: uppercase;
  }

  .status-badge[data-status="active"] {
    background: color-mix(in srgb, var(--color-success) 15%, transparent);
    color: var(--color-success);
  }

  .status-badge[data-status="pending"] {
    background: color-mix(in srgb, var(--color-warning) 15%, transparent);
    color: var(--color-warning);
  }

  .dns-box {
    background: var(--color-surface-sunken);
    border: 1px solid var(--color-border);
    border-radius: 8px;
    padding: 0.9rem;
  }

  .dns-record-card {
    background: var(--color-surface-raised);
    border: 1px solid var(--color-border);
    border-radius: 6px;
    padding: 0.5rem 0.75rem;
    font-size: 0.78rem;
  }

  .dns-record-card .record-row {
    margin-bottom: 0.2rem;
  }

  .dns-record-card .k {
    color: var(--color-muted);
    margin-right: 0.4rem;
  }

  /* ─── API Key Box ─── */
  .api-key-box {
    padding: 0.5rem 0.75rem;
    background: var(--color-surface-sunken);
    border: 1px solid var(--color-border);
    border-radius: 6px;
    font-size: 0.82rem;
    color: var(--color-accent);
    word-break: break-all;
  }

  /* ─── Pro Banner & Plan Card ─── */
  .pro-banner {
    display: flex;
    gap: 1rem;
    padding: 1.25rem;
    border-radius: 10px;
    background: color-mix(in oklch, var(--color-accent) 8%, var(--color-surface-raised));
    border: 1px solid color-mix(in oklch, var(--color-accent) 30%, var(--color-border));
  }

  .banner-icon {
    font-size: 1.75rem;
    color: var(--color-foreground);
  }

  .banner-body h3 {
    font-size: 0.95rem;
    margin: 0 0 0.25rem 0;
  }

  .pro-plan-card {
    background: var(--color-surface-raised);
    border: 1px solid var(--color-border);
    border-radius: 10px;
    padding: 1.25rem;
  }

  .plan-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 1rem;
    padding-bottom: 0.75rem;
    border-bottom: 1px solid color-mix(in oklch, var(--color-border) 40%, transparent);
  }

  .plan-tier-tag {
    font-size: 0.72rem;
    font-weight: 700;
    text-transform: uppercase;
    color: var(--color-accent);
    display: block;
  }

  .plan-price {
    font-size: 1.4rem;
    font-weight: 700;
    margin: 0;
    color: var(--color-foreground);
  }

  .plan-perks-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 0.5rem;
  }

  .perk-item {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.78rem;
    color: var(--color-foreground);
  }

  :global(.perk-check) {
    color: var(--color-foreground);
    font-size: 0.85rem;
    flex-shrink: 0;
  }

  /* ─── Pro Tab & Locked Section ─── */
  .pro-settings-section {
    margin-top: var(--space);
    transition: opacity 0.2s ease, filter 0.2s ease;
  }

  .pro-settings-section.locked {
    opacity: 0.55;
    pointer-events: none;
    user-select: none;
    filter: grayscale(0.2);
  }

  .pro-locked-banner {
    display: flex;
    align-items: center;
    gap: var(--space-d2);
    padding: var(--space-d2) var(--space);
    background: var(--color-surface-sunken);
    border: 1px dashed var(--color-border);
    border-radius: 8px;
    font-size: 0.82rem;
    color: var(--color-foreground);
    margin-bottom: var(--space);
  }

  .pro-active-card {
    padding: var(--space);
    border-radius: 10px;
    background: var(--color-surface-raised);
    border: 1px solid var(--color-border);
  }

  .pro-active-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--space-d3);
  }

  .pro-active-badge {
    display: flex;
    align-items: center;
    gap: var(--space-d2);
  }

  .pro-active-title {
    font-weight: 600;
    font-size: 0.95rem;
    color: var(--color-foreground);
  }

  .input-with-button {
    display: flex;
    align-items: center;
    gap: var(--space-d2);
  }

  .dns-code {
    font-family: var(--font-mono, monospace);
    font-size: 0.78rem;
    padding: 2px 6px;
    background: var(--color-surface-sunken);
    border-radius: 4px;
    color: var(--color-foreground);
  }

  .passkey-icon {
    width: 28px;
    height: 28px;
    border-radius: 6px;
    background: var(--color-surface-overlay);
    color: var(--color-foreground);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .empty-inset-card {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.9rem;
    background: var(--color-surface-sunken);
    border: 1px solid var(--color-border);
    border-radius: 8px;
  }

  .loading-box {
    padding: 1.5rem;
    text-align: center;
  }

  .mobile-nav-bar {
    display: none;
    margin-bottom: 0.75rem;
  }

  .mobile-back-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    background: none;
    border: none;
    color: var(--color-foreground);
    font-size: 0.85rem;
    font-weight: 500;
    cursor: pointer;
    padding: 0;
  }

  /* ─── Delete Account Modal ─── */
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

  .modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
  }

  .text-danger {
    color: var(--color-error);
  }

  .spin {
    animation: spin 1s linear infinite;
  }

  @keyframes spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }

  /* ─── Responsive Adjustments ─── */
  @media (max-width: 680px) {
    .settings-window {
      position: relative;
    }

    .settings-sidebar {
      width: 100%;
    }

    .settings-content {
      display: none;
      width: 100%;
      padding: 1rem;
    }

    .settings-window.mobile-detail .settings-sidebar {
      display: none;
    }

    .settings-window.mobile-detail .settings-content {
      display: block;
    }

    .mobile-nav-bar {
      display: block;
    }

    .color-mode-cards,
    .themes-grid,
    .plan-perks-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
