/**
 * The backlinks a visitor may see: the first entry of each URL, and none that is private.
 *
 * @param {Array<{ url: string, title?: string, data?: { visibility?: string } }>} [backlinks]
 */
export function publicBacklinks(backlinks = []) {
  const seen = new Set();
  return backlinks.filter((entry) => {
    if (seen.has(entry.url)) return false;
    seen.add(entry.url);
    return entry?.data?.visibility !== "private";
  });
}
