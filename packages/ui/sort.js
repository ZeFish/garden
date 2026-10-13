/**
 * Column sorting for tables. Pure functions, no framework: `DataTable.svelte`
 * drives them, but they work on any array of rows.
 */

const collators = new Map();

function collatorFor(locale) {
  const key = locale ?? "";
  if (!collators.has(key)) {
    collators.set(key, new Intl.Collator(locale || undefined, { numeric: true, sensitivity: "base" }));
  }
  return collators.get(key);
}

/** Missing values sort last in both directions, so a blank never tops a column. */
export function isEmpty(value) {
  return value === null || value === undefined || value === "" || (typeof value === "number" && Number.isNaN(value));
}

/** Ascending comparison of two non-empty values. */
export function compare(a, b, { locale } = {}) {
  if (a instanceof Date) a = a.getTime();
  if (b instanceof Date) b = b.getTime();
  if (typeof a === "boolean") a = Number(a);
  if (typeof b === "boolean") b = Number(b);
  if (typeof a === "number" && typeof b === "number") return a - b;
  return collatorFor(locale).compare(String(a), String(b));
}

/** `none → ascending → descending → none` (a third click restores the original order). */
export function nextDirection(current) {
  if (current === "ascending") return "descending";
  if (current === "descending") return "none";
  return "ascending";
}

/**
 * Returns a sorted copy; the input is never mutated. With `direction: "none"`
 * (or no key) the original order is kept. Ties keep their original order.
 */
export function sortRows(rows, { key, direction = "none", accessor, locale } = {}) {
  if (!key || direction === "none") return rows.slice();
  const read = accessor ?? ((row) => row?.[key]);
  const sign = direction === "descending" ? -1 : 1;
  return rows
    .map((row, index) => ({ row, index, value: read(row) }))
    .sort((x, y) => {
      const xe = isEmpty(x.value), ye = isEmpty(y.value);
      if (xe || ye) return xe === ye ? x.index - y.index : xe ? 1 : -1;
      return sign * compare(x.value, y.value, { locale }) || x.index - y.index;
    })
    .map((entry) => entry.row);
}
