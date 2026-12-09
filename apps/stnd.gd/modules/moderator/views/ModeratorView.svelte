<script>
  import { onMount } from "svelte";
  import Icon from "@stnd/icon/Icon.svelte";
  import Loader from "@stnd/icon/Loader.svelte";
  import { userStore } from "@modules/core/models/User";
  import { actions } from "astro:actions";
  import { formatMarkdown } from "@modules/core/client/markdown.js";

  // Props
  let { close, back, setSize } = $props();

  // User session
  let user = $state(userStore.get());

  // Tabs: "dashboard" | "notes" | "users" | "activity"
  let currentTab = $state("dashboard");
  let mobileViewingDetail = $state(false);

  // Loading state
  let isLoading = $state(true);
  let isActionPending = $state(false);

  // Search and Pagination
  let searchQuery = $state("");
  let currentPage = $state(0);
  const itemsLimit = 15;

  // Data stores
  let stats = $state({
    totalUsers: 0,
    totalNotes: 0,
    publicNotes: 0,
    recentActivity: [],
  });

  let notesData = $state({ notes: [], total: 0 });
  let usersData = $state({ users: [], total: 0 });
  let activityLog = $state([]);
  let suspects = $state([]);

  const tabs = [
    { id: "dashboard", label: "Vue d'ensemble", icon: "ph:squares-four", desc: "Statistiques et synthèse globale" },
    { id: "notes", label: "Notes & Contenus", icon: "ph:notebook", desc: "Inspection et modération des publications" },
    { id: "users", label: "Jardiniers & Comptes", icon: "ph:users", desc: "Gestion des rôles, tiers et accès" },
    { id: "activity", label: "Journal d'Activité", icon: "ph:clock-counter-clockwise", desc: "Historique en direct du jardin" },
    { id: "suspects", label: "Comptes à examiner", icon: "ph:warning", desc: "Nouveaux comptes avec un signal d'alerte (lecture seule)" },
  ];

  // Load dashboard statistics
  async function loadDashboard() {
    isLoading = true;
    try {
      const { data, error } = await actions.getModeratorStats();
      if (error) throw new Error(error.message);
      if (data?.success) {
        stats = data.data;
      }
    } catch (e) {
      showToast(e.message || "Impossible de charger les statistiques", "error");
    } finally {
      isLoading = false;
    }
  }

  // Load paginated/filtered notes
  async function loadNotes() {
    isLoading = true;
    try {
      const { data, error } = await actions.getModeratorNotes({
        search: searchQuery,
        limit: itemsLimit,
        offset: currentPage * itemsLimit,
      });
      if (error) throw new Error(error.message);
      if (data?.success) {
        notesData = data.data;
      }
    } catch (e) {
      showToast(e.message || "Impossible de charger les notes", "error");
    } finally {
      isLoading = false;
    }
  }

  // Load paginated/filtered users
  async function loadUsers() {
    isLoading = true;
    try {
      const { data, error } = await actions.getModeratorUsers({
        search: searchQuery,
        limit: itemsLimit,
        offset: currentPage * itemsLimit,
      });
      if (error) throw new Error(error.message);
      if (data?.success) {
        usersData = data.data;
      }
    } catch (e) {
      showToast(e.message || "Impossible de charger les utilisateurs", "error");
    } finally {
      isLoading = false;
    }
  }

  // Recent accounts with a spam signal. Read-only: a moderator decides.
  async function loadSuspects() {
    isLoading = true;
    try {
      const { data, error } = await actions.getSuspectAccounts();
      if (error) throw new Error(error.message);
      suspects = data?.data?.accounts || [];
    } catch (err) {
      console.error("Failed to load suspects", err);
      suspects = [];
    } finally {
      isLoading = false;
    }
  }

  // Load full activity log
  async function loadActivityLog() {
    isLoading = true;
    try {
      const usersRes = await actions.getModeratorUsers({ limit: 25, offset: 0 });
      const notesRes = await actions.getModeratorNotes({ limit: 25, offset: 0 });

      if (usersRes.error) throw new Error(usersRes.error.message);
      if (notesRes.error) throw new Error(notesRes.error.message);

      const rawUsers = usersRes.data?.data?.users || [];
      const rawNotes = notesRes.data?.data?.notes || [];

      const merged = [
        ...rawUsers.map((u) => ({
          type: "user",
          title: `Inscription : ${u.username || u.name || "Inconnu"} (${u.email})`,
          timestamp: u.createdAt,
          user: u.username || "Système",
          meta: `Tier: ${u.tier} · Rôle: ${u.role}`,
        })),
        ...rawNotes.map((n) => ({
          type: "note",
          title: `Note publiée : "${n.title || "Sans titre"}"`,
          timestamp: new Date(n.created_at).getTime(),
          user: n.username || "anonyme",
          meta: `Visibilité: ${n.visibility} · ID: ${n.nano_id}`,
        })),
      ];

      merged.sort((a, b) => b.timestamp - a.timestamp);
      activityLog = merged;
    } catch (e) {
      showToast(e.message || "Impossible de charger le journal d'activité", "error");
    } finally {
      isLoading = false;
    }
  }

  function selectTab(tabId) {
    currentTab = tabId;
    searchQuery = "";
    currentPage = 0;
    mobileViewingDetail = true;

    if (tabId === "dashboard") loadDashboard();
    else if (tabId === "notes") loadNotes();
    else if (tabId === "users") loadUsers();
    else if (tabId === "activity") loadActivityLog();
    else if (tabId === "suspects") loadSuspects();
  }

  function handleSearch(e) {
    e.preventDefault();
    currentPage = 0;
    if (currentTab === "notes") loadNotes();
    else if (currentTab === "users") loadUsers();
  }

  async function handleDeleteNote(noteId, title) {
    if (!confirm(`Composter la note "${title}" ? Elle sera immédiatement masquée du jardin public.`)) {
      return;
    }
    isActionPending = true;
    try {
      const { data, error } = await actions.deleteNoteModerator({ noteId });
      if (error) throw new Error(error.message);
      if (data?.success) {
        showToast(`Note "${title}" compostée.`, "success");
        loadNotes();
      }
    } catch (e) {
      showToast(e.message || "Échec de la suppression de la note", "error");
    } finally {
      isActionPending = false;
    }
  }

  async function handleTierChange(userId, username, tier) {
    isActionPending = true;
    try {
      const { data, error } = await actions.updateUserTier({ userId, tier });
      if (error) throw new Error(error.message);
      if (data?.success) {
        showToast(`Tier mis à jour pour ${username} (${tier})`, "success");
        loadUsers();
      }
    } catch (e) {
      showToast(e.message || "Échec du changement de tier", "error");
    } finally {
      isActionPending = false;
    }
  }

  async function handleRoleChange(userId, username, role) {
    isActionPending = true;
    try {
      const { data, error } = await actions.updateUserRole({ userId, role });
      if (error) throw new Error(error.message);
      if (data?.success) {
        showToast(`Rôle mis à jour pour ${username} (${role})`, "success");
        loadUsers();
      }
    } catch (e) {
      showToast(e.message || "Échec du changement de rôle", "error");
    } finally {
      isActionPending = false;
    }
  }

  async function handleBanToggle(userId, username, isBanned) {
    let reason = "";
    if (!isBanned) {
      reason = prompt(`Raison du bannissement pour ${username} :`);
      if (reason === null) return;
    } else {
      if (!confirm(`Débannir le compte de ${username} ?`)) return;
    }

    isActionPending = true;
    try {
      const { data, error } = await actions.banUser({
        userId,
        banned: !isBanned,
        reason: reason || undefined,
      });
      if (error) throw new Error(error.message);
      if (data?.success) {
        showToast(`${username} ${!isBanned ? "a été banni" : "a été réactivé"}.`, "success");
        loadUsers();
      }
    } catch (e) {
      showToast(e.message || "Action impossible", "error");
    } finally {
      isActionPending = false;
    }
  }

  function showToast(message, type = "info") {
    window.dispatchEvent(
      new CustomEvent("toast", {
        detail: { message, type },
      })
    );
  }

  onMount(() => {
    setSize?.({ width: "large", height: "large" });
    const unsubscribe = userStore.subscribe((value) => {
      user = value;
    });
    loadDashboard();
    return unsubscribe;
  });
</script>

<div class="settings-window" class:mobile-detail={mobileViewingDetail}>
  <!-- Left Sidebar -->
  <aside class="settings-sidebar">
    <nav>
      {#each tabs as tab (tab.id)}
        <button type="button"
          class="sidebar-item"
          data-active={currentTab === tab.id ? "" : undefined}
          onclick={() => selectTab(tab.id)}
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

    <!-- Sidebar Footer: Moderator Profile Tile -->
    <div class="sidebar-footer">
      <div class="user-profile-tile" data-active>
        <div class="profile-avatar">
          {#if user?.image}
            <img src={user.image} alt={user.username} />
          {:else}
            <Icon icon="ph:shield-check" />
          {/if}
        </div>
        <div class="profile-info">
          <div class="profile-name ellipsis">{user?.name || user?.username || "Modérateur"}</div>
          <div class="profile-meta ellipsis">@{user?.username || "staff"}</div>
        </div>
        <div class="profile-badge-area">
          <span class="plan-pill pro">{(user?.role || "MODO").toUpperCase()}</span>
        </div>
      </div>
    </div>
  </aside>

  <!-- Right Content Area -->
  <main class="settings-content">
    <!-- Mobile Back Bar -->
    <div class="mobile-back-bar">
      <button type="button" class="ghost small" onclick={() => (mobileViewingDetail = false)}>
        <Icon icon="ph:arrow-left" class="mr-quarter" />
        <span>Menu</span>
      </button>
      <span class="mobile-section-title">
        {tabs.find((t) => t.id === currentTab)?.label || "Modération"}
      </span>
    </div>

    <!-- Active Tab Header -->
    <header>
      <h3 class="my-0">{tabs.find((t) => t.id === currentTab)?.label}</h3>
      <p class="muted small my-quarter">
        {tabs.find((t) => t.id === currentTab)?.desc}
      </p>
    </header>

    {#if isLoading}
      <div class="loading-state">
        <Loader />
        <p class="muted small">Chargement des données du réseau…</p>
      </div>
    {:else}
      <!-- ─── 1. DASHBOARD TAB ─── -->
      {#if currentTab === "dashboard"}
        <!-- Metric Cards -->
        <div class="stats-row">
          <div class="stat-card">
            <span class="stat-value">{stats.totalUsers}</span>
            <span class="stat-label">Jardiniers inscrits</span>
          </div>
          <div class="stat-card">
            <span class="stat-value">{stats.totalNotes}</span>
            <span class="stat-label">Notes rédigées</span>
          </div>
          <div class="stat-card">
            <span class="stat-value">{stats.publicNotes}</span>
            <span class="stat-label">Notes publiques</span>
          </div>
        </div>

        <div class="section-title">Actions Rapides</div>
        <div class="settings-group">
          <button type="button" class="settings-row clickable" onclick={() => selectTab("notes")}>
            <div class="row-label">
              <span class="title">Explorer et modérer les notes publiées</span>
              <span class="subtitle">Recherche instantanée par titre ou par auteur</span>
            </div>
            <div class="row-control">
              <Icon icon="ph:caret-right" class="chevron-icon" />
            </div>
          </button>
          <button type="button" class="settings-row clickable" onclick={() => selectTab("users")}>
            <div class="row-label">
              <span class="title">Répertoire des jardiniers</span>
              <span class="subtitle">Gestion des statuts, tiers et attributions de rôles</span>
            </div>
            <div class="row-control">
              <Icon icon="ph:caret-right" class="chevron-icon" />
            </div>
          </button>
          <button type="button" class="settings-row clickable" onclick={() => selectTab("activity")}>
            <div class="row-label">
              <span class="title">Journal d'activité complet</span>
              <span class="subtitle">Chronologie unifiée des inscriptions et publications</span>
            </div>
            <div class="row-control">
              <Icon icon="ph:caret-right" class="chevron-icon" />
            </div>
          </button>
        </div>

        <!-- Recent Mini Activity -->
        <div class="section-title">Dernières Activités Signalées</div>
        <div class="settings-group">
          {#if stats.recentActivity && stats.recentActivity.length > 0}
            {#each stats.recentActivity as act}
              <div class="settings-row">
                <div class="row-label">
                  <span class="title">{@html formatMarkdown(act.action)}</span>
                  <span class="subtitle">{act.timestamp}</span>
                </div>
              </div>
            {/each}
          {:else}
            <div class="settings-row">
              <div class="row-label">
                <span class="subtitle text-center">Aucune activité récente à signaler.</span>
              </div>
            </div>
          {/if}
        </div>
      {/if}

      <!-- ─── 2. NOTES TAB ─── -->
      {#if currentTab === "notes"}
        <!-- Search bar -->
        <form onsubmit={handleSearch} class="search-bar-row">
          <div class="search-input-wrap">
            <Icon icon="ph:magnifying-glass" class="search-icon" />
            <input
              type="text"
              placeholder="Rechercher par titre ou @nom d'utilisateur…"
              bind:value={searchQuery}
              class="apple-input search-input"
            />
            {#if searchQuery}
              <button class="clear-search-btn" aria-label="Clear search" onclick={() => { searchQuery = ""; currentPage = 0; loadNotes(); }} type="button">
                <Icon icon="ph:x" />
              </button>
            {/if}
          </div>
          <button type="submit" class="outline small">Rechercher</button>
        </form>

        <div class="section-title">Notes du Réseau ({notesData.total})</div>
        {#if notesData.notes.length > 0}
          <div class="settings-group">
            {#each notesData.notes as note}
              <div class="settings-row">
                <div class="row-label">
                  <div class="flex items-center gap-half min-w-0 flex-wrap">
                    <span class="note-type-icon" title={`Note ${note.visibility}`}>
                      <Icon icon={note.visibility === 'public' ? 'ph:globe' : note.visibility === 'private' ? 'ph:lock' : 'ph:eye-slash'} />
                    </span>
                    <span class="title">{@html formatMarkdown(note.title || "Sans titre")}</span>
                    <span class="plan-pill {note.visibility === 'public' ? 'pro' : 'free'}">
                      {note.visibility}
                    </span>
                  </div>
                  <span class="subtitle">
                    @{note.username || "anonyme"} · {new Date(note.created_at).toLocaleDateString()} · {note.views || 0} vues
                  </span>
                </div>
                <div class="row-control flex items-center gap-quarter">
                  <a
                    href="/@{note.username || 'anonymous'}/{note.slug}"
                    target="_blank"
                    class="btn outline small icon"
                    title="Voir la note"
                  >
                    <Icon icon="ph:arrow-square-out" />
                  </a>
                  <button
                    class="destructive ghost small icon"
                    onclick={() => handleDeleteNote(note.nano_id, note.title)}
                    disabled={isActionPending}
                    type="button"
                    title="Composter la note"
                  >
                    <Icon icon="ph:trash" />
                  </button>
                </div>
              </div>
            {/each}
          </div>

          <!-- Pagination -->
          <div class="pagination-bar">
            <span class="small muted">Page {currentPage + 1} ({notesData.total} notes)</span>
            <div class="flex gap-quarter">
              <button type="button"
                class="outline small"
                onclick={() => { currentPage--; loadNotes(); }}
                disabled={currentPage === 0 || isActionPending}
              >
                Précédent
              </button>
              <button type="button"
                class="outline small"
                onclick={() => { currentPage++; loadNotes(); }}
                disabled={(currentPage + 1) * itemsLimit >= notesData.total || isActionPending}
              >
                Suivant
              </button>
            </div>
          </div>
        {:else}
          <div class="empty-state">
            <p class="muted small">Aucune note ne correspond aux critères de recherche.</p>
          </div>
        {/if}
      {/if}

      <!-- ─── 3. USERS TAB ─── -->
      {#if currentTab === "users"}
        <!-- Search bar -->
        <form onsubmit={handleSearch} class="search-bar-row">
          <div class="search-input-wrap">
            <Icon icon="ph:magnifying-glass" class="search-icon" />
            <input
              type="text"
              placeholder="Rechercher par pseudo, nom ou courriel…"
              bind:value={searchQuery}
              class="apple-input search-input"
            />
            {#if searchQuery}
              <button class="clear-search-btn" aria-label="Clear search" onclick={() => { searchQuery = ""; currentPage = 0; loadUsers(); }} type="button">
                <Icon icon="ph:x" />
              </button>
            {/if}
          </div>
          <button type="submit" class="outline small">Rechercher</button>
        </form>

        <div class="section-title">Comptes Utilisateurs ({usersData.total})</div>
        {#if usersData.users.length > 0}
          <div class="settings-group">
            {#each usersData.users as u}
              <div class="settings-row">
                <div class="row-label">
                  <div class="flex items-center gap-half">
                    <span class="title">{u.name || u.username || "Inconnu"}</span>
                    {#if u.username}
                      <span class="subtitle">@{u.username}</span>
                    {/if}
                    {#if u.banned}
                      <span class="plan-pill free" style="color:var(--color-error);background:color-mix(in srgb, var(--color-error) 15%, transparent)">
                        Banni
                      </span>
                    {/if}
                  </div>
                  <span class="subtitle">{u.email}</span>
                </div>

                <div class="row-control flex items-center gap-half">
                  <!-- Tier selector -->
                  <select
                    class="apple-select small"
                    value={u.tier}
                    onchange={(e) => handleTierChange(u.id, u.username || u.name, e.target.value)}
                    disabled={isActionPending}
                  >
                    <option value="anonymous">anonyme</option>
                    <option value="free">free</option>
                    <option value="paid">paid (pro)</option>
                  </select>

                  <!-- Role selector (admins only) -->
                  <select
                    class="apple-select small"
                    value={u.role}
                    onchange={(e) => handleRoleChange(u.id, u.username || u.name, e.target.value)}
                    disabled={user?.role !== "admin" || isActionPending}
                  >
                    <option value="user">jardinier</option>
                    <option value="moderator">modérateur</option>
                    <option value="admin">admin</option>
                  </select>

                  <!-- Ban toggle -->
                  <button
                    class="small {u.banned ? 'outline' : 'destructive ghost'}"
                    onclick={() => handleBanToggle(u.id, u.username || u.name, u.banned)}
                    disabled={isActionPending}
                    type="button"
                  >
                    {u.banned ? "Débannir" : "Bannir"}
                  </button>
                </div>
              </div>
            {/each}
          </div>

          <!-- Pagination -->
          <div class="pagination-bar">
            <span class="small muted">Page {currentPage + 1} ({usersData.total} jardiniers)</span>
            <div class="flex gap-quarter">
              <button type="button"
                class="outline small"
                onclick={() => { currentPage--; loadUsers(); }}
                disabled={currentPage === 0 || isActionPending}
              >
                Précédent
              </button>
              <button type="button"
                class="outline small"
                onclick={() => { currentPage++; loadUsers(); }}
                disabled={(currentPage + 1) * itemsLimit >= usersData.total || isActionPending}
              >
                Suivant
              </button>
            </div>
          </div>
        {:else}
          <div class="empty-state">
            <p class="muted small">Aucun jardinier ne correspond à ces critères.</p>
          </div>
        {/if}
      {/if}

      <!-- ─── 4. ACTIVITY TIMELINE TAB ─── -->
      {#if currentTab === "suspects"}
        <div class="section-title">Comptes créés depuis 30 jours avec un signal</div>
        <p class="muted small">Un signal ne bannit rien : il attire l'attention. Vérifie les notes avant d'agir.</p>
        {#if suspects.length > 0}
          <div class="settings-group">
            {#each suspects as acc}
              <div class="settings-row">
                <div class="row-label">
                  <span class="title">@{acc.username || "sans nom"}</span>
                  <span class="subtitle">
                    {acc.ageDays} j · {acc.notes} note(s), {acc.publicNotes} publique(s)
                  </span>
                  <span class="subtitle">{acc.reasons.join(" · ")}</span>
                </div>
              </div>
            {/each}
          </div>
        {:else}
          <div class="empty-state">
            <p class="muted small">Aucun compte récent ne présente de signal.</p>
          </div>
        {/if}
      {/if}

      {#if currentTab === "activity"}
        <div class="section-title">Journal d'Audit en Direct</div>
        {#if activityLog.length > 0}
          <div class="settings-group">
            {#each activityLog as act}
              <div class="settings-row">
                <div class="row-label">
                  <div class="flex items-center gap-half min-w-0 flex-wrap">
                    <span class="activity-type-icon">
                      <Icon icon={act.type === "note" ? "ph:plant" : "ph:user-plus"} />
                    </span>
                    <span class="title">{@html formatMarkdown(act.title)}</span>
                  </div>
                  <span class="subtitle">
                    Par @{act.user} · {act.meta}
                  </span>
                </div>
                <div class="row-control">
                  <span class="small muted text-nowrap">
                    {new Date(act.timestamp).toLocaleString()}
                  </span>
                </div>
              </div>
            {/each}
          </div>
        {:else}
          <div class="empty-state">
            <p class="muted small">Aucun événement répertorié dans le journal.</p>
          </div>
        {/if}
      {/if}
    {/if}
  </main>
</div>

<style>
  /* Root macOS Split-view Container */
  .settings-window {
    display: flex;
    width: 100%;
    height: clamp(24rem, 70vh, 44rem);
    overflow: hidden;
    font-family: var(--font-interface);
    padding: var(--space-half);
  }

  .settings-window :global(.stnd-icon) {
    color: var(--color-foreground);
  }

  /* ─── Left Sidebar ─── */
  .settings-sidebar {
    width: 250px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    border-right: var(--border);
    padding-right: var(--space-half);
  }

  .settings-sidebar nav {
    flex: 1;
    overflow: visible;
    display: flex;
    flex-direction: column;
    gap: var(--space-half);
    padding: 3px 2px;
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
    transition: background 0.15s ease;
  }

  .sidebar-item:hover {
    background: var(--color-surface-overlay);
  }

  .sidebar-item[data-active] {
    background: var(--color-surface-sunken);
    color: var(--color-foreground);
    box-shadow: var(--shadow-ring), var(--shadow-inset);
  }

  .tab-icon {
    width: 20px;
    height: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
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
    text-align: left;
  }

  .user-profile-tile[data-active] {
    background: var(--color-surface-overlay);
    border-color: var(--color-border);
  }

  .profile-avatar {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: var(--color-surface);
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
    font-size: 0.8rem;
    color: var(--color-foreground);
    line-height: 1.2;
  }

  .profile-meta {
    font-size: 0.7rem;
    color: var(--color-muted);
  }

  .profile-badge-area {
    flex-shrink: 0;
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

  /* ─── Right Content Panel ─── */
  .settings-content {
    flex: 1;
    overflow-y: auto;
    padding: var(--space);
    padding-right: var(--space-half);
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

  /* Stat cards */
  .stats-row {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: var(--space-half);
    margin-bottom: var(--space);
  }

  .stat-card {
    background: var(--color-surface-sunken);
    border: 1px solid var(--color-border);
    border-radius: 10px;
    padding: var(--space-half) var(--space);
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
  }

  .stat-value {
    font-size: 1.6rem;
    font-weight: 700;
    line-height: 1.2;
    color: var(--color-foreground);
  }

  .stat-label {
    font-size: 0.74rem;
    color: var(--color-muted);
    margin-top: 2px;
  }

  /* Inset Grouped Cards */
  .settings-group {
    background: var(--color-surface-sunken);
    border: 1px solid var(--color-border);
    border-radius: 10px;
    overflow: hidden;
  }

  .settings-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.75rem 0.9rem;
    min-height: 48px;
    background: transparent;
    border: none;
    width: 100%;
    text-align: left;
    text-decoration: none;
    color: inherit;
  }

  .settings-row + .settings-row {
    border-top: 1px solid color-mix(in oklch, var(--color-border) 40%, transparent);
  }

  .settings-row.clickable {
    cursor: pointer;
    transition: background 0.12s ease;
  }

  .settings-row.clickable:hover {
    background: var(--color-surface-overlay);
  }

  .row-label {
    flex: 1;
    min-width: 0;
  }

  .row-label .title {
    font-size: 0.85rem;
    font-weight: 500;
    line-height: 1.4;
    color: var(--color-foreground);
    display: block;
    word-break: break-word;
    overflow-wrap: anywhere;
  }

  .row-label .subtitle {
    font-size: 0.74rem;
    line-height: 1.35;
    color: var(--color-muted);
    display: block;
    margin-top: 3px;
  }

  .row-control {
    flex-shrink: 0;
    margin-left: auto;
  }

  .activity-type-icon {
    font-size: 1rem;
    display: inline-flex;
    align-items: center;
  }

  /* Inline media badge for Markdown converted images */
  :global(.inline-media-badge) {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 2px 7px 2px 3px;
    background: var(--color-surface-overlay);
    border: 1px solid var(--color-border);
    border-radius: 6px;
    vertical-align: middle;
    margin: 0 3px;
    max-width: 100%;
  }

  :global(.inline-media-badge .log-media-thumb) {
    width: 22px;
    height: 22px;
    object-fit: cover;
    border-radius: 4px;
    flex-shrink: 0;
    display: block;
    background: var(--color-surface-sunken);
  }

  :global(.inline-media-badge .media-alt-label) {
    font-size: 0.74rem;
    color: var(--color-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 240px;
    font-style: italic;
  }

  :global(.inline-log-link) {
    color: var(--color-accent);
    text-decoration: underline;
    text-underline-offset: 2px;
  }

  /* Search Controls */
  .search-bar-row {
    display: flex;
    align-items: center;
    gap: var(--space-half);
    margin-bottom: var(--space-half);
  }

  .search-input-wrap {
    position: relative;
    flex: 1;
    display: flex;
    align-items: center;
  }

  .search-input {
    width: 100%;
    height: 32px;
    padding: 0 1.6rem 0 1.8rem;
    font-size: 0.8rem;
    border: 1px solid var(--color-border);
    border-radius: 6px;
    background: var(--color-surface);
    color: var(--color-foreground);
    outline: none;
  }

  .search-input:focus {
    border-color: var(--color-accent);
  }

  :global(.search-icon) {
    position: absolute;
    left: 0.6rem;
    font-size: 0.85rem;
    opacity: 0.6;
    pointer-events: none;
  }

  .clear-search-btn {
    position: absolute;
    right: 0.6rem;
    background: none;
    border: none;
    font-size: 0.8rem;
    cursor: pointer;
    padding: 0;
    display: flex;
    align-items: center;
    opacity: 0.6;
  }

  .clear-search-btn:hover {
    opacity: 1;
  }

  /* Note status icon */
  .note-type-icon {
    font-size: 1rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--color-muted);
    flex-shrink: 0;
  }

  .apple-select {
    padding: 0.25rem 0.5rem;
    font-size: 0.75rem;
    border: 1px solid var(--color-border);
    border-radius: 6px;
    background: var(--color-surface);
    color: var(--color-foreground);
    outline: none;
    cursor: pointer;
  }

  .pagination-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: var(--space-half);
    padding: var(--space-d4) 0;
  }

  .loading-state,
  .empty-state {
    padding: var(--space-2) 0;
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-half);
  }

  .loading-state :global(.spin) {
    animation: spin 1s linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  /* Mobile Bar */
  .mobile-back-bar {
    display: none;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: var(--space-half);
    padding-bottom: var(--space-d4);
    border-bottom: var(--border);
  }

  .mobile-section-title {
    font-weight: 600;
    font-size: 0.85rem;
  }

  @media (max-width: 640px) {
    .settings-window {
      position: relative;
    }
    .settings-sidebar {
      width: 100%;
      border-right: none;
    }
    .settings-content {
      display: none;
    }
    .settings-window.mobile-detail .settings-sidebar {
      display: none;
    }
    .settings-window.mobile-detail .settings-content {
      display: block;
      padding: var(--space-half);
    }
    .mobile-back-bar {
      display: flex;
    }
    .stats-row {
      grid-template-columns: 1fr;
    }
  }
</style>
