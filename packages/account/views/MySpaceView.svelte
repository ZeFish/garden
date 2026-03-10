<script>
  import Icon from "@stnd/icon/Icon.svelte";
  import Avatar from "../ui/Avatar.svelte";
  import { userStore } from "../models/User";

  let { close } = $props();

  let items = $state([]);
  let loading = $state(true);
  let error = $state(null);

  // Get current user from store
  let currentUser = $derived($userStore);

  // Fetch and filter search index on mount
  async function loadContent() {
    try {
      const res = await fetch("/search-index.json");
      if (!res.ok) throw new Error("Failed to fetch search index");

      const allItems = await res.json();

      // Filter by access_rights keys
      const userAccess = currentUser?.access_rights || {};
      const accessSlugs = new Set(Object.keys(userAccess));

      const filtered = allItems.filter((item) => {
        // Extract slug from URL (e.g. "/apps/conjugaisons-voyage" → "conjugaisons-voyage")
        const slug = item.url?.split("/").pop();
        return slug && accessSlugs.has(slug);
      });

      items = filtered;
    } catch (err) {
      console.error("Error loading my-space content:", err);
      error = err instanceof Error ? err.message : "Unknown error";
    } finally {
      loading = false;
    }
  }

  // Load on mount
  $effect(() => {
    if (currentUser?.access_rights) {
      loadContent();
    }
  });

  // Group by type
  let grouped = $derived.by(() => {
    const map = {};
    items.forEach((item) => {
      if (!map[item.type]) map[item.type] = [];
      map[item.type].push(item);
    });
    return map;
  });

  // Type labels
  const typeLabels = {
    story: "Histoires",
    activity: "Activités",
    ressource: "Ressources",
    chronique: "Articles",
  };
</script>

<div class="my-space">
  {#if !currentUser?.isAuthenticated}
    <div class="empty-state">
      <Icon icon="lock" />
      <p>Connectez-vous pour accéder à votre contenu.</p>
    </div>
  {:else if loading}
    <div class="loading">
      <p>Chargement...</p>
    </div>
  {:else if error}
    <div class="error">
      <Icon icon="alert" />
      <p>Erreur: {error}</p>
    </div>
  {:else}
    <!-- User greeting -->
    <div class="user-header">
      <Avatar
        src={currentUser?.image}
        name={currentUser?.name}
        email={currentUser?.email}
        size="2.5rem"
      />
      <div class="user-greeting">
        <h2>Bienvenue, {currentUser?.name || "utilisateur"} !</h2>
        {#if currentUser?.role === "admin"}
          <span class="admin-badge">Accès complet</span>
        {/if}
      </div>
    </div>

    {#if items.length === 0}
      <div class="empty-state">
        <Icon icon="box-open" />
        <p>Aucun contenu pour l'instant.</p>
      </div>
    {:else}
      <!-- Content grouped by type -->
      {#each Object.entries(grouped) as [type, typeItems]}
        {#if typeItems.length > 0}
          <div class="content-group">
            <h3 class="group-title">{typeLabels[type] || type}</h3>
            <div class="content-grid">
              {#each typeItems as item (item.id)}
                <a
                  href={item.url}
                  class="content-card"
                  onclick={(e) => {
                    e.preventDefault();
                    close();
                    // Let the link navigate after close
                    window.location.href = item.url;
                  }}
                >
                  <div class="card-icon">
                    {#if item.icon}
                      <Icon icon={item.icon} />
                    {:else}
                      <Icon icon="note" />
                    {/if}
                  </div>
                  <div class="card-body">
                    <h4>{item.title}</h4>
                    {#if item.desc}
                      <p class="description">{item.desc}</p>
                    {/if}
                  </div>
                  <button class="open-btn" title="Ouvrir">
                    <Icon icon="arrow-right-line" />
                  </button>
                </a>
              {/each}
            </div>
          </div>
        {/if}
      {/each}
    {/if}
  {/if}
</div>

<style>
  .my-space {
    display: flex;
    flex-direction: column;
    gap: var(--space);
    padding: var(--space);
    min-height: 100%;
  }

  .user-header {
    display: flex;
    align-items: center;
    gap: var(--space);
    padding: var(--space);
    background: var(--color-surface);
    border-radius: var(--radius);
    margin-bottom: var(--space);
  }

  .user-greeting {
    flex: 1;
  }

  .user-greeting h2 {
    margin: 0;
    font-size: var(--size-md);
    color: var(--color-foreground);
  }

  .admin-badge {
    display: inline-block;
    margin-top: var(--space-d4);
    padding: 0.25rem 0.75rem;
    background: var(--color-accent);
    color: var(--color-surface);
    border-radius: var(--radius);
    font-size: var(--size-xs);
    font-weight: 600;
  }

  .content-group {
    margin-bottom: var(--space-2);
  }

  .group-title {
    margin: 0 0 var(--space) 0;
    font-size: var(--size-sm);
    color: var(--color-muted);
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  .content-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: var(--space);
  }

  .content-card {
    display: flex;
    flex-direction: column;
    padding: var(--space);
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
    text-decoration: none;
    cursor: pointer;
    transition: all var(--transition-fast);
    position: relative;
  }

  .content-card:hover {
    border-color: var(--color-accent);
    background: var(--color-surface-highest);
    box-shadow: var(--shadow);
  }

  .card-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2.5rem;
    height: 2.5rem;
    margin-bottom: var(--space-d2);
    border-radius: var(--radius);
    background: var(--color-surface-highest);
    color: var(--color-accent);
    flex-shrink: 0;
  }

  .card-body {
    flex: 1;
    margin-bottom: var(--space-d2);
  }

  .content-card h4 {
    margin: 0 0 var(--space-d4) 0;
    font-size: var(--size-sm);
    color: var(--color-foreground);
    font-weight: 600;
    line-height: 1.3;
  }

  .description {
    margin: 0;
    font-size: var(--size-xs);
    color: var(--color-subtle);
    overflow: hidden;
    text-overflow: ellipsis;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }

  .open-btn {
    position: absolute;
    top: var(--space-d2);
    right: var(--space-d2);
    width: 1.75rem;
    height: 1.75rem;
    display: flex;
    align-items: center;
    justify-content: center;
    background: transparent;
    border: none;
    cursor: pointer;
    color: var(--color-muted);
    border-radius: var(--radius);
    transition: all var(--transition-fast);
  }

  .content-card:hover .open-btn {
    background: var(--color-accent);
    color: var(--color-surface);
  }

  .empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--space);
    padding: var(--space-2) var(--space);
    min-height: 10rem;
    text-align: center;
    color: var(--color-muted);
  }

  .empty-state :global(svg) {
    width: 3rem;
    height: 3rem;
    opacity: 0.3;
  }

  .loading {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 10rem;
    color: var(--color-muted);
  }

  .error {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-d2);
    padding: var(--space);
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
    color: var(--color-foreground);
    text-align: center;
  }

  .error :global(svg) {
    color: #dc2626;
  }

  @media (max-width: 640px) {
    .content-grid {
      grid-template-columns: 1fr;
    }

    .user-header {
      flex-direction: column;
      text-align: center;
    }
  }
</style>
