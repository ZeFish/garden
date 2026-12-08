/**
 * The agent contract — what a module offers to AI agents, declared once.
 *
 * Every module that has something for agents registers a handler on the
 * `stnd:agents:register` logic hook. The handler is called with
 * `{ request, origin }` and returns a *provider*, an array of providers, or
 * nothing. Each output module reads the same providers its own way:
 * `@stnd/modules/llms` writes /llms.txt, `@stnd/modules/mcp` serves /api/mcp.
 * A new agent format tomorrow is one more reader of this list, never a
 * second declaration. See ./README.md.
 *
 *   {
 *     section?: string,   // group heading in llms.txt
 *     text?: string,      // a line under that heading
 *     order?: number,     // lower first (default 0), then registration order
 *     resources?: [{ title, description?, url?, uri?, mimeType?, read?: () => string | object }],
 *     tools?: [{ name, description, inputSchema?, call: (args) => string | object }],
 *   }
 *
 * A resource with a `url` is listed in llms.txt; one with `read` is readable
 * over MCP (its `uri` defaults to the absolute url). Tools go to MCP and are
 * named in llms.txt.
 */

export const AGENTS_HOOK = "stnd:agents:register";

/** Resolve a site-relative URL against the origin; absolute URLs pass through. */
export function absoluteUrl(url, origin) {
  if (!url || !origin) return url;
  try {
    return new URL(url, origin).href;
  } catch {
    return url;
  }
}

/**
 * Flatten hook results into providers, sorted by `order` then registration
 * order, with each resource's `uri` and `url` made absolute against `origin`.
 */
export function collectProviders(results, origin) {
  return (results || [])
    .flat(Infinity)
    .filter((p) => p && typeof p === "object")
    .map((provider, index) => ({ provider, index }))
    .sort((a, b) => (a.provider.order ?? 0) - (b.provider.order ?? 0) || a.index - b.index)
    .map(({ provider }) => ({
      ...provider,
      resources: (provider.resources || []).map((resource) => {
        const url = absoluteUrl(resource.url, origin);
        return { ...resource, url, uri: resource.uri || url, title: resource.title || resource.name };
      }),
      tools: provider.tools || [],
    }));
}
