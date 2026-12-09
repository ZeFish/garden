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
  import { actions } from "astro:actions";
  import { get } from "svelte/store";
  import { launcherView, palette, registry } from "@stnd/launcher/launcher";
  import { accountClient } from "@stnd/account/client";
  import { inject } from "@stnd/store";
  import "./account-settings/account-settings.css";
  import GeneralTab from "./account-settings/GeneralTab.svelte";
  import GardenTab from "./account-settings/GardenTab.svelte";
  import AppearanceTab from "./account-settings/AppearanceTab.svelte";
  import DomainTab from "./account-settings/DomainTab.svelte";
  import ApiTab from "./account-settings/ApiTab.svelte";
  import SecurityTab from "./account-settings/SecurityTab.svelte";
  import BillingTab from "./account-settings/BillingTab.svelte";
  import AdvancedTab from "./account-settings/AdvancedTab.svelte";

  // Props from Launcher
  let { close, back, setSize, tab = "general" } = $props();

  let currentUser = $state(userStore.get());

  let isPro = $derived(Boolean(currentUser?.isAuthenticated && currentUser?.tier === "paid"));

  // Active Category (Apple System Settings Navigation)
  // Services other modules provide (their manifest `store` key): the settings
  // depend on these names, never on the modules that own the actions (Law 4).
  const customDomainService = inject("customDomain", null);
  const billingService = inject("billing", null);
  function requireService(service) {
    if (!service) throw new Error("Cette fonctionnalité n'est pas disponible.");
    return service;
  }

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

  // Pro & Hyphe Settings (Mycelium, Launcher, Brand, Hyphe)
  let proSettings = $state({
    gardenMycelium: true,
    gardenLauncher: true,
    gardenBrand: null,
    gardenFavicon: null,
    gardenHyphe: true,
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

  function handleExportGarden() {
    const cmd = get(registry).commands.find((c) => c.trigger === "::export-my-garden");
    if (cmd?.action) {
      cmd.action();
    } else {
      window.dispatchEvent(
        new CustomEvent("toast", {
          detail: { message: "Utilisez ::export-my-garden dans le Launcher pour exporter votre jardin.", type: "info" },
        })
      );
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
      const { data, error } = await requireService(customDomainService).get();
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
          gardenHyphe: data.data.gardenHyphe ?? true,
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
    if (!isPro && key !== "gardenHyphe") return;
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
      const { data, error } = await requireService(customDomainService).set(domainInput.trim());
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
      const { data, error } = await requireService(customDomainService).verify();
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
      const { data, error } = await requireService(customDomainService).remove();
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
      const { data, error } = await requireService(billingService).openPortalOrCheckout(isPaid);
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
    <main class="settings-content">
      <!-- Mobile Back Bar -->
      <div class="mobile-nav-bar">
        <button type="button" class="mobile-back-btn" onclick={() => (mobileViewingDetail = false)}>
          <Icon icon="ph:arrow-left" />
          <span>Réglages</span>
        </button>
      </div>

      {#if activeTab === "general"}
        <GeneralTab
          {currentUser}
          {preferences}
          onLogin={() => launcherView("::login")}
          onUpdatePreference={handleUpdatePreference}
        />
      {:else if activeTab === "garden"}
        <GardenTab
          {currentUser}
          {isPro}
          {quotaData}
          {proSettings}
          {isSavingProSetting}
          onLogin={() => launcherView("::login")}
          onToggleProSetting={handleToggleProSetting}
        />
      {:else if activeTab === "appearance"}
        <AppearanceTab
          {preferences}
          {classicalThemes}
          {companionThemes}
          {extendedThemes}
          bind:showAllThemes
          onUpdatePreference={handleUpdatePreference}
        />
      {:else if activeTab === "domain"}
        <DomainTab
          {currentUser}
          {isPro}
          {isLoadingDomain}
          {domainData}
          bind:domainInput
          {isSavingDomain}
          {isVerifyingDomain}
          {isRemovingDomain}
          onBilling={handleBilling}
          onSetDomain={handleSetDomain}
          onVerifyDomain={handleVerifyDomain}
          onRemoveDomain={handleRemoveDomain}
        />
      {:else if activeTab === "api"}
        <ApiTab
          {currentUser}
          {apiKeyDisplay}
          bind:showApiKey
          {apiCopied}
          {apiRotating}
          onLogin={() => launcherView("::login")}
          onCopyApiKey={copyApiKey}
          onRotateApiKey={handleRotateApiKey}
        />
      {:else if activeTab === "security"}
        <SecurityTab
          {currentUser}
          {isLoadingPasskeys}
          {passkeys}
          {isAddingPasskey}
          {deletingPasskeyId}
          onLogin={() => launcherView("::login")}
          onAddPasskey={handleAddPasskey}
          onDeletePasskey={handleDeletePasskey}
        />
      {:else if activeTab === "billing"}
        <BillingTab
          {currentUser}
          {isPro}
          {stripeLoading}
          {proSettings}
          {isSavingProSetting}
          {domainData}
          bind:domainInput
          {isSavingDomain}
          {apiKeyDisplay}
          bind:showApiKey
          {apiCopied}
          {quotaData}
          onBilling={handleBilling}
          onToggleProSetting={handleToggleProSetting}
          onSetDomain={handleSetDomain}
          onCopyApiKey={copyApiKey}
        />
      {:else if activeTab === "advanced"}
        <AdvancedTab
          {currentUser}
          bind:showDeleteModal
          bind:deleteConfirmationInput
          {isDeletingAccount}
          onResetPreferences={handleResetPreferences}
          onExportGarden={handleExportGarden}
          onDeleteAccount={handleDeleteAccount}
        />
      {/if}
    </main>
  </div>


