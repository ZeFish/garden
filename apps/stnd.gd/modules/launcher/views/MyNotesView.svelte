<script>
  import { onMount } from "svelte";
  import Icon from "@stnd/icon/Icon.svelte";
  import NoteActions from "@modules/core/ui/NoteActions.svelte";
  import { actions } from "astro:actions";

  // Props
  let { back } = $props();

  let isLoading = $state(true);
  let searchQuery = $state("");
  let currentPage = $state(0);
  const itemsLimit = 20;

  let notesData = $state({ notes: [], total: 0, hasMore: false });

  async function loadNotes() {
    isLoading = true;
    try {
      const { data, error } = await actions.listMyNotes({
        search: searchQuery,
        visibility: "all",
        limit: itemsLimit,
        offset: currentPage * itemsLimit,
      });
      if (error) throw new Error(error.message);
      if (data?.success) {
        notesData = data;
      }
    } catch (e) {
      window.toast?.(e.message || "Failed to load notes", "error");
    } finally {
      isLoading = false;
    }
  }

  function handleSearch(e) {
    e.preventDefault();
    currentPage = 0;
    loadNotes();
  }

  function handleDeleted() {
    // If this was the only note left on the page (and it's not page 1), step back a page.
    if (notesData.notes.length === 1 && currentPage > 0) {
      currentPage -= 1;
    }
    loadNotes();
  }

  function handleVisibilityChanged(slug, next) {
    notesData = {
      ...notesData,
      notes: notesData.notes.map((n) =>
        n.slug === slug ? { ...n, visibility: next } : n,
      ),
    };
  }

  onMount(() => {
    loadNotes();
  });
</script>

<div class="my-notes-panel no-rhythm">
  <header class="my-notes-header">
    <div class="flex items-center gap-half">
      <button class="ghost smaller" onclick={back} type="button" aria-label="Go Back">
        <Icon icon="ph:arrow-left" width="18" />
      </button>
      <h3 class="my-0">My Notes</h3>
    </div>

    <form onsubmit={handleSearch} class="search-form">
      <input
        type="text"
        placeholder="Search by title..."
        bind:value={searchQuery}
        class="input-search"
      />
      <button type="submit" class="btn">Search</button>
    </form>
  </header>

  <div class="my-notes-content">
    {#if isLoading}
      <div class="flex items-center justify-center p-4 min-h-30">
        <p class="muted">Fetching your notes…</p>
      </div>
    {:else if notesData.notes.length > 0}
      <div class="table-wrapper">
        <table class="my-notes-table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Visibility</th>
              <th>Created</th>
              <th class="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {#each notesData.notes as note}
              <tr>
                <td class="bold">{note.title || "Untitled"}</td>
                <td>
                  <span class="badge badge-{note.visibility}">{note.visibility}</span>
                </td>
                <td class="small text-nowrap">{new Date(note.created_at).toLocaleDateString()}</td>
                <td>
                  <div class="flex justify-center">
                    <NoteActions
                      slug={note.slug}
                      visibility={note.visibility}
                      editUrl={`/writer/${note.slug}`}
                      onDeleted={handleDeleted}
                      onVisibilityChanged={(v) => handleVisibilityChanged(note.slug, v)}
                    />
                  </div>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>

      <div class="pagination flex items-center justify-between mt">
        <div class="small muted">Total notes: {notesData.total}</div>
        <div class="flex gap-half">
          <button
            class="btn btn-secondary smaller"
            onclick={() => { currentPage--; loadNotes(); }}
            disabled={currentPage === 0}
          >
            Prev
          </button>
          <span class="small py-quarter px font-medium">Page {currentPage + 1}</span>
          <button
            class="btn btn-secondary smaller"
            onclick={() => { currentPage++; loadNotes(); }}
            disabled={!notesData.hasMore}
          >
            Next
          </button>
        </div>
      </div>
    {:else}
      <p class="muted text-center py-4">No notes match the criteria</p>
    {/if}
  </div>
</div>

<style>
  .my-notes-panel {
    display: flex;
    flex-direction: column;
    height: 100%;
    overflow: hidden;
  }

  .my-notes-header {
    border-bottom: 1px solid var(--color-border);
    padding-bottom: var(--space-half);
    margin-bottom: var(--space);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space);
    flex-wrap: wrap;
  }

  .my-notes-content {
    flex: 1;
    overflow-y: auto;
    padding-right: var(--space-half);
  }

  .search-form {
    display: flex;
    gap: var(--space-half);
    width: 100%;
    max-width: 20rem;
  }

  .input-search {
    flex: 1;
    padding: var(--space-half);
    border: 1px solid var(--color-border);
    border-radius: var(--radius, 4px);
    background: var(--color-surface-2);
    color: inherit;
  }

  .table-wrapper {
    overflow-x: auto;
    border: 1px solid var(--color-border);
    border-radius: var(--radius, 4px);
    background: var(--color-surface);
  }

  .my-notes-table {
    width: 100%;
    border-collapse: collapse;
    font-size: var(--scale-d1, 0.875rem);
    text-align: left;
  }

  .my-notes-table th,
  .my-notes-table td {
    padding: var(--space-half) var(--space);
    border-bottom: 1px solid var(--color-border);
  }

  .my-notes-table th {
    background: var(--color-surface-2);
    font-weight: 600;
    color: var(--color-ink-muted);
  }

  .my-notes-table tbody tr:hover {
    background: var(--color-surface-2);
  }

  .badge {
    display: inline-block;
    padding: var(--space-quarter) var(--space-half);
    border-radius: var(--radius, 4px);
    font-size: var(--scale-d2, 0.75rem);
    font-weight: 600;
    text-transform: uppercase;
  }

  .badge-public {
    background: rgba(46, 204, 113, 0.15);
    color: #27ae60;
  }

  .badge-private {
    background: rgba(231, 76, 60, 0.15);
    color: #c0392b;
  }

  .badge-unlisted {
    background: rgba(241, 196, 15, 0.15);
    color: #d35400;
  }

  .py-quarter {
    padding-top: var(--space-quarter);
    padding-bottom: var(--space-quarter);
  }
</style>
