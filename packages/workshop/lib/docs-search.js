/**
 * Search the Standard docs from inside the Workshop.
 *
 * Talks to the manual's own JSON API (`/api/search`, CORS-open, built for tools like
 * Raycast). The origin is stnd.build, where the framework's docs live; pass another to
 * point at a self-hosted copy.
 */

export const DOCS_ORIGIN = "https://stnd.build";

/** @returns {Promise<Array<{title: string, description: string, url: string, chapter: string}>>} */
export async function searchDocs(query, { origin = DOCS_ORIGIN, limit = 8, signal, fetcher = globalThis.fetch } = {}) {
  const q = String(query ?? "").trim();
  if (!q) return [];
  const response = await fetcher(`${origin}/api/search?q=${encodeURIComponent(q)}&limit=${limit}`, { signal });
  if (!response.ok) throw new Error(`Docs search failed (${response.status})`);
  const { results = [] } = await response.json();
  return results.map(({ title, description = "", url, chapter = "" }) => ({ title, description, url, chapter }));
}

/** The docs' own full-page search, for "more results". */
export const docsSearchUrl = (query, origin = DOCS_ORIGIN) => `${origin}/search?q=${encodeURIComponent(query)}`;
