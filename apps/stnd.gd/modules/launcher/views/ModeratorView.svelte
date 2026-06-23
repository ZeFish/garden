<script>
  import { onMount } from "svelte";
  import Icon from "@stnd/icon/Icon.svelte";
  import { userStore } from "@modules/core/models/User";
  import { actions } from "astro:actions";

  // Props
  let { close, back } = $props();

  // User session
  let user = $state(userStore.get());

  // Views: "dashboard" | "notes" | "users" | "activity"
  let currentTab = $state("dashboard");

  // Loading state
  let isLoading = $state(true);
  let isActionPending = $state(false);

  // Search and Pagination
  let searchQuery = $state("");
  let currentPage = $state(0);
  let itemsLimit = 15;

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
      showToast(e.message || "Failed to load stats", "error");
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
      showToast(e.message || "Failed to load notes", "error");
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
      showToast(e.message || "Failed to load users", "error");
    } finally {
      isLoading = false;
    }
  }

  // Load full activity log (simulated from user registrations + note creations)
  async function loadActivityLog() {
    isLoading = true;
    try {
      // 1. Fetch latest 25 users
      const usersRes = await actions.getModeratorUsers({ limit: 25, offset: 0 });
      // 2. Fetch latest 25 notes
      const notesRes = await actions.getModeratorNotes({ limit: 25, offset: 0 });

      if (usersRes.error) throw new Error(usersRes.error.message);
      if (notesRes.error) throw new Error(notesRes.error.message);

      const rawUsers = usersRes.data?.data?.users || [];
      const rawNotes = notesRes.data?.data?.notes || [];

      // Merge and sort
      const merged = [
        ...rawUsers.map((u) => ({
          type: "user",
          title: `User Registered: "${u.username || u.name}" (${u.email})`,
          timestamp: u.createdAt,
          user: u.username || "System",
          meta: `Tier: ${u.tier} | Role: ${u.role}`,
        })),
        ...rawNotes.map((n) => ({
          type: "note",
          title: `Note Created: "${n.title || "Untitled"}"`,
          timestamp: new Date(n.created_at).getTime(),
          user: n.username || "Anonymous",
          meta: `Visibility: ${n.visibility} | ID: ${n.nano_id}`,
        })),
      ];

      merged.sort((a, b) => b.timestamp - a.timestamp);
      activityLog = merged;
    } catch (e) {
      showToast(e.message || "Failed to load activity log", "error");
    } finally {
      isLoading = false;
    }
  }

  // Handle Tab changes
  function selectTab(tab) {
    currentTab = tab;
    searchQuery = "";
    currentPage = 0;
    
    if (tab === "dashboard") loadDashboard();
    else if (tab === "notes") loadNotes();
    else if (tab === "users") loadUsers();
    else if (tab === "activity") loadActivityLog();
  }

  // Handle Search submit
  function handleSearch(e) {
    e.preventDefault();
    currentPage = 0;
    if (currentTab === "notes") loadNotes();
    else if (currentTab === "users") loadUsers();
  }

  // Moderator actions implementation
  async function handleDeleteNote(noteId, title) {
    if (!confirm(`Are you sure you want to compost the note "${title}"? This will hide it from the garden immediately.`)) {
      return;
    }
    isActionPending = true;
    try {
      const { data, error } = await actions.deleteNoteModerator({ noteId });
      if (error) throw new Error(error.message);
      if (data?.success) {
        showToast(`Note "${title}" composted`, "success");
        loadNotes();
      }
    } catch (e) {
      showToast(e.message || "Failed to delete note", "error");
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
        showToast(`Updated tier for ${username} to ${tier}`, "success");
        loadUsers();
      }
    } catch (e) {
      showToast(e.message || "Failed to update tier", "error");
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
        showToast(`Updated role for ${username} to ${role}`, "success");
        loadUsers();
      }
    } catch (e) {
      showToast(e.message || "Failed to update role", "error");
    } finally {
      isActionPending = false;
    }
  }

  async function handleBanToggle(userId, username, isBanned) {
    let reason = "";
    if (!isBanned) {
      reason = prompt(`Enter ban reason for ${username}:`);
      if (reason === null) return; // cancelled
    } else {
      if (!confirm(`Are you sure you want to unban ${username}?`)) return;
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
        showToast(`${username} ${!isBanned ? "banned" : "unbanned"} successfully`, "success");
        loadUsers();
      }
    } catch (e) {
      showToast(e.message || "Action failed", "error");
    } finally {
      isActionPending = false;
    }
  }

  // Toast Helper
  function showToast(message, type = "info") {
    window.dispatchEvent(
      new CustomEvent("toast", {
        detail: { message, type },
      })
    );
  }

  // Init
  onMount(() => {
    loadDashboard();
  });
</script>

<div class="moderator-panel no-rhythm">
  <!-- Header Navbar -->
  <header class="moderator-header">
    <div class="flex items-center gap-half">
      <button class="ghost smaller" onclick={back} type="button" aria-label="Go Back">
        <Icon icon="ph:arrow-left" width="18" />
      </button>
      <h3 class="my-0">Moderation Oversight</h3>
    </div>
    <div class="tab-navbar">
      <button class="tab-btn {currentTab === 'dashboard' ? 'active' : ''}" onclick={() => selectTab('dashboard')}>
        Dashboard
      </button>
      <button class="tab-btn {currentTab === 'notes' ? 'active' : ''}" onclick={() => selectTab('notes')}>
        Notes
      </button>
      <button class="tab-btn {currentTab === 'users' ? 'active' : ''}" onclick={() => selectTab('users')}>
        Users
      </button>
      <button class="tab-btn {currentTab === 'activity' ? 'active' : ''}" onclick={() => selectTab('activity')}>
        Activity
      </button>
    </div>
  </header>

  <div class="moderator-content">
    {#if isLoading}
      <div class="flex items-center justify-center p-4 min-h-30">
        <p class="muted">Fetching records from edge...</p>
      </div>
    {:else}
      <!-- DASHBOARD TAB -->
      {#if currentTab === 'dashboard'}
        <div class="grid-row gap mb">
          <div class="card bg-surface-2 p text-center flex-1">
            <div class="title-xl bold">{stats.totalUsers}</div>
            <div class="small muted">Total Planters</div>
          </div>
          <div class="card bg-surface-2 p text-center flex-1">
            <div class="title-xl bold">{stats.totalNotes}</div>
            <div class="small muted">Total Notes</div>
          </div>
          <div class="card bg-surface-2 p text-center flex-1">
            <div class="title-xl bold">{stats.publicNotes}</div>
            <div class="small muted">Public Notes</div>
          </div>
        </div>

        <div class="grid-2 gap">
          <!-- Recent Activity Mini List -->
          <div class="card bg-surface">
            <h4 class="mb">Recent Activity Log</h4>
            {#if stats.recentActivity && stats.recentActivity.length > 0}
              <div class="activity-mini-list">
                {#each stats.recentActivity as activity}
                  <div class="activity-item border-bottom py-half">
                    <div class="small font-medium">{activity.action}</div>
                    <div class="micro muted mt-quarter">{activity.timestamp}</div>
                  </div>
                {/each}
              </div>
            {:else}
              <p class="muted small text-center py">No recent actions logged</p>
            {/if}
          </div>

          <!-- Shortcuts -->
          <div class="card bg-surface flex-col justify-between">
            <div>
              <h4 class="mb">Quick Operations</h4>
              <p class="muted small mb-2">Jump directly to specialized moderation panels.</p>
              <div class="flex-col gap-half">
                <button class="btn btn-secondary flex items-center justify-between" onclick={() => selectTab('notes')}>
                  <span>Review Published Notes</span>
                  <Icon icon="ph:caret-right" />
                </button>
                <button class="btn btn-secondary flex items-center justify-between" onclick={() => selectTab('users')}>
                  <span>Planters Directory</span>
                  <Icon icon="ph:caret-right" />
                </button>
                <button class="btn btn-secondary flex items-center justify-between" onclick={() => selectTab('activity')}>
                  <span>Full Activity History</span>
                  <Icon icon="ph:caret-right" />
                </button>
              </div>
            </div>
            <div class="muted small mt text-center">
              Signed in as <span class="accent">{user?.username || user?.email || "Admin"}</span> ({user?.role || "moderator"})
            </div>
          </div>
        </div>
      {/if}

      <!-- NOTES TAB -->
      {#if currentTab === 'notes'}
        <div class="table-controls mb">
          <form onsubmit={handleSearch} class="search-form">
            <input
              type="text"
              placeholder="Search by title or author username..."
              bind:value={searchQuery}
              class="input-search"
            />
            <button type="submit" class="btn">Search</button>
          </form>
        </div>

        {#if notesData.notes.length > 0}
          <div class="table-wrapper">
            <table class="moderator-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Author</th>
                  <th>Visibility</th>
                  <th class="text-right">Views</th>
                  <th>Created</th>
                  <th class="text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {#each notesData.notes as note}
                  <tr>
                    <td class="bold">{note.title || "Untitled"}</td>
                    <td class="muted">@{note.username || "anonymous"}</td>
                    <td>
                      <span class="badge badge-{note.visibility}">{note.visibility}</span>
                    </td>
                    <td class="text-right">{note.views || 0}</td>
                    <td class="small text-nowrap">{new Date(note.created_at).toLocaleDateString()}</td>
                    <td>
                      <div class="flex gap-half justify-center">
                        <a href="/@{note.username || 'anonymous'}/{note.slug}" target="_blank" class="btn btn-secondary smaller" title="View note in new tab">
                          View
                        </a>
                        <button class="btn btn-danger smaller" onclick={() => handleDeleteNote(note.nano_id, note.title)} disabled={isActionPending} type="button">
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>

          <!-- Pagination -->
          <div class="pagination flex items-center justify-between mt">
            <div class="small muted">Total notes: {notesData.total}</div>
            <div class="flex gap-half">
              <button class="btn btn-secondary smaller" onclick={() => { currentPage--; loadNotes(); }} disabled={currentPage === 0}>
                Prev
              </button>
              <span class="small py-quarter px font-medium">Page {currentPage + 1}</span>
              <button class="btn btn-secondary smaller" onclick={() => { currentPage++; loadNotes(); }} disabled={(currentPage + 1) * itemsLimit >= notesData.total}>
                Next
              </button>
            </div>
          </div>
        {:else}
          <p class="muted text-center py-4">No notes match the criteria</p>
        {/if}
      {/if}

      <!-- USERS TAB -->
      {#if currentTab === 'users'}
        <div class="table-controls mb">
          <form onsubmit={handleSearch} class="search-form">
            <input
              type="text"
              placeholder="Search by name, email, or username..."
              bind:value={searchQuery}
              class="input-search"
            />
            <button type="submit" class="btn">Search</button>
          </form>
        </div>

        {#if usersData.users.length > 0}
          <div class="table-wrapper">
            <table class="moderator-table">
              <thead>
                <tr>
                  <th>Planter</th>
                  <th>Email</th>
                  <th>Tier</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th class="text-center">Operations</th>
                </tr>
              </thead>
              <tbody>
                {#each usersData.users as u}
                  <tr>
                    <td>
                      <div class="bold">{u.name || "Unknown"}</div>
                      {#if u.username}
                        <div class="small muted">@{u.username}</div>
                      {/if}
                    </td>
                    <td class="small">{u.email}</td>
                    <td>
                      <select class="select-small" value={u.tier} onchange={(e) => handleTierChange(u.id, u.username || u.name, e.target.value)} disabled={isActionPending}>
                        <option value="anonymous">anonymous</option>
                        <option value="free">free</option>
                        <option value="paid">paid</option>
                      </select>
                    </td>
                    <td>
                      <select class="select-small" value={u.role} onchange={(e) => handleRoleChange(u.id, u.username || u.name, e.target.value)} disabled={user.role !== 'admin' || isActionPending}>
                        <option value="user">user</option>
                        <option value="moderator">moderator</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td>
                      {#if u.banned}
                        <span class="badge badge-private" title={u.banReason || "No reason given"}>Banned</span>
                      {:else}
                        <span class="badge badge-public">Active</span>
                      {/if}
                    </td>
                    <td>
                      <div class="flex justify-center">
                        <button class="btn {u.banned ? 'btn-secondary' : 'btn-danger'} smaller" onclick={() => handleBanToggle(u.id, u.username || u.name, u.banned)} disabled={isActionPending} type="button">
                          {u.banned ? "Unban" : "Ban"}
                        </button>
                      </div>
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>

          <!-- Pagination -->
          <div class="pagination flex items-center justify-between mt">
            <div class="small muted">Total users: {usersData.total}</div>
            <div class="flex gap-half">
              <button class="btn btn-secondary smaller" onclick={() => { currentPage--; loadUsers(); }} disabled={currentPage === 0}>
                Prev
              </button>
              <span class="small py-quarter px font-medium">Page {currentPage + 1}</span>
              <button class="btn btn-secondary smaller" onclick={() => { currentPage++; loadUsers(); }} disabled={(currentPage + 1) * itemsLimit >= usersData.total}>
                Next
              </button>
            </div>
          </div>
        {:else}
          <p class="muted text-center py-4">No users match the criteria</p>
        {/if}
      {/if}

      <!-- ACTIVITY LOG TAB -->
      {#if currentTab === 'activity'}
        <div class="card bg-surface p mb">
          <h4 class="mt-0 mb-half">Comprehensive Audit Timeline</h4>
          <p class="muted small my-0">Merged view of recent database publications and planter registrations.</p>
        </div>

        {#if activityLog.length > 0}
          <div class="activity-timeline">
            {#each activityLog as act}
              <div class="timeline-row border-bottom py">
                <div class="flex items-center justify-between mb-quarter">
                  <div class="flex items-center gap-half">
                    <span class="type-indicator type-{act.type}">
                      {act.type === 'note' ? '📝 Note' : '👤 User'}
                    </span>
                    <span class="font-medium">{act.title}</span>
                  </div>
                  <span class="micro muted">{new Date(act.timestamp).toLocaleString()}</span>
                </div>
                <div class="micro muted px-lg">
                  Actor: <span class="font-semibold">@{act.user}</span> | {act.meta}
                </div>
              </div>
            {/each}
          </div>
        {:else}
          <p class="muted text-center py-4">No activity events found</p>
        {/if}
      {/if}
    {/if}
  </div>
</div>

<style>
  .moderator-panel {
    display: flex;
    flex-direction: column;
    height: 100%;
    overflow: hidden;
  }

  .moderator-header {
    border-bottom: 1px solid var(--color-border);
    padding-bottom: var(--space-half);
    margin-bottom: var(--space);
  }

  .tab-navbar {
    display: flex;
    gap: var(--space-half);
    margin-top: var(--space-half);
    border-bottom: 1px solid var(--color-border);
  }

  .tab-btn {
    background: transparent;
    border: none;
    border-bottom: 2px solid transparent;
    padding: var(--space-half) var(--space);
    font-size: var(--scale-d1, 0.875rem);
    font-weight: 500;
    color: var(--color-ink-muted, #777);
    cursor: pointer;
    transition: all var(--transition, 0.2s);
  }

  .tab-btn:hover {
    color: var(--color-ink, #111);
  }

  .tab-btn.active {
    color: var(--color-signal, var(--color-accent));
    border-bottom-color: var(--color-signal, var(--color-accent));
  }

  .moderator-content {
    flex: 1;
    overflow-y: auto;
    padding-right: var(--space-half);
  }

  .activity-mini-list {
    max-height: 12rem;
    overflow-y: auto;
  }

  .table-controls {
    display: flex;
    justify-content: flex-end;
  }

  .search-form {
    display: flex;
    gap: var(--space-half);
    width: 100%;
    max-width: 24rem;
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

  .moderator-table {
    width: 100%;
    border-collapse: collapse;
    font-size: var(--scale-d1, 0.875rem);
    text-align: left;
  }

  .moderator-table th,
  .moderator-table td {
    padding: var(--space-half) var(--space);
    border-bottom: 1px solid var(--color-border);
  }

  .moderator-table th {
    background: var(--color-surface-2);
    font-weight: 600;
    color: var(--color-ink-muted);
  }

  .moderator-table tbody tr:hover {
    background: var(--color-surface-2);
  }

  .select-small {
    padding: var(--space-quarter);
    border: 1px solid var(--color-border);
    border-radius: var(--radius, 4px);
    background: var(--color-surface-2);
    color: inherit;
    font-size: var(--scale-d2, 0.75rem);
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

  .btn-danger {
    background: #e74c3c;
    color: white;
  }
  .btn-danger:hover {
    background: #c0392b;
  }

  .type-indicator {
    display: inline-block;
    padding: 2px 6px;
    border-radius: var(--radius, 4px);
    font-size: var(--scale-d2, 0.75rem);
    font-weight: 500;
  }
  .type-note {
    background: rgba(52, 152, 219, 0.1);
    color: #2980b9;
  }
  .type-user {
    background: rgba(155, 89, 182, 0.1);
    color: #8e44ad;
  }

  .activity-timeline {
    border: 1px solid var(--color-border);
    border-radius: var(--radius, 4px);
    background: var(--color-surface);
    padding: var(--space);
  }

  .px-lg {
    padding-left: var(--space-2);
  }
  
  .py-quarter {
    padding-top: var(--space-quarter);
    padding-bottom: var(--space-quarter);
  }
  
  .mt-quarter {
    margin-top: var(--space-quarter);
  }
</style>
