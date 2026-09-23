<script>
  import { onMount } from "svelte";
  import Icon from "@stnd/icon/Icon.svelte";
  import { userStore } from "@modules/core/models/User";
  import { actions } from "astro:actions";
  import { navigate } from "astro:transitions/client";
  import { formatMarkdown } from "@modules/launcher/markdown.js";

  // Props
  let { back, setSize } = $props();

  let currentUser = $state(userStore.get());

  // Views & Filters
  let currentVisibility = $state("all");
  let mobileViewingDetail = $state(false);

  let isLoading = $state(true);
  let isActionPending = $state(false);
  let searchQuery = $state("");
  let currentPage = $state(0);
  const itemsLimit = 15;

  let notesData = $state({ notes: [], total: 0, hasMore: false });

  const visibilityFilters = [
    { id: "all", label: "Toutes mes notes", icon: "ph:files", desc: "Ensemble des écrits de votre jardin" },
    { id: "public", label: "Notes publiques", icon: "ph:globe", desc: "Visibles par tous et sur le réseau Mycelium" },
    { id: "unlisted", label: "Notes non listées", icon: "ph:link", desc: "Accessibles uniquement avec le lien direct" },
    { id: "private", label: "Notes privées", icon: "ph:lock", desc: "Brouillons et notes réservées à vous seul" },
  ];

  async function loadNotes() {
    isLoading = true;
    try {
      const { data, error } = await actions.listMyNotes({
        search: searchQuery || undefined,
        visibility: currentVisibility,
        limit: itemsLimit,
        offset: currentPage * itemsLimit,
      });
      if (error) throw new Error(error.message);
      if (data?.success) {
        notesData = data;
      }
    } catch (e) {
      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: e.message || "Erreur de chargement des notes", type: "error" }
      }));
    } finally {
      isLoading = false;
    }
  }

  function selectVisibility(visId) {
    currentVisibility = visId;
    searchQuery = "";
    currentPage = 0;
    mobileViewingDetail = true;
    loadNotes();
  }

  function handleSearch(e) {
    e.preventDefault();
    currentPage = 0;
    loadNotes();
  }

  async function handleVisibilityChange(slug, nextVisibility) {
    isActionPending = true;
    try {
      const { error } = await actions.updateNote({ slug, visibility: nextVisibility });
      if (error) throw new Error(error.message);

      notesData = {
        ...notesData,
        notes: notesData.notes.map((n) =>
          n.slug === slug ? { ...n, visibility: nextVisibility } : n
        ),
      };

      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: `Visibilité mise à jour : ${nextVisibility}`, type: "success" }
      }));
    } catch (e) {
      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: e.message || "Impossible de changer la visibilité", type: "error" }
      }));
    } finally {
      isActionPending = false;
    }
  }

  async function handleDeleteNote(slug, title) {
    if (!confirm(`Supprimer définitivement la note "${title}" ? Cette action est irréversible.`)) {
      return;
    }

    isActionPending = true;
    try {
      const { error } = await actions.deleteNote({ slug });
      if (error) throw new Error(error.message);

      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: `Note "${title}" supprimée.`, type: "success" }
      }));

      if (notesData.notes.length === 1 && currentPage > 0) {
        currentPage -= 1;
      }
      loadNotes();
    } catch (e) {
      window.dispatchEvent(new CustomEvent("toast", {
        detail: { message: e.message || "Échec de la suppression de la note", type: "error" }
      }));
    } finally {
      isActionPending = false;
    }
  }

  onMount(() => {
    setSize?.({ width: "large", height: "large" });
    const unsubscribe = userStore.subscribe((value) => {
      currentUser = value;
    });
    loadNotes();
    return unsubscribe;
  });
</script>

<div class="settings-window" class:mobile-detail={mobileViewingDetail}>
  <!-- Left Sidebar -->
  <aside class="settings-sidebar">
    <nav class="sidebar-nav">
      {#each visibilityFilters as filter (filter.id)}
        <button
          class="sidebar-item"
          class:active={currentVisibility === filter.id}
          onclick={() => selectVisibility(filter.id)}
        >
          <span class="tab-icon">
            <Icon icon={filter.icon} />
          </span>
          <div class="item-text">
            <span class="item-label">{filter.label}</span>
          </div>
          <Icon icon="ph:caret-right" class="chevron-icon" />
        </button>
      {/each}
    </nav>

    <!-- Sidebar Footer: Author Profile Tile -->
    <div class="sidebar-footer">
      <div class="user-profile-tile active">
        <div class="profile-avatar">
          {#if currentUser?.image}
            <img src={currentUser.image} alt={currentUser.username} />
          {:else}
            <Icon icon="ph:user" />
          {/if}
        </div>
        <div class="profile-info">
          <div class="profile-name ellipsis">{currentUser?.name || currentUser?.username || "Auteur"}</div>
          <div class="profile-meta ellipsis">@{currentUser?.username || "jardinier"}</div>
        </div>
        <div class="profile-badge-area">
          <span class="plan-pill {currentUser?.tier === 'paid' ? 'pro' : 'free'}">
            {currentUser?.tier === 'paid' ? 'PRO' : 'FREE'}
          </span>
        </div>
      </div>
    </div>
  </aside>

  <!-- Right Content Area -->
  <main class="settings-content rhythm">
    <!-- Mobile Back Bar -->
    <div class="mobile-back-bar">
      <button class="apple-btn ghost small" onclick={() => (mobileViewingDetail = false)}>
        <Icon icon="ph:arrow-left" class="mr-quarter" />
        <span>Filtres</span>
      </button>
      <span class="mobile-section-title">
        {visibilityFilters.find((f) => f.id === currentVisibility)?.label || "Mes Notes"}
      </span>
    </div>

    <!-- Active Filter Header -->
    <header class="content-header">
      <div class="flex items-center justify-between">
        <div>
          <h3 class="my-0">{visibilityFilters.find((f) => f.id === currentVisibility)?.label}</h3>
          <p class="muted small my-quarter">
            {visibilityFilters.find((f) => f.id === currentVisibility)?.desc}
          </p>
        </div>
        <button
          class="apple-btn primary small"
          onclick={() => navigate("/writer")}
          type="button"
          title="Créer une nouvelle note"
        >
          <Icon icon="ph:plus" />
          <span>Nouvelle note</span>
        </button>
      </div>
    </header>

    <!-- Search bar -->
    <form onsubmit={handleSearch} class="search-bar-row">
      <div class="search-input-wrap">
        <Icon icon="ph:magnifying-glass" class="search-icon" />
        <input
          type="text"
          placeholder="Rechercher dans vos notes par titre…"
          bind:value={searchQuery}
          class="apple-input search-input"
        />
        {#if searchQuery}
          <button
            class="clear-search-btn"
            onclick={() => { searchQuery = ""; currentPage = 0; loadNotes(); }}
            type="button"
            title="Effacer la recherche"
          >
            <Icon icon="ph:x" />
          </button>
        {/if}
      </div>
      <button type="submit" class="apple-btn outline small">Rechercher</button>
    </form>

    {#if isLoading}
      <div class="loading-state">
        <Icon icon="ph:spinner" class="spin" />
        <p class="muted small">Chargement de vos notes…</p>
      </div>
    {:else if notesData.notes.length > 0}
      <div class="section-title">Publications ({notesData.total})</div>
      <div class="settings-group">
        {#each notesData.notes as note}
          <div class="settings-row">
            <div class="row-label">
              <div class="flex items-center gap-half min-w-0 flex-wrap">
                <a
                  href={`/writer/${note.slug}`}
                  class="title note-link"
                  title="Ouvrir dans l'éditeur"
                >
                  {@html formatMarkdown(note.title || "Sans titre")}
                </a>
                <span class="plan-pill {note.visibility === 'public' ? 'pro' : 'free'}">
                  {note.visibility}
                </span>
              </div>
              <span class="subtitle">
                /{note.slug || ""} · {new Date(note.created_at).toLocaleDateString()}
              </span>
            </div>

            <div class="row-control flex items-center gap-quarter">
              <!-- Edit Button -->
              <button
                class="apple-btn outline small"
                onclick={() => navigate(`/writer/${note.slug}`)}
                type="button"
                title="Éditer la note"
              >
                <Icon icon="ph:pencil-simple" />
                <span>Éditer</span>
              </button>

              <!-- Quick Visibility Change -->
              <select
                class="apple-select small"
                value={note.visibility}
                onchange={(e) => handleVisibilityChange(note.slug, e.target.value)}
                disabled={isActionPending}
                title="Changer la visibilité"
              >
                <option value="public">Publique</option>
                <option value="unlisted">Non listée</option>
                <option value="private">Privée</option>
              </select>

              <!-- Delete Button -->
              <button
                class="apple-btn danger ghost small"
                onclick={() => handleDeleteNote(note.slug, note.title)}
                disabled={isActionPending}
                type="button"
                title="Supprimer la note"
              >
                <Icon icon="ph:trash" />
              </button>
            </div>
          </div>
        {/each}
      </div>

      <!-- Pagination Bar -->
      <div class="pagination-bar">
        <span class="small muted">Page {currentPage + 1} ({notesData.total} notes au total)</span>
        <div class="flex gap-quarter">
          <button
            class="apple-btn outline small"
            onclick={() => { currentPage--; loadNotes(); }}
            disabled={currentPage === 0 || isActionPending}
          >
            Précédent
          </button>
          <button
            class="apple-btn outline small"
            onclick={() => { currentPage++; loadNotes(); }}
            disabled={!notesData.hasMore || isActionPending}
          >
            Suivant
          </button>
        </div>
      </div>
    {:else}
      <div class="empty-state">
        <Icon icon="ph:notebook" width="28" height="28" style="opacity: 0.4;" />
        <p class="muted small my-quarter">Aucune note ne correspond aux critères sélectionnés.</p>
        <button
          class="apple-btn primary small mt-half"
          onclick={() => navigate("/writer")}
          type="button"
        >
          <Icon icon="ph:plant" />
          <span>Planter votre première note</span>
        </button>
      </div>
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
    font-family: var(--font-interface, sans-serif);
    padding: var(--space-half);
  }

  .settings-window :global(.stnd-icon) {
    color: var(--color-foreground);
  }

  /* ─── Left Sidebar ─── */
  .settings-sidebar {
    width: 230px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    border-right: var(--border);
    padding-right: var(--space-half);
  }

  .sidebar-nav {
    flex: 1;
    overflow-y: auto;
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
    font-size: var(--size-xs);
    cursor: pointer;
    text-align: left;
    transition: background 0.15s ease;
  }

  .sidebar-item:hover {
    background: var(--color-surface-higher);
  }

  .sidebar-item.active {
    background: var(--color-surface);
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

  .user-profile-tile.active {
    background: var(--color-surface-high);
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
    background: rgba(34, 197, 94, 0.18);
    color: #16a34a;
  }

  .plan-pill.free {
    background: rgba(156, 163, 175, 0.2);
    color: var(--color-muted);
  }

  /* ─── Right Content Panel ─── */
  .settings-content {
    flex: 1;
    overflow-y: auto;
    padding: var(--space);
    padding-right: var(--space-half);
  }

  .content-header {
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

  /* Inset Grouped Cards */
  .settings-group {
    background: var(--color-surface-low, rgba(0, 0, 0, 0.02));
    border: 1px solid var(--color-border);
    border-radius: 10px;
    overflow: hidden;
  }

  .settings-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.7rem 0.9rem;
    min-height: 44px;
    background: transparent;
    border: none;
    width: 100%;
    text-align: left;
    color: inherit;
  }

  .settings-row + .settings-row {
    border-top: 1px solid color-mix(in oklch, var(--color-border) 40%, transparent);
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
    text-decoration: none;
    word-break: break-word;
    overflow-wrap: anywhere;
  }

  .note-link:hover {
    color: var(--color-accent);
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

  /* Inline media badge for Markdown converted images */
  :global(.inline-media-badge) {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 2px 7px 2px 3px;
    background: var(--color-surface-high, rgba(0, 0, 0, 0.05));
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
    background: var(--color-surface-low, rgba(0, 0, 0, 0.05));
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

  /* Buttons & Inputs */
  .apple-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    padding: 0.4rem 0.8rem;
    border-radius: 6px;
    font-size: 0.8rem;
    font-weight: 500;
    cursor: pointer;
    border: 1px solid transparent;
    transition: all 0.15s ease;
    text-decoration: none;
  }

  .apple-btn.small {
    padding: 0.25rem 0.6rem;
    font-size: 0.75rem;
  }

  .apple-btn.primary {
    background: var(--color-accent, #007aff);
    color: #ffffff;
  }

  .apple-btn.primary:hover:not(:disabled) {
    opacity: 0.92;
  }

  .apple-btn.outline {
    background: transparent;
    border-color: var(--color-border);
    color: var(--color-foreground);
  }

  .apple-btn.outline:hover:not(:disabled) {
    background: var(--color-surface-high);
  }

  .apple-btn.ghost {
    background: transparent;
    color: var(--color-foreground);
  }

  .apple-btn.ghost:hover:not(:disabled) {
    background: var(--color-surface-high);
  }

  .apple-btn.danger.ghost {
    background: transparent;
    color: #ef4444;
  }

  .apple-btn.danger.ghost:hover:not(:disabled) {
    background: rgba(239, 68, 68, 0.1);
  }

  .apple-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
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
    padding: var(--space-quarter) 0;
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
    padding-bottom: var(--space-quarter);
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
  }
</style>
