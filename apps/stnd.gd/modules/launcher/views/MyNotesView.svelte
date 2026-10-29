<script>
  import { onMount } from "svelte";
  import Icon from "@stnd/icon/Icon.svelte";
  import Loader from "@stnd/icon/Loader.svelte";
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
    <nav>
      {#each visibilityFilters as filter (filter.id)}
        <button type="button"
          class="sidebar-item"
          data-active={currentVisibility === filter.id ? "" : undefined}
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
      <div class="user-profile-tile" data-active>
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
      <button type="button" class="ghost small" onclick={() => (mobileViewingDetail = false)}>
        <Icon icon="ph:arrow-left" class="mr-quarter" />
        <span>Filtres</span>
      </button>
      <span class="mobile-section-title">
        {visibilityFilters.find((f) => f.id === currentVisibility)?.label || "Mes Notes"}
      </span>
    </div>

    <!-- Active Filter Header -->
    <header>
      <div class="flex items-center justify-between">
        <div>
          <h3 class="my-0">{visibilityFilters.find((f) => f.id === currentVisibility)?.label}</h3>
          <p class="muted small my-quarter">
            {visibilityFilters.find((f) => f.id === currentVisibility)?.desc}
          </p>
        </div>
        <button
          class="accent small"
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
      <button type="submit" class="outline small">Rechercher</button>
    </form>

    {#if isLoading}
      <div class="loading-state">
        <Loader />
        <p class="muted small">Chargement de vos notes…</p>
      </div>
    {:else if notesData.notes.length > 0}
      <div class="section-title">Publications ({notesData.total})</div>
      <div class="settings-group">
        {#each notesData.notes as note}
          <div class="settings-row">
            <div class="row-label">
              <div class="flex items-center gap-half min-w-0 flex-wrap">
                <span class="note-type-icon" title={`Note ${note.visibility}`}>
                  <Icon icon={note.visibility === 'public' ? 'ph:globe' : note.visibility === 'private' ? 'ph:lock' : 'ph:eye-slash'} />
                </span>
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
                class="outline small icon"
                onclick={() => navigate(`/writer/${note.slug}`)}
                type="button"
                title="Éditer la note"
              >
                <Icon icon="ph:pencil-simple" />
              </button>

              <!-- View note in reader/garden -->
              <a
                href={`/@${currentUser?.username || 'user'}/${note.slug}`}
                target="_blank"
                class="btn outline small icon"
                title="Voir la note publiée"
              >
                <Icon icon="ph:arrow-square-out" />
              </a>

              <!-- Quick Visibility Toggle Button -->
              <button
                class="outline small icon"
                onclick={() => {
                  const next = note.visibility === 'public' ? 'unlisted' : note.visibility === 'unlisted' ? 'private' : 'public';
                  handleVisibilityChange(note.slug, next);
                }}
                disabled={isActionPending}
                type="button"
                title={`Visibilité : ${note.visibility} (Cliquer pour changer)`}
              >
                {#if note.visibility === 'public'}
                  <Icon icon="ph:globe" />
                {:else if note.visibility === 'private'}
                  <Icon icon="ph:lock" />
                {:else}
                  <Icon icon="ph:eye-slash" />
                {/if}
              </button>

              <!-- Delete Button -->
              <button
                class="destructive ghost small icon"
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
          class="accent small mt-half"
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
    font-family: var(--font-interface);
    padding: var(--space-half);
  }

  .settings-window :global(.stnd-icon) {
    color: var(--color-foreground);
  }

  /* ─── Left Sidebar ─── */
  .settings-sidebar {
    width: 245px;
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
