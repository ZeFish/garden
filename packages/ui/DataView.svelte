<script>
  /**
   * @component DataView
   * @description Multi-view data explorer (table, cards, list, board) built on top of
   * `DataTable.svelte` and Standard Framework primitives. One `rows` array, one `columns`
   * schema, and one `cell` snippet drive every view, alongside filter pills, quick search,
   * sorting, and optional `localStorage` view persistence.
   *
   * @property {object[]} [rows] - Dataset rows.
   * @property {Array<{ key: string, header?: string, sortable?: boolean, numeric?: boolean,
   *   primary?: boolean, accessor?: (row) => any, class?: string }>} [columns] - Column definitions.
   * @property {string | ((row, index) => any)} [rowKey] - Row identity key or function.
   * @property {Array<"table" | "cards" | "list" | "board">} [views] - Enabled views.
   * @property {"table" | "cards" | "list" | "board"} [view] - Active view (bindable).
   * @property {string} [viewStorageKey] - Optional localStorage key to remember active view.
   * @property {{ key: string | null, direction: "ascending" | "descending" | "none" }} [sort] - Sort state (bindable).
   * @property {Array<{ value: string, label: string, count?: number, color?: string, predicate?: (row) => boolean }>} [filters] - Optional filter pills.
   * @property {string} [activeFilter] - Active filter value (bindable, defaults to `"all"`).
   * @property {boolean} [searchable] - Show quick search input.
   * @property {string} [search] - Search query (bindable).
   * @property {string} [searchPlaceholder] - Search input placeholder.
   * @property {string[]} [searchKeys] - Row keys searched when `search` is non-empty.
   * @property {string | ((row) => string)} [groupBy] - Grouping key/accessor for the `board` view.
   * @property {Array<{ value: string, label: string, color?: string }>} [groups] - Ordered columns for `board` view.
   * @property {any} [selectedKey] - Highlighted row key.
   * @property {(row) => void} [onrowclick] - Called when a row/card/item is activated.
   * @property {string} [locale] - Locale for sorting.
   * @property {string} [caption] - Accessible caption passed to table view.
   * @property {Record<string, string>} [labels] - Localized UI labels.
   * @property {import('svelte').Snippet<[{ row, column, value }]>} [cell] - Shared cell renderer.
   * @property {import('svelte').Snippet<[{ column }]>} [header] - Table header renderer.
   * @property {import('svelte').Snippet<[{ row, columns }]>} [card] - Custom card renderer for `cards` / `board`.
   * @property {import('svelte').Snippet<[{ row, columns }]>} [listItem] - Custom row renderer for `list`.
   * @property {import('svelte').Snippet} [empty] - Rendered when no rows match.
   * @property {import('svelte').Snippet} [toolbar] - Extra controls placed at the end of the toolbar.
   */
  import DataTable from "./DataTable.svelte";
  import { sortRows } from "./sort.js";

  let {
    rows = [],
    columns = [],
    rowKey,
    views = ["table", "cards", "list"],
    view = $bindable("table"),
    viewStorageKey,
    sort = $bindable({ key: null, direction: "none" }),
    filters = [],
    activeFilter = $bindable("all"),
    searchable = false,
    search = $bindable(""),
    searchPlaceholder = "Rechercher...",
    searchKeys,
    groupBy,
    groups = [],
    selectedKey = null,
    onrowclick,
    locale,
    caption,
    labels = {},
    cell,
    header,
    card,
    listItem,
    empty,
    toolbar,
  } = $props();

  const text = $derived({
    table: "Tableau",
    cards: "Cartes",
    list: "Liste",
    board: "Kanban",
    viewLabel: "Mode d'affichage",
    filterLabel: "Filtres",
    sortLabel: "Tri",
    sortNone: "Ordre par défaut",
    empty: "Aucun élément.",
    ...labels,
  });

  // Restore saved view on mount when viewStorageKey is provided.
  let restored = $state(false);
  $effect(() => {
    if (restored || !viewStorageKey || typeof window === "undefined") return;
    restored = true;
    try {
      const saved = window.localStorage.getItem(viewStorageKey);
      if (saved && views.includes(saved)) {
        view = saved;
      }
    } catch {}
  });

  function selectView(nextView) {
    view = nextView;
    if (viewStorageKey && typeof window !== "undefined") {
      try {
        window.localStorage.setItem(viewStorageKey, nextView);
      } catch {}
    }
  }

  const identify = (row, index) => {
    const key =
      typeof rowKey === "function"
        ? rowKey(row, index)
        : rowKey
          ? row?.[rowKey]
          : index;
    return key ?? index;
  };

  const read = (row, col) => (col.accessor ? col.accessor(row) : row?.[col.key]);

  const primaryColumn = $derived(
    columns.find((c) => c.primary) ?? columns[0] ?? null,
  );
  const secondaryColumns = $derived(
    columns.filter((c) => c !== primaryColumn),
  );
  const sortableColumns = $derived(
    columns.filter((c) => c.sortable !== false),
  );

  const filteredRows = $derived.by(() => {
    let list = rows;

    if (filters.length > 0 && activeFilter && activeFilter !== "all") {
      const filterDef = filters.find((f) => f.value === activeFilter);
      if (filterDef?.predicate) {
        list = list.filter(filterDef.predicate);
      } else if (groupBy) {
        const readGroup =
          typeof groupBy === "function" ? groupBy : (r) => r?.[groupBy];
        list = list.filter((r) => String(readGroup(r) ?? "") === activeFilter);
      }
    }

    const q = search.trim().toLowerCase();
    if (q) {
      const keys =
        searchKeys && searchKeys.length > 0
          ? searchKeys
          : columns.map((c) => c.key);
      list = list.filter((row) =>
        keys.some((k) => {
          const val = row?.[k];
          return (
            val !== null &&
            val !== undefined &&
            String(val).toLowerCase().includes(q)
          );
        }),
      );
    }

    return list;
  });

  const activeSortColumn = $derived(columns.find((c) => c.key === sort.key));
  const processedRows = $derived(
    sortRows(filteredRows, {
      key: sort.key,
      direction: sort.direction,
      accessor: activeSortColumn?.accessor,
      locale,
    }),
  );

  const boardColumns = $derived.by(() => {
    const readGroup =
      typeof groupBy === "function"
        ? groupBy
        : groupBy
          ? (r) => r?.[groupBy]
          : () => "";

    if (groups.length > 0) {
      return groups.map((g) => ({
        ...g,
        items: processedRows.filter(
          (r) => String(readGroup(r) ?? "") === g.value,
        ),
      }));
    }

    const map = new Map();
    for (const row of processedRows) {
      const val = String(readGroup(row) ?? "");
      if (!map.has(val)) {
        map.set(val, { value: val, label: val || "—", items: [] });
      }
      map.get(val).items.push(row);
    }
    return [...map.values()];
  });

  function activateRow(event, row) {
    if (!onrowclick) return;
    if (event.type === "keydown" && event.key !== "Enter" && event.key !== " ") {
      return;
    }
    if (event.target.closest("a, button, input, select, textarea")) return;
    event.preventDefault();
    onrowclick(row);
  }

  function handleSortSelect(event) {
    const val = event.currentTarget.value;
    if (!val) {
      sort = { key: null, direction: "none" };
      return;
    }
    const [key, direction] = val.split(":");
    sort = { key, direction };
  }

  const sortSelectValue = $derived(
    sort.key && sort.direction !== "none" ? `${sort.key}:${sort.direction}` : "",
  );
</script>

<div class="dv-root">
  <div class="dv-bar no-rhythm">
    {#if searchable}
      <div class="dv-search">
        <input
          type="search"
          bind:value={search}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
        />
      </div>
    {/if}

    <div class="dv-controls">
      {#if view !== "table" && sortableColumns.length > 0}
        <select
          class="dv-sort"
          aria-label={text.sortLabel}
          value={sortSelectValue}
          onchange={handleSortSelect}
        >
          <option value="">{text.sortNone}</option>
          {#each sortableColumns as col (col.key)}
            <option value={`${col.key}:ascending`}>
              {col.header ?? col.key} (A → Z)
            </option>
            <option value={`${col.key}:descending`}>
              {col.header ?? col.key} (Z → A)
            </option>
          {/each}
        </select>
      {/if}

      {#if views.length > 1}
        <div class="btn-group" role="group" aria-label={text.viewLabel}>
          {#each views as v (v)}
            <button
              type="button"
              class="small"
              aria-pressed={view === v}
              onclick={() => selectView(v)}
            >
              {text[v] ?? v}
            </button>
          {/each}
        </div>
      {/if}

      {#if toolbar}
        {@render toolbar()}
      {/if}
    </div>
  </div>

  {#if filters.length > 0}
    <div class="dv-filters no-rhythm" role="group" aria-label={text.filterLabel}>
      {#each filters as f (f.value)}
        <button
          type="button"
          class="dv-pill outline small"
          aria-pressed={activeFilter === f.value}
          onclick={() => (activeFilter = f.value)}
        >
          {#if f.color}
            <span
              class="dv-dot"
              style={`--dot-color: var(${f.color})`}
              aria-hidden="true"
            ></span>
          {/if}
          <span>{f.label}</span>
          {#if f.count !== undefined}
            <span class="dv-pill-count">{f.count}</span>
          {/if}
        </button>
      {/each}
    </div>
  {/if}

  {#if view === "table"}
    <div class="dv-table-wrap">
      <DataTable
        rows={processedRows}
        {columns}
        {rowKey}
        bind:sort
        manualSort={true}
        {locale}
        {caption}
        {selectedKey}
        {onrowclick}
        {labels}
        {cell}
        {header}
        {empty}
      />
    </div>
  {:else if processedRows.length === 0 && view !== "board"}
    <div class="dv-empty">
      {#if empty}
        {@render empty()}
      {:else}
        <p class="spec">{text.empty}</p>
      {/if}
    </div>
  {:else if view === "cards"}
    <div class="dv-cards no-rhythm">
      {#each processedRows as row, index (identify(row, index))}
        {@const key = identify(row, index)}
        {#if card}
          {@render card({ row, columns })}
        {:else}
          <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
          <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
          <article
            class={["card", onrowclick && "clickable"]}
            data-selected={selectedKey !== null && selectedKey === key ? "" : undefined}
            tabindex={onrowclick ? 0 : undefined}
            onclick={onrowclick ? (e) => activateRow(e, row) : undefined}
            onkeydown={onrowclick ? (e) => activateRow(e, row) : undefined}
          >
            {#if primaryColumn}
              {@const value = read(row, primaryColumn)}
              <header>
                <h3>
                  {#if cell}
                    {@render cell({ row, column: primaryColumn, value })}
                  {:else}
                    {value ?? ""}
                  {/if}
                </h3>
              </header>
            {/if}
            <div>
              <dl class="dv-kv no-rhythm">
                {#each secondaryColumns as col (col.key)}
                  {@const value = read(row, col)}
                  <div class="dv-kv-row">
                    <dt class="spec">{col.header ?? col.key}</dt>
                    <dd>
                      {#if cell}
                        {@render cell({ row, column: col, value })}
                      {:else}
                        {value ?? "—"}
                      {/if}
                    </dd>
                  </div>
                {/each}
              </dl>
            </div>
          </article>
        {/if}
      {/each}
    </div>
  {:else if view === "list"}
    <ul class="dv-list no-rhythm">
      {#each processedRows as row, index (identify(row, index))}
        {@const key = identify(row, index)}
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
        <li
          class="dv-list-item"
          data-selected={selectedKey !== null && selectedKey === key ? "" : undefined}
          data-clickable={onrowclick ? "" : undefined}
          tabindex={onrowclick ? 0 : undefined}
          onclick={onrowclick ? (e) => activateRow(e, row) : undefined}
          onkeydown={onrowclick ? (e) => activateRow(e, row) : undefined}
        >
          {#if listItem}
            {@render listItem({ row, columns })}
          {:else}
            {#if primaryColumn}
              {@const value = read(row, primaryColumn)}
              <div class="dv-list-primary">
                {#if cell}
                  {@render cell({ row, column: primaryColumn, value })}
                {:else}
                  {value ?? ""}
                {/if}
              </div>
            {/if}
            <div class="dv-list-meta">
              {#each secondaryColumns as col (col.key)}
                {@const value = read(row, col)}
                <span class="dv-list-cell">
                  {#if cell}
                    {@render cell({ row, column: col, value })}
                  {:else}
                    {value ?? "—"}
                  {/if}
                </span>
              {/each}
            </div>
          {/if}
        </li>
      {/each}
    </ul>
  {:else if view === "board"}
    <div class="dv-board no-rhythm">
      {#each boardColumns as group (group.value)}
        <section class="dv-board-col" aria-label={group.label}>
          <header class="dv-board-head">
            {#if group.color}
              <span
                class="dv-dot"
                style={`--dot-color: var(${group.color})`}
                aria-hidden="true"
              ></span>
            {/if}
            <h3>{group.label}</h3>
            <span class="dv-pill-count">{group.items.length}</span>
          </header>

          <div class="dv-board-items">
            {#each group.items as row, index (identify(row, index))}
              {#if card}
                {@render card({ row, columns })}
              {:else}
                <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
                <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
                <article
                  class={["card", onrowclick && "clickable"]}
                  tabindex={onrowclick ? 0 : undefined}
                  onclick={onrowclick ? (e) => activateRow(e, row) : undefined}
                  onkeydown={onrowclick ? (e) => activateRow(e, row) : undefined}
                >
                  {#if primaryColumn}
                    {@const value = read(row, primaryColumn)}
                    <header>
                      <h4>
                        {#if cell}
                          {@render cell({ row, column: primaryColumn, value })}
                        {:else}
                          {value ?? ""}
                        {/if}
                      </h4>
                    </header>
                  {/if}
                  <div>
                    <dl class="dv-kv no-rhythm">
                      {#each secondaryColumns as col (col.key)}
                        {@const value = read(row, col)}
                        <div class="dv-kv-row">
                          <dt class="spec">{col.header ?? col.key}</dt>
                          <dd>
                            {#if cell}
                              {@render cell({ row, column: col, value })}
                            {:else}
                              {value ?? "—"}
                            {/if}
                          </dd>
                        </div>
                      {/each}
                    </dl>
                  </div>
                </article>
              {/if}
            {:else}
              <p class="dv-board-empty spec">—</p>
            {/each}
          </div>
        </section>
      {/each}
    </div>
  {/if}
</div>

<style>
  .dv-root {
    display: flex;
    flex-direction: column;
    gap: var(--space);
  }

  .dv-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-half);
  }

  .dv-search {
    flex: 1 1 14rem;
    max-width: 22rem;
  }

  .dv-search input {
    width: 100%;
    margin: 0;
  }

  .dv-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-half);
    margin-inline-start: auto;
  }

  .dv-sort {
    width: auto;
    margin: 0;
  }

  .dv-filters {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-d2);
  }

  .dv-pill {
    display: inline-flex;
    align-items: center;
    gap: var(--space-d4);
    border-radius: var(--radius);
  }

  .dv-pill[aria-pressed="true"] {
    background: var(--color-selected);
    border-color: var(--color-accent);
    color: var(--color-foreground);
  }

  .dv-dot {
    width: var(--space-half);
    height: var(--space-half);
    border-radius: 50%;
    background: var(--dot-color);
    flex-shrink: 0;
  }

  .dv-pill-count {
    font-family: var(--font-monospace);
    font-size: var(--scale-d3);
    font-variant-numeric: tabular-nums;
    color: var(--color-muted);
  }

  .dv-table-wrap {
    overflow-x: auto;
  }

  .dv-empty {
    padding: var(--space-2);
    text-align: center;
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
    background: var(--color-surface);
  }

  .dv-cards {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(18rem, 1fr));
    gap: var(--space);
  }

  .dv-kv {
    display: flex;
    flex-direction: column;
    gap: var(--space-d4);
    margin: 0;
  }

  .dv-kv-row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-half);
  }

  .dv-kv-row dt {
    margin: 0;
  }

  .dv-kv-row dd {
    margin: 0;
    text-align: end;
  }

  .dv-list {
    list-style: none;
    margin: 0;
    padding: 0;
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
    background: var(--color-surface);
    overflow: hidden;
  }

  .dv-list-item {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-half) var(--space);
    padding: var(--space-half) var(--space);
    border-bottom: 1px solid var(--color-border);
  }

  .dv-list-item:last-child {
    border-bottom: none;
  }

  .dv-list-item[data-clickable] {
    cursor: pointer;
  }

  .dv-list-item[data-clickable]:hover {
    background: var(--color-hover);
  }

  .dv-list-item[data-selected] {
    background: var(--color-selected);
  }

  .dv-list-primary {
    font-weight: var(--font-weight-bold);
    min-width: 12rem;
  }

  .dv-list-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-half) var(--space);
    color: var(--color-muted);
    font-size: var(--scale-d2);
  }

  .dv-board {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
    gap: var(--space);
    align-items: start;
  }

  .dv-board-col {
    display: flex;
    flex-direction: column;
    gap: var(--space-half);
    padding: var(--space-half);
    border-radius: var(--radius);
    background: var(--color-surface-sunken);
    border: 1px solid var(--color-border);
  }

  .dv-board-head {
    display: flex;
    align-items: center;
    gap: var(--space-d2);
    padding: var(--space-d4) var(--space-d2);
  }

  .dv-board-head h3 {
    margin: 0;
    font-size: var(--scale-d1);
    flex: 1;
  }

  .dv-board-items {
    display: flex;
    flex-direction: column;
    gap: var(--space-half);
  }

  .dv-board-empty {
    margin: 0;
    padding: var(--space-half);
    text-align: center;
  }
</style>
