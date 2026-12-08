import Author from "@modules/core/models/Author";
import { Note } from "@modules/core/models/Note";
import type Root from "@modules/core/models/Root";
import { isPublishLive } from "@modules/core/models/publish";
import {
  extractMarkdownLinks,
  extractWikiLinks,
} from "@modules/core/models/note/links";
import { getOfficialGuideDocs, type GuideDoc } from "./guide-docs";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Session-Id",
};

const TOOLS = [
  {
    name: "list_notes",
    description:
      "List public live notes in this Standard Garden with metadata (slug, title, description, tags, theme, url).",
    inputSchema: {
      type: "object",
      properties: {
        tag: {
          type: "string",
          description: "Optional tag filter (case-insensitive).",
        },
        limit: {
          type: "integer",
          description: "Maximum number of notes to return (default 50, max 100).",
          minimum: 1,
          maximum: 100,
        },
      },
    },
  },
  {
    name: "search_notes",
    description:
      "Search public live notes in this Standard Garden by keyword across title, description, tags, slug, and content.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Search keyword or phrase.",
        },
        limit: {
          type: "integer",
          description: "Maximum number of results (default 20, max 50).",
          minimum: 1,
          maximum: 50,
        },
      },
      required: ["query"],
    },
  },
  {
    name: "read_note",
    description:
      "Read a single public live note by slug, returning its markdown content and frontmatter metadata.",
    inputSchema: {
      type: "object",
      properties: {
        slug: {
          type: "string",
          description: "The note slug (without leading slash or @username).",
        },
      },
      required: ["slug"],
    },
  },
  {
    name: "list_links",
    description:
      "List incoming backlinks and outgoing links for a public live note by slug.",
    inputSchema: {
      type: "object",
      properties: {
        slug: {
          type: "string",
          description: "The note slug to inspect links for.",
        },
      },
      required: ["slug"],
    },
  },
] as const;

function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

function jsonRpcResult(id: string | number | null, result: unknown): Response {
  return jsonResponse({ jsonrpc: "2.0", id, result });
}

function jsonRpcError(
  id: string | number | null,
  code: number,
  message: string,
  status = 200,
): Response {
  return jsonResponse({ jsonrpc: "2.0", id, error: { code, message } }, status);
}

/**
 * Resolve the target garden Author from either a custom-domain Root or an explicit username.
 */
export async function resolveGardenAuthor(
  root: Root | undefined,
  username?: string,
): Promise<Author | null> {
  if (!root) return null;
  if (username) {
    return Author.findByUsername(root, username);
  }
  if (root.garden?.isPersonal && root.author) {
    return root.author;
  }
  return null;
}

function gardenBaseUrl(requestUrl: URL, author: Author): string {
  const customDomain = author.raw.custom_domain;
  if (customDomain && author.raw.custom_domain_verified) {
    return `https://${customDomain}`;
  }
  return `${requestUrl.origin}/@${author.raw.username}`;
}

function noteUrl(baseUrl: string, slug: string): string {
  const clean = String(slug || "").replace(/^\/+/, "");
  return clean ? `${baseUrl}/${clean}` : baseUrl;
}

function isReadablePublicNote(note: Note | null): note is Note {
  if (!note) return false;
  if (note.raw.visibility !== "public") return false;
  if (note.isPasswordProtected) return false;
  return isPublishLive(note.raw.frontmatter?.publish ?? note.raw.publish);
}

function parseTags(note: Note): string[] {
  const rawTags = note.raw.frontmatter?.tags ?? note.raw.tags;
  if (Array.isArray(rawTags)) return rawTags.map((t) => String(t).trim()).filter(Boolean);
  if (typeof rawTags === "string") {
    return rawTags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return [];
}

function summarizeNote(note: Note, baseUrl: string) {
  return {
    slug: note.raw.slug,
    title: note.raw.title || note.raw.slug,
    description: note.raw.frontmatter?.description || note.raw.description || null,
    theme: note.raw.frontmatter?.theme || note.raw.theme || null,
    tags: parseTags(note),
    updatedAt: note.raw.updated_at || null,
    url: noteUrl(baseUrl, note.raw.slug),
  };
}

async function loadPublicAuthorNotes(
  root: Root,
  author: Author,
  limit = 100,
): Promise<Note[]> {
  const notes = await Author.getPublicNotes(root, author.raw.id, limit);
  return notes.filter((n) => isReadablePublicNote(n));
}

async function loadPublicNoteBySlug(
  root: Root,
  author: Author,
  rawSlug: string,
): Promise<Note | null> {
  const slug = String(rawSlug || "").trim().replace(/^\/+/, "");
  if (!slug) return null;
  const note = await Note.load(root, `@${author.raw.username}/${slug}`, {
    incrementViews: false,
    checkPermissions: false,
    applyThemeDefaults: false,
  });
  return isReadablePublicNote(note) ? note : null;
}

async function executeTool(
  name: string,
  args: Record<string, unknown>,
  root: Root,
  author: Author,
  baseUrl: string,
): Promise<{ content: Array<{ type: "text"; text: string }>; isError?: boolean }> {
  const textResult = (data: unknown, isError = false) => ({
    content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
    ...(isError ? { isError: true } : {}),
  });

  if (name === "list_notes") {
    const limit = Math.min(Math.max(Number(args.limit) || 50, 1), 100);
    const tagFilter = typeof args.tag === "string" ? args.tag.trim().toLowerCase() : "";
    let notes = await loadPublicAuthorNotes(root, author, 100);
    if (tagFilter) {
      notes = notes.filter((n) =>
        parseTags(n).some((t) => t.toLowerCase() === tagFilter),
      );
    }
    const items = notes.slice(0, limit).map((n) => summarizeNote(n, baseUrl));
    return textResult({ garden: `@${author.raw.username}`, count: items.length, notes: items });
  }

  if (name === "search_notes") {
    const query = typeof args.query === "string" ? args.query.trim().toLowerCase() : "";
    if (!query) return textResult({ error: "Missing required parameter: query" }, true);
    const limit = Math.min(Math.max(Number(args.limit) || 20, 1), 50);
    const notes = await loadPublicAuthorNotes(root, author, 100);
    const matches = notes
      .filter((n) => {
        const haystack = [
          n.raw.slug,
          n.raw.title,
          n.raw.frontmatter?.description,
          n.raw.description,
          parseTags(n).join(" "),
          n.raw.content,
        ]
          .filter(Boolean)
          .join("\n")
          .toLowerCase();
        return haystack.includes(query);
      })
      .slice(0, limit)
      .map((n) => summarizeNote(n, baseUrl));
    return textResult({ query, count: matches.length, notes: matches });
  }

  if (name === "read_note") {
    const slug = typeof args.slug === "string" ? args.slug : "";
    const note = await loadPublicNoteBySlug(root, author, slug);
    if (!note) return textResult({ error: `Public note not found: ${slug}` }, true);
    return textResult({
      ...summarizeNote(note, baseUrl),
      content: note.raw.content || "",
    });
  }

  if (name === "list_links") {
    const slug = typeof args.slug === "string" ? args.slug : "";
    const note = await loadPublicNoteBySlug(root, author, slug);
    if (!note) return textResult({ error: `Public note not found: ${slug}` }, true);
    const backlinks = (await note.getBacklinks())
      .filter((b) => isReadablePublicNote(b))
      .map((b) => summarizeNote(b, baseUrl));
    const wikiLinks = extractWikiLinks(note.raw.content || "").map((l) => ({
      slug: l.slug,
      display: l.display,
      username: l.username || null,
    }));
    const markdownLinks = extractMarkdownLinks(note.raw.content || "");
    return textResult({
      slug: note.raw.slug,
      backlinks,
      outgoing: { wikiLinks, markdownLinks },
    });
  }

  return textResult({ error: `Unknown tool: ${name}` }, true);
}

function summarizeDoc(doc: GuideDoc) {
  return {
    slug: doc.slug,
    title: doc.title,
    description: doc.description,
    theme: "documentation",
    tags: doc.tags,
    url: doc.url,
  };
}

async function executeGuideTool(
  name: string,
  args: Record<string, unknown>,
  origin: string,
): Promise<{ content: Array<{ type: "text"; text: string }>; isError?: boolean }> {
  const textResult = (data: unknown, isError = false) => ({
    content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
    ...(isError ? { isError: true } : {}),
  });

  const docs = getOfficialGuideDocs(origin);

  if (name === "list_notes") {
    const limit = Math.min(Math.max(Number(args.limit) || 50, 1), 100);
    const tagFilter = typeof args.tag === "string" ? args.tag.trim().toLowerCase() : "";
    const filtered = tagFilter
      ? docs.filter((d) => d.tags.some((t) => t.toLowerCase() === tagFilter))
      : docs;
    const items = filtered.slice(0, limit).map(summarizeDoc);
    return textResult({ garden: "standard.garden/guide", count: items.length, notes: items });
  }

  if (name === "search_notes") {
    const query = typeof args.query === "string" ? args.query.trim().toLowerCase() : "";
    if (!query) return textResult({ error: "Missing required parameter: query" }, true);
    const limit = Math.min(Math.max(Number(args.limit) || 20, 1), 50);
    const matches = docs
      .filter((d) =>
        [d.slug, d.title, d.description, d.tags.join(" "), d.content]
          .filter(Boolean)
          .join("\n")
          .toLowerCase()
          .includes(query),
      )
      .slice(0, limit)
      .map(summarizeDoc);
    return textResult({ query, count: matches.length, notes: matches });
  }

  if (name === "read_note") {
    const slug = typeof args.slug === "string" ? args.slug.trim().replace(/^\/+|\/+$/g, "") : "";
    const doc = docs.find((d) => d.slug === slug);
    if (!doc) return textResult({ error: `Guide doc not found: ${slug}` }, true);
    return textResult({ ...summarizeDoc(doc), content: doc.content });
  }

  if (name === "list_links") {
    const slug = typeof args.slug === "string" ? args.slug.trim().replace(/^\/+|\/+$/g, "") : "";
    const doc = docs.find((d) => d.slug === slug);
    if (!doc) return textResult({ error: `Guide doc not found: ${slug}` }, true);
    return textResult({
      slug: doc.slug,
      backlinks: [],
      outgoing: {
        wikiLinks: extractWikiLinks(doc.content),
        markdownLinks: extractMarkdownLinks(doc.content),
      },
    });
  }

  return textResult({ error: `Unknown tool: ${name}` }, true);
}

/**
 * Handle HTTP requests for a Garden's read-only MCP endpoint.
 */
export async function handleMcpRequest(
  request: Request,
  root: Root | undefined,
  username?: string,
): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const author = await resolveGardenAuthor(root, username);
  const isOfficialGuide = !username && !author && root && !root.garden?.isPersonal;
  if (!isOfficialGuide && (!root || !author)) {
    return jsonResponse({ error: "Garden not found" }, 404);
  }

  const requestUrl = new URL(request.url);
  const baseUrl = author
    ? gardenBaseUrl(requestUrl, author)
    : `${requestUrl.origin}/guide`;
  const gardenName = author ? `@${author.raw.username}` : "standard.garden/guide";
  const llmsTxtUrl = author ? `${baseUrl}/llms.txt` : `${requestUrl.origin}/llms.txt`;

  if (request.method === "GET") {
    return jsonResponse({
      name: "standard-garden-mcp",
      version: "1.0.0",
      garden: gardenName,
      transport: "streamableHttp",
      llmsTxt: llmsTxtUrl,
      tools: TOOLS.map((t) => ({ name: t.name, description: t.description })),
    });
  }

  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  let payload: any;
  try {
    payload = await request.json();
  } catch {
    return jsonRpcError(null, -32700, "Parse error: invalid JSON", 400);
  }

  const id = payload?.id ?? null;
  const method = payload?.method;

  if (method === "notifications/initialized") {
    return new Response(null, { status: 202, headers: CORS_HEADERS });
  }
  if (method === "ping") {
    return jsonRpcResult(id, {});
  }
  if (method === "initialize") {
    return jsonRpcResult(id, {
      protocolVersion: "2024-11-05",
      capabilities: { tools: {} },
      serverInfo: { name: "standard-garden-mcp", version: "1.0.0" },
    });
  }
  if (method === "tools/list") {
    return jsonRpcResult(id, { tools: TOOLS });
  }
  if (method === "tools/call") {
    const toolName = payload?.params?.name;
    const args = (payload?.params?.arguments || {}) as Record<string, unknown>;
    if (typeof toolName !== "string") {
      return jsonRpcError(id, -32602, "Invalid params: missing tool name");
    }
    const result = isOfficialGuide
      ? await executeGuideTool(toolName, args, requestUrl.origin)
      : await executeTool(toolName, args, root!, author!, baseUrl);
    return jsonRpcResult(id, result);
  }

  return jsonRpcError(id, -32601, `Method not found: ${String(method)}`);
}

/**
 * Render an llms.txt index of a Garden's public live notes (or the official Guide on apex).
 */
export async function handleLlmsTxtRequest(
  request: Request,
  root: Root | undefined,
  username?: string,
): Promise<Response> {
  const author = await resolveGardenAuthor(root, username);
  const isOfficialGuide = !username && !author && root && !root.garden?.isPersonal;
  if (!isOfficialGuide && (!root || !author)) {
    return new Response("Not Found", { status: 404 });
  }

  const requestUrl = new URL(request.url);
  if (isOfficialGuide) {
    const docs = getOfficialGuideDocs(requestUrl.origin);
    const lines = [
      "# Standard Garden — Official Documentation",
      "",
      `> Read-only MCP endpoint: ${requestUrl.origin}/mcp`,
      "",
      "## Guide",
      "",
      ...docs.map((d) =>
        d.description
          ? `- [${d.title}](${d.url}): ${d.description}`
          : `- [${d.title}](${d.url})`,
      ),
      "",
    ];
    return new Response(lines.join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=300",
        ...CORS_HEADERS,
      },
    });
  }

  const baseUrl = gardenBaseUrl(requestUrl, author!);
  const notes = await loadPublicAuthorNotes(root!, author!, 100);

  const lines = [
    `# @${author.raw.username} — Standard Garden`,
    "",
    `> Read-only MCP endpoint: ${baseUrl}/mcp`,
    "",
    "## Public Notes",
    "",
    ...notes.map((n) => {
      const title = n.raw.title || n.raw.slug;
      const desc = n.raw.frontmatter?.description || n.raw.description;
      const url = noteUrl(baseUrl, n.raw.slug);
      return desc ? `- [${title}](${url}): ${desc}` : `- [${title}](${url})`;
    }),
    "",
  ];

  return new Response(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      ...CORS_HEADERS,
    },
  });
}
