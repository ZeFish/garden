<script>
  /**
   * @component DataTable
   * @description A table with sortable column headers. Click (or Enter/Space) on a header to cycle ascending,
   * descending, then original order. The markup is a plain `<table>` styled by `@stnd/styles`,
   * and the sort state is exposed through `aria-sort`. With `manualSort` the parent orders
   * `rows` itself (paginated or server-side lists, where sorting only the visible page would be
   * wrong) and the component only owns the `sort` state.
   *
   * @property {object[]} [rows] - The data, one object per row.
   * @property {Array<{ key: string, header?: string, sortable?: boolean, numeric?: boolean,
   *   accessor?: (row) => any, class?: string }>} [columns] - The columns. A column is sortable
   *   unless `sortable` is false.
   * @property {string | ((row) => any)} [rowKey] - A field name, or a function, that identifies
   *   a row. Defaults to the row index.
   * @property {{ key: string | null, direction: "ascending" | "descending" | "none" }} [sort] -
   *   The sort state. Bindable.
   * @property {string} [locale] - Locale used to compare text.
   * @property {string} [caption] - Accessible caption of the table.
   * @property {any} [selectedKey] - The `rowKey` of the selected row, marked `data-selected`.
   * @property {(row) => void} [onrowclick] - Called when a row is clicked.
   * @property {{ ascending?: string, descending?: string, none?: string }} [labels] - The words
   *   spoken for the sort state, for another language.
   * @property {boolean} [manualSort] - The parent sorts `rows`; the component only holds `sort`
   *   and the `aria-sort` markup.
   * @property {string} [class] - Classes on the table. Defaults to "striped".
   * @property {import('svelte').Snippet<[{ row, column, value }]>} [cell] - Overrides how a cell
   *   renders. Without it the cell shows `row[column.key]`.
   * @property {import('svelte').Snippet<[{ column }]>} [header] - Overrides how a header
   *   renders.
   * @property {import('svelte').Snippet} [empty] - Rendered in a full-width row when there are
   *   no rows.
   *
   * @example svelte
   * <DataTable {rows} columns={[{ key: "name", header: "Name" }, { key: "size", header: "Size", numeric: true }]} rowKey="id" />
   */
  import { nextDirection, sortRows } from "./sort.js";

  /**
   * Table with sortable column headers. Click (or Enter/Space) on a header
   * cycles ascending → descending → original order. Markup is a plain
   * `<table>` styled by `@stnd/styles`; sort state is exposed through `aria-sort`.
   *
   * columns: [{ key, header, sortable = true, numeric = false, accessor?, class? }]
   * Snippets: `cell({ row, column, value })` and `header({ column })` override
   * the defaults; without `cell`, the cell shows `row[column.key]`. `empty`
   * renders a full-width row when there are no rows.
   *
   * `manualSort`: the parent orders `rows` itself (paginated or server-side
   * lists, where sorting only the visible page would be wrong). The component
   * then only owns the `sort` state (bind it) and the `aria-sort` markup.
   */
  let {
    rows = [],
    columns = [],
    rowKey,
    sort = $bindable({ key: null, direction: "none" }),
    locale,
    caption,
    selectedKey = null,
    onrowclick,
    labels = {},
    manualSort = false,
    class: className = "striped",
    cell,
    header,
    empty,
  } = $props();

  const text = $derived({
    ascending: "sorted ascending",
    descending: "sorted descending",
    none: "original order",
    ...labels,
  });

  const column = $derived(columns.find((c) => c.key === sort.key));
  const sorted = $derived(
    manualSort ? rows : sortRows(rows, { key: sort.key, direction: sort.direction, accessor: column?.accessor, locale }),
  );
  const status = $derived(
    column && sort.direction !== "none" ? `${column.label ?? column.header ?? column.key}, ${text[sort.direction]}` : "",
  );

  const identify = (row, index) => {
    const key = typeof rowKey === "function" ? rowKey(row, index) : rowKey ? row?.[rowKey] : index;
    return key ?? index;
  };
  const read = (row, col) => (col.accessor ? col.accessor(row) : row?.[col.key]);
  const isSortable = (col) => col.sortable !== false;
  const ariaSort = (col) => (isSortable(col) ? (sort.key === col.key ? sort.direction : "none") : undefined);

  function toggle(col) {
    const direction = nextDirection(sort.key === col.key ? sort.direction : "none");
    sort = { key: direction === "none" ? null : col.key, direction };
  }

  function activate(event, row) {
    if (event.type === "keydown" && event.key !== "Enter" && event.key !== " ") return;
    // Controls inside a row (links, buttons, inputs) keep their own behaviour.
    if (event.target.closest("a, button, input, select, textarea") ) return;
    event.preventDefault();
    onrowclick?.(row);
  }
</script>

<table class={className}>
  {#if caption}<caption>{caption}</caption>{/if}
  <thead>
    <tr>
      {#each columns as col (col.key)}
        <th class={[col.numeric && "numeric", col.key && `col-${col.key}`, col.class]} aria-sort={ariaSort(col)}>
          {#if isSortable(col)}
            <button type="button" class="sort" onclick={() => toggle(col)}>
              {#if header}{@render header({ column: col })}{:else}{col.header ?? col.key}{/if}
            </button>
          {:else if header}{@render header({ column: col })}{:else}{col.header ?? col.key}{/if}
        </th>
      {/each}
    </tr>
  </thead>
  <tbody>
    {#each sorted as row, index (identify(row, index))}
      {@const key = identify(row, index)}
      <tr
        data-selected={selectedKey !== null && selectedKey === key ? "" : undefined}
        tabindex={onrowclick ? 0 : undefined}
        onclick={onrowclick ? (event) => activate(event, row) : undefined}
        onkeydown={onrowclick ? (event) => activate(event, row) : undefined}
      >
        {#each columns as col (col.key)}
          {@const value = read(row, col)}
          <td class={[col.numeric && "numeric", col.key && `col-${col.key}`, col.class]}>
            {#if cell}{@render cell({ row, column: col, value })}{:else}{value ?? ""}{/if}
          </td>
        {/each}
      </tr>
    {:else}
      {#if empty}
        <tr><td colspan={columns.length}>{@render empty()}</td></tr>
      {/if}
    {/each}
  </tbody>
</table>

<span class="visually-hidden" aria-live="polite">{status}</span>
