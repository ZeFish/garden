import { Client } from "@notionhq/client";
import { NotionToMarkdown } from "notion-to-md";
import heicConvert from "heic-convert";
import type { Loader, LoaderContext } from "astro/loaders";
import { slugify as toSlug } from "@stnd/utils";
import Log from "@stnd/log";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import https from "node:https";
import http from "node:http";
import crypto from "node:crypto";
import sharp from "sharp";

const log = Log({ scope: "Notion" });

// --- Notion block → extended markdown helpers ---

/**
 * Extract a YouTube video ID from common URL formats.
 * Returns `null` when the URL is not a recognised YouTube link.
 */
function extractYouTubeId(url: string): string | null {
  try {
    const u = new URL(url);
    // https://www.youtube.com/watch?v=ID
    if (
      (u.hostname === "www.youtube.com" || u.hostname === "youtube.com") &&
      u.searchParams.has("v")
    )
      return u.searchParams.get("v");
    // https://youtu.be/ID
    if (u.hostname === "youtu.be")
      return u.pathname.slice(1).split("/")[0] || null;
    // https://www.youtube.com/embed/ID
    if (
      (u.hostname === "www.youtube.com" || u.hostname === "youtube.com") &&
      u.pathname.startsWith("/embed/")
    )
      return u.pathname.split("/")[2] || null;
  } catch {}
  return null;
}

/**
 * Extract a Vimeo video ID from common URL formats.
 */
function extractVimeoId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname === "vimeo.com" || u.hostname === "www.vimeo.com") {
      const segments = u.pathname.split("/").filter(Boolean);
      // vimeo.com/12345 or vimeo.com/channels/xxx/12345
      const last = segments[segments.length - 1];
      if (last && /^\d+$/.test(last)) return last;
    }
    if (u.hostname === "player.vimeo.com" && u.pathname.startsWith("/video/"))
      return u.pathname.split("/")[2] || null;
  } catch {}
  return null;
}

/**
 * Use the n2m instance to convert the children of a given block into a
 * single markdown string.  Returns the trimmed `parent` output.
 */
async function renderChildrenMd(
  n2m: import("notion-to-md").NotionToMarkdown,
  blockId: string,
): Promise<string> {
  const childBlocks = await n2m.pageToMarkdown(blockId);
  const childStr = n2m.toMarkdownString(childBlocks);
  return (childStr.parent || "").trimEnd();
}

// --- Helpers ---

// Format UUID with dashes if missing
function formatUuid(id: string) {
  if (!id || id.includes("-")) return id;
  return `${id.substring(0, 8)}-${id.substring(8, 12)}-${id.substring(12, 16)}-${id.substring(16, 20)}-${id.substring(20)}`;
}

// Extract rich text content
function normalizeRichText(rtArray: any[]) {
  if (!Array.isArray(rtArray)) return "";
  return rtArray.map((t) => t.plain_text || "").join("");
}

// Extract people
function normalizePeople(peopleArray: any[]) {
  if (!Array.isArray(peopleArray)) return [];
  return peopleArray
    .map((p) => p?.name || p?.person?.email || p?.id)
    .filter(Boolean);
}

// Extract files (returns URLs)
function normalizeFiles(files: any[]) {
  if (!Array.isArray(files)) return [];
  return files
    .map((f) => {
      if (f.type === "file") return f.file.url;
      if (f.type === "external") return f.external.url;
      return null;
    })
    .filter(Boolean);
}

// Extract relations (returns IDs)
function normalizeRelation(rel: any[]) {
  if (!Array.isArray(rel)) return [];
  return rel.map((r) => r.id).filter(Boolean);
}

// Extract rollups recursively
function normalizeRollup(rollup: any): any {
  if (!rollup) return null;
  switch (rollup.type) {
    case "number":
      return rollup.number ?? null;
    case "date":
      return rollup.date?.start ?? null;
    case "array":
      return (rollup.array || [])
        .map((el: any) => {
          if (!el || !el.type) return null;
          if (el.type === "title") return normalizeRichText(el.title);
          if (el.type === "rich_text") return normalizeRichText(el.rich_text);
          if (el.type === "people") return normalizePeople(el.people);
          if (el.type === "relation") return normalizeRelation(el.relation);
          if (el.type === "files") return normalizeFiles(el.files);
          if (el.type === "number") return el.number ?? null;
          if (el.type === "date") return el.date?.start ?? null;
          if (el.type === "rollup") return normalizeRollup(el.rollup);
          if (el.type === "select") return el.select?.name ?? null;
          if (el.type === "multi_select")
            return (el.multi_select || []).map((m: any) => m.name);
          if (el.type === "status") return el.status?.name ?? null;
          return null;
        })
        .filter((v: any) => v !== null);
    default:
      return null;
  }
}

// Main Property Extractor based on Type
function extractPropValue(prop: any) {
  if (!prop || !prop.type) return null;
  switch (prop.type) {
    case "title":
      return normalizeRichText(prop.title);
    case "rich_text":
      return normalizeRichText(prop.rich_text);
    case "select":
      return prop.select?.name ?? null;
    case "multi_select":
      return (prop.multi_select || []).map((m: any) => m.name);
    case "url":
      return prop.url ?? null;
    case "date":
      return prop.date?.start ?? null;
    case "email":
      return prop.email ?? null;
    case "phone_number":
      return prop.phone_number ?? null;
    case "number":
      return prop.number ?? null;
    case "checkbox":
      return !!prop.checkbox;
    case "people":
      return normalizePeople(prop.people);
    case "files":
      return normalizeFiles(prop.files);
    case "relation":
      return normalizeRelation(prop.relation);
    case "status":
      return prop.status?.name ?? null;
    case "formula":
      if (!prop.formula) return null;
      switch (prop.formula.type) {
        case "string":
          return prop.formula.string ?? null;
        case "number":
          return prop.formula.number ?? null;
        case "boolean":
          return prop.formula.boolean ?? null;
        case "date":
          return prop.formula.date?.start ?? null;
        default:
          return null;
      }
    case "rollup":
      return normalizeRollup(prop.rollup);
    default:
      return null;
  }
}

// --- Image Handling Helpers ---

async function downloadImage(
  url: string,
  destPath: string,
): Promise<{ destPath: string; contentHash: string }> {
  return new Promise((resolve, reject) => {
    const protocol = url.startsWith("https") ? https : http;
    const file = fs.createWriteStream(destPath);
    const hash = crypto.createHash("md5");

    const req = protocol.get(url, (response) => {
      if (response.statusCode !== 200) {
        reject(
          new Error(`Failed to download image: ${response.statusCode} ${url}`),
        );
        return;
      }
      response.on("data", (chunk) => hash.update(chunk));
      response.pipe(file);
      file.on("finish", () => {
        file.close();
        const contentHash = hash.digest("hex").substring(0, 8);
        resolve({ destPath, contentHash });
      });
    });

    req.on("error", (err) => {
      fs.unlink(destPath, () => {});
      reject(err);
    });
    file.on("error", (err) => {
      fs.unlink(destPath, () => {});
      reject(err);
    });
  });
}

const imageCache = new Map<string, string>();

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function getImageExtension(url: string) {
  const urlWithoutQuery = url.split("?")[0];
  const match = urlWithoutQuery.match(/\.(jpg|jpeg|png|gif|webp|svg|heic)$/i);
  return match ? match[1].toLowerCase() : "jpg";
}

async function convertHeicToWebP(inputPath: string, outputPath: string) {
  try {
    const inputBuffer = fs.readFileSync(inputPath);
    const outputBuffer = await heicConvert({
      buffer: inputBuffer, // the HEIC file buffer
      format: "JPEG", // output format
      quality: 1, // the jpeg compression quality, between 0 and 1
    });

    await sharp(outputBuffer).webp({ quality: 80 }).toFile(outputPath);
    return true;
  } catch (err: any) {
    log.error(
      `Failed to convert HEIC to WebP with heic-convert: ${err.message}`,
    );
    // Fallback or retry logic if needed
    return false;
  }
}

// Download image and return local public path
async function saveNotionImage(
  url: string,
  prefix: string,
  imagesDir: string,
  publicPath: string,
) {
  if (imageCache.has(url)) return imageCache.get(url);

  try {
    ensureDir(imagesDir);
    const ext = getImageExtension(url);

    // 1. Download to temp
    const tempName = `temp-${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const tempPath = path.join(imagesDir, tempName);

    const { destPath, contentHash } = await downloadImage(url, tempPath);

    // 2. Determine final name
    const finalName = `${prefix}-${contentHash}.${ext}`;
    const finalPath = path.join(imagesDir, finalName);

    // 3. Rename, convert or reuse
    if (fs.existsSync(finalPath)) {
      if (fs.existsSync(destPath)) fs.unlinkSync(destPath); // Remove temp
    } else {
      if (ext === "heic") {
        // Convert HEIC to WebP
        const webpName = finalName.replace(/\.heic$/i, ".webp");
        const webpPath = path.join(imagesDir, webpName);

        if (fs.existsSync(webpPath)) {
          fs.unlinkSync(destPath);
        } else {
          log.debug(`Converting HEIC to WebP: ${finalName} -> ${webpName}`);
          const success = await convertHeicToWebP(destPath, webpPath);
          if (success) {
            fs.unlinkSync(destPath); // Remove original HEIC
            // Return new path
            const webPath = path.posix.join(publicPath, webpName);
            imageCache.set(url, webPath);
            return webPath;
          } else {
            // Fallback: keep original HEIC if conversion fails
            fs.renameSync(destPath, finalPath);
            log.warn(
              `Kept original HEIC due to conversion failure: ${finalName}`,
            );
          }
        }
      } else {
        fs.renameSync(destPath, finalPath);
        log.debug(`Downloaded image: ${finalName}`);
      }
    }

    const webPath = path.posix.join(publicPath, finalName);
    imageCache.set(url, webPath);
    return webPath;
  } catch (e: any) {
    log.warn(`Failed to download image ${url}: ${e.message}`);
    return url; // Fallback to remote URL
  }
}

// --- Notion API Fetcher ---

async function fetchPages(
  token: string,
  databaseId: string,
  filter: any,
  sorts: any[] | undefined,
): Promise<any[]> {
  const pages: any[] = [];
  let cursor: string | undefined = undefined;
  let hasMore = true;
  const formattedId = formatUuid(databaseId);

  // Try SDK first, fall back to native fetch
  let useNativeFetch = false;
  let notion: Client | null = null;

  try {
    notion = new Client({ auth: token });
    if (!notion.databases || typeof notion.databases.query !== "function") {
      useNativeFetch = true;
    }
  } catch {
    useNativeFetch = true;
  }

  while (hasMore) {
    let response: any = null;

    if (!useNativeFetch && notion) {
      try {
        response = await notion.databases.query({
          database_id: formattedId,
          start_cursor: cursor,
          filter,
          sorts,
        });
      } catch (e: any) {
        log.warn(`SDK query failed, switching to native fetch: ${e.message}`);
        useNativeFetch = true;
      }
    }

    if (!response) {
      log.debug(`Using native fetch for DB ${formattedId}...`);
      const fetchResponse = await fetch(
        `https://api.notion.com/v1/databases/${formattedId}/query`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Notion-Version": "2022-06-28",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            filter,
            sorts,
            start_cursor: cursor,
          }),
        },
      );

      if (!fetchResponse.ok) {
        const errorText = await fetchResponse.text();
        throw new Error(
          `Notion API error ${fetchResponse.status}: ${errorText}`,
        );
      }

      response = await fetchResponse.json();
    }

    pages.push(...response.results);
    hasMore = response.has_more;
    cursor = response.next_cursor || undefined;
  }

  return pages;
}

// --- Process a Single Page ---

async function processPage(
  page: any,
  context: any,
  n2m: NotionToMarkdown,
  imagesDir: string,
  webPathPrefix: string,
): Promise<{ pageId: string; slug: string; updated: boolean }> {
  const pageId = page.id;
  const lastEdited = page.last_edited_time;

  // Extract properties
  const props: Record<string, any> = {};
  for (const [key, val] of Object.entries(page.properties)) {
    const extracted = extractPropValue(val);
    if (extracted !== null) props[key] = extracted;
  }

  // Title and Slug
  let title = extractPropValue(
    Object.values(page.properties).find((p: any) => p.type === "title"),
  );
  if (!title) title = "Untitled";

  let slugStr = props["slug"] || props["Slug"] || title;
  const slug = toSlug(slugStr);

  // Process Metadata Images
  if (page.cover) {
    const coverUrl =
      page.cover.type === "external"
        ? page.cover.external?.url
        : page.cover.file?.url;
    if (coverUrl) {
      props.coverImage = await saveNotionImage(
        coverUrl,
        `${slug}-cover`,
        imagesDir,
        webPathPrefix,
      );
    }
  }
  if (page.icon) {
    const iconUrl =
      page.icon.type === "external"
        ? page.icon.external?.url
        : page.icon.file?.url;
    if (iconUrl) {
      props.iconImage = await saveNotionImage(
        iconUrl,
        `${slug}-icon`,
        imagesDir,
        webPathPrefix,
      );
    }
  }

  // Process Markdown Body
  let mdContent = "";
  try {
    const mdBlocks = await n2m.pageToMarkdown(pageId);
    const mdString = n2m.toMarkdownString(mdBlocks);
    mdContent = mdString.parent || "";

    // Post-process Markdown: Download embedded images
    const linkRegex = /!\[([^\]]*)\]\(([^)]+)\)/g;
    const replacements: { original: string; replacement: string }[] = [];
    let match;
    while ((match = linkRegex.exec(mdContent)) !== null) {
      const [fullMatch, alt, url] = match;
      if (url.includes("notion.so") || url.includes("amazonaws.com")) {
        const localPath = await saveNotionImage(
          url,
          `${slug}-${replacements.length}`,
          imagesDir,
          webPathPrefix,
        );
        replacements.push({
          original: fullMatch,
          replacement: `![${alt}](${localPath})`,
        });
      }
    }

    for (const rep of replacements) {
      mdContent = mdContent.replace(rep.original, rep.replacement);
    }
  } catch (e: any) {
    log.error(`Markdown error for "${slug}": ${e.message}`);
  }

  // Normalize date-like properties
  if (!props.date) {
    for (const k of Object.keys(props)) {
      const ln = String(k).toLowerCase();
      if (
        ln === "date" ||
        ln.includes("publish") ||
        ln.includes("publication") ||
        (ln.includes("date") && ln !== "date")
      ) {
        props.date = props[k];
        break;
      }
    }
  }

  // Normalize updated/last-edited fields
  if (!props.updated) {
    for (const k of Object.keys(props)) {
      const ln = String(k).toLowerCase();
      if (
        ln === "updated" ||
        ln.includes("updated") ||
        (ln.includes("last") && ln.includes("edit"))
      ) {
        props.updated = props[k];
        break;
      }
    }
    if (!props.updated && lastEdited) {
      props.updated = lastEdited;
    }
  }

  const data = {
    ...props,
    title,
    id: pageId,
    permalink: props.permalink || props.Permalink || slug,
  };

  context.store.set({
    id: pageId,
    data,
    body: mdContent,
    digest: lastEdited,
  });

  return { pageId, slug, updated: true };
}

// --- Loader Implementation ---

export interface NotionLoaderOptions {
  /** Notion Secret Token (defaults to env.NOTION_TOKEN) */
  token?: string;
  /** The ID of the database to query */
  databaseId: string;
  /** Filter query passed to Notion API */
  filter?: any;
  /** Sorts passed to Notion API */
  sorts?: any[];
  /** Where to save downloaded images (relative to public/) */
  assetsDir?: string;
  /**
   * Cache TTL in milliseconds. If the last sync was within this window,
   * skip fetching entirely and use persisted data. Default: 5 minutes.
   * Set to 0 to always fetch.
   */
  cacheTtl?: number;
}

/** Default cache TTL: 5 minutes */
const DEFAULT_CACHE_TTL = 5 * 60 * 1000;

export function notionLoader(options: NotionLoaderOptions): Loader {
  return {
    name: "notion-loader",
    load: async (context: any) => {
      const forceSync =
        process.env.FORCE_NOTION_SYNC === "true" ||
        import.meta.env.FORCE_NOTION_SYNC === "true";

      const token =
        options.token ||
        import.meta.env.NOTION_TOKEN ||
        process.env.NOTION_TOKEN;

      if (!token) {
        log.error("Missing NOTION_TOKEN in options or environment.");
        return;
      }

      const cacheTtl = options.cacheTtl ?? DEFAULT_CACHE_TTL;
      const dbShortId = options.databaseId.substring(0, 8);

      // --- Resolve lastSync: prefer context.meta, fall back to disk ---
      let root: string;
      try {
        const configRoot = context.config?.root;
        if (configRoot instanceof URL) {
          root = fileURLToPath(configRoot);
        } else if (typeof configRoot === "string") {
          root = configRoot.startsWith("file://")
            ? fileURLToPath(configRoot)
            : configRoot;
        } else {
          root = process.cwd();
        }
      } catch {
        root = process.cwd();
      }
      const cacheDir = path.resolve(
        root,
        "node_modules",
        ".cache",
        "stnd-notion",
      );
      const syncFilePath = path.resolve(
        cacheDir,
        `notion-sync-${options.databaseId}.json`,
      );
      log.debug(`[${dbShortId}] Sync file: ${syncFilePath}`);

      let lastSync: string | undefined;

      // Try context.meta first (Astro's built-in persistence)
      try {
        lastSync = context.meta?.get("lastSync") ?? undefined;
      } catch {
        lastSync = undefined;
      }

      // Fallback: read from disk if meta didn't have it
      if (!lastSync) {
        const fileExists = fs.existsSync(syncFilePath);
        log.debug(`[${dbShortId}] Disk fallback: exists=${fileExists}`);
        if (fileExists) {
          try {
            const rawText = fs.readFileSync(syncFilePath, "utf-8");
            log.debug(`[${dbShortId}] Disk file content: ${rawText}`);
            const raw = JSON.parse(rawText);
            lastSync = raw.lastSync;
            log.debug(
              `[${dbShortId}] Restored lastSync from disk: ${lastSync}`,
            );
          } catch (e: any) {
            log.error(`[${dbShortId}] Disk read/parse failed: ${e.message}`);
          }
        }
      }

      const storeKeys = Array.from(context.store.keys());
      const storeHasData = storeKeys.length > 0;

      const skipNotion =
        process.env.SKIP_NOTION === "true" ||
        import.meta.env.SKIP_NOTION === "true";

      if (skipNotion && !forceSync) {
        if (!storeHasData) {
          log.warn(
            `[${dbShortId}] SKIP_NOTION=true but cache is empty. Content will be missing. Run with FORCE_NOTION_SYNC=true once to populate.`,
          );
        } else {
          log.info(
            `[${dbShortId}] SKIP_NOTION=true. Using cached data (${storeKeys.length} items).`,
          );
        }
        return;
      }

      log.debug(
        `[${dbShortId}] Cache state: lastSync=${lastSync ?? "none"}, storeHasData=${storeHasData}, forceSync=${forceSync}`,
      );

      // ---------------------------------------------------------------
      // 1. TTL Gate — skip entirely if synced recently
      //    Astro persists the content store to disk (.astro/data-store.json)
      //    and restores it on reload, so we trust lastSync alone.
      //    storeHasData may be false if Astro hasn't hydrated yet, but the
      //    data is still on disk and will be available for rendering.
      // ---------------------------------------------------------------
      if (lastSync && !forceSync && cacheTtl > 0 && storeHasData) {
        const elapsed = Date.now() - new Date(lastSync).getTime();
        if (elapsed < cacheTtl) {
          const ago = Math.round(elapsed / 1000);
          log.info(
            `[${dbShortId}] Cache hit — synced ${ago}s ago (TTL ${Math.round(cacheTtl / 1000)}s). Skipping.`,
          );
          return;
        }
      }

      // ---------------------------------------------------------------
      // 2. Determine sync mode — incremental vs full
      //    Use incremental when we have both a lastSync timestamp AND
      //    existing store data. If the store is empty (e.g. .astro/ was
      //    wiped), fall back to full sync so all pages are re-populated.
      // ---------------------------------------------------------------
      const isIncremental = !!(lastSync && !forceSync && storeHasData);

      let queryFilter = options.filter;
      if (isIncremental) {
        const incrementalFilter = {
          timestamp: "last_edited_time",
          last_edited_time: { after: lastSync },
        };
        queryFilter = options.filter
          ? { and: [options.filter, incrementalFilter] }
          : incrementalFilter;
        log.info(`[${dbShortId}] Incremental sync (changes since ${lastSync})`);
      } else {
        log.info(`[${dbShortId}] Full sync${forceSync ? " (forced)" : ""}`);
      }

      // ---------------------------------------------------------------
      // 3. Fetch pages from Notion
      // ---------------------------------------------------------------
      let pages: any[];
      try {
        pages = await fetchPages(
          token,
          options.databaseId,
          queryFilter,
          options.sorts,
        );
      } catch (e: any) {
        log.error(`[${dbShortId}] Fetch failed — ${e.message}`);
        if (storeHasData) {
          log.warn(
            `[${dbShortId}] Using stale cache (${context.store.keys().length} entries).`,
          );
        }
        return;
      }

      // ---------------------------------------------------------------
      // 4. Process pages
      // ---------------------------------------------------------------
      const assetsRelDir =
        options.assetsDir ||
        `assets/notion/${options.databaseId.substring(0, 6)}`;
      const publicDir = path.resolve("public");
      const imagesDir = path.join(publicDir, assetsRelDir);
      const webPathPrefix = "/" + assetsRelDir.replace(/^\//, "");

      const notion = new Client({ auth: token });
      const n2m = new NotionToMarkdown({ notionClient: notion });

      // Render Notion callout blocks as Obsidian-style callouts (> [!type])
      n2m.setCustomTransformer("callout", async (block: any) => {
        const { callout } = block;
        const icon = callout.icon?.emoji || "";
        const type = callout.color || "default";
        const title = normalizeRichText(callout.rich_text);

        // Process nested children inside the callout
        let childContent = "";
        if (block.has_children) {
          const childBlocks = await n2m.pageToMarkdown(block.id);
          const childStr = n2m.toMarkdownString(childBlocks);
          childContent = (childStr.parent || "")
            .trimEnd()
            .split("\n")
            .map((line: string) => `> ${line}`)
            .join("\n");
        }

        const header = icon
          ? `> [!${type}] ${icon} ${title}`.trimEnd()
          : `> [!${type}] ${title}`.trimEnd();

        if (childContent) {
          return `${header}\n${childContent}`;
        }
        if (title) {
          return header;
        }
        return `> [!${type}]`;
      });

      // ─── Columns → ::columns N ... --- ... ::end ──────────────
      // Notion column_list contains column children. Each column holds
      // content blocks. We fetch them, render each to markdown, and
      // join with `---` separators for the Press ::columns pattern.
      n2m.setCustomTransformer("column_list", async (block: any) => {
        const columnsRes = await notion.blocks.children.list({
          block_id: block.id,
        });
        const columns = (columnsRes.results || []).filter(
          (b: any) => b.type === "column",
        );
        if (columns.length === 0) return "";

        const parts: string[] = [];
        for (const col of columns) {
          const md = await renderChildrenMd(n2m, col.id);
          parts.push(md || "");
        }

        // Single column — no need for the ::columns wrapper
        if (parts.length === 1) return parts[0];

        return `::grid ${parts.length}\n${parts.join("\n---\n")}\n::end`;
      });

      // Column blocks are fully handled inside column_list above
      n2m.setCustomTransformer("column", async () => "");

      // ─── Toggle → HTML details element (collapsible block) ──────
      // Renders Notion toggles as native HTML <details> elements.
      // This provides proper browser-native collapsible behavior.
      n2m.setCustomTransformer("toggle", async (block: any) => {
        const title = normalizeRichText(block.toggle.rich_text);
        let childContent = "";

        if (block.has_children) {
          childContent = await renderChildrenMd(n2m, block.id);
        }

        // Use HTML details element - Press will preserve this through markdown parsing
        // because it's valid HTML and markdown-it is configured with html: true
        const detailsHtml = `<details class="toggle-block">
<summary>${title}</summary>

${childContent}

</details>`;

        log.debug(
          `Toggle block rendered: title="${title}", hasChildren=${block.has_children}, contentLength=${childContent.length}`,
        );
        return detailsHtml;
      });

      // ─── Video → responsive iframe (YouTube/Vimeo) or <video> ─
      n2m.setCustomTransformer("video", async (block: any) => {
        const v = block.video;
        const url = v.type === "external" ? v.external?.url : v.file?.url;
        if (!url) return "";
        const caption = normalizeRichText(v.caption || []);

        const ytId = extractYouTubeId(url);
        if (ytId) {
          return `<div class="video-container"><iframe src="https://www.youtube-nocookie.com/embed/${ytId}" title="${caption || "YouTube video"}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy"></iframe></div>${caption ? `\n\n*${caption}*` : ""}`;
        }

        const vimeoId = extractVimeoId(url);
        if (vimeoId) {
          return `<div class="video-container"><iframe src="https://player.vimeo.com/video/${vimeoId}?dnt=1" title="${caption || "Vimeo video"}" frameborder="0" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>${caption ? `\n\n*${caption}*` : ""}`;
        }

        // Generic / self-hosted video
        return `<video controls preload="metadata" src="${url}">${caption || ""}</video>${caption ? `\n\n*${caption}*` : ""}`;
      });

      // ─── Bookmark → styled link card ──────────────────────────
      n2m.setCustomTransformer("bookmark", async (block: any) => {
        const url = block.bookmark?.url || "";
        if (!url) return "";
        const caption = normalizeRichText(block.bookmark?.caption || []);
        const label = caption || url;
        let hostname = "";
        try {
          hostname = new URL(url).hostname;
        } catch {}
        return `<a class="bookmark" href="${url}" target="_blank" rel="noopener noreferrer"><span class="bookmark-title">${label}</span><span class="bookmark-url">${hostname}</span></a>`;
      });

      // ─── Embed → iframe ───────────────────────────────────────
      n2m.setCustomTransformer("embed", async (block: any) => {
        const url = block.embed?.url || "";
        if (!url) return "";
        const caption = normalizeRichText(block.embed?.caption || []);

        // Check if it's a video embed (YouTube/Vimeo via embed block)
        const ytId = extractYouTubeId(url);
        if (ytId) {
          return `<div class="video-container"><iframe src="https://www.youtube-nocookie.com/embed/${ytId}" title="${caption || "YouTube video"}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy"></iframe></div>${caption ? `\n\n*${caption}*` : ""}`;
        }
        const vimeoId = extractVimeoId(url);
        if (vimeoId) {
          return `<div class="video-container"><iframe src="https://player.vimeo.com/video/${vimeoId}?dnt=1" title="${caption || "Vimeo video"}" frameborder="0" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>${caption ? `\n\n*${caption}*` : ""}`;
        }

        // Generic embed
        return `<iframe src="${url}" title="${caption || "Embedded content"}" frameborder="0" loading="lazy" class="notion-embed"></iframe>${caption ? `\n\n*${caption}*` : ""}`;
      });

      // ─── File / PDF → download link with icon ─────────────────
      n2m.setCustomTransformer("file", async (block: any) => {
        const f = block.file;
        const url = f.type === "external" ? f.external?.url : f.file?.url;
        if (!url) return "";
        const caption = normalizeRichText(f.caption || []);
        const filename =
          caption ||
          decodeURIComponent(url.split("/").pop()?.split("?")[0] || "file");
        return `<a class="file-download" href="${url}" target="_blank" rel="noopener noreferrer">📎 ${filename}</a>`;
      });

      n2m.setCustomTransformer("pdf", async (block: any) => {
        const p = block.pdf;
        const url = p.type === "external" ? p.external?.url : p.file?.url;
        if (!url) return "";
        const caption = normalizeRichText(p.caption || []);
        const filename =
          caption ||
          decodeURIComponent(
            url.split("/").pop()?.split("?")[0] || "document.pdf",
          );
        return `<a class="file-download" href="${url}" target="_blank" rel="noopener noreferrer">📄 ${filename}</a>`;
      });

      // ─── Audio → <audio> element ──────────────────────────────
      n2m.setCustomTransformer("audio", async (block: any) => {
        const a = block.audio;
        const url = a.type === "external" ? a.external?.url : a.file?.url;
        if (!url) return "";
        const caption = normalizeRichText(a.caption || []);
        return `<figure class="audio-player"><audio controls preload="metadata" src="${url}"></audio>${caption ? `<figcaption>${caption}</figcaption>` : ""}</figure>`;
      });

      // ─── To-do → HTML checkboxes ──────────────────────────────
      n2m.setCustomTransformer("to_do", async (block: any) => {
        const todo = block.to_do;
        const text = normalizeRichText(todo.rich_text);
        const checked = todo.checked;
        const attr = checked ? " checked" : "";
        return `<div class="task-item"><input type="checkbox" disabled${attr}> ${text}</div>`;
      });

      let updated = 0;
      let skipped = 0;

      for (const page of pages) {
        if (!("properties" in page)) continue;

        const pageId = page.id;
        const lastEdited = page.last_edited_time;

        // Digest check — skip if unchanged even within fetched results
        const existing = context.store.get(pageId);
        if (existing && existing.digest === lastEdited) {
          skipped++;
          continue;
        }

        await processPage(page, context, n2m, imagesDir, webPathPrefix);
        updated++;
      }

      // ---------------------------------------------------------------
      // 5. Full sync: clean up deleted pages
      // ---------------------------------------------------------------
      if (!isIncremental && pages.length > 0) {
        const fetchedIds = new Set(pages.map((p: any) => p.id));
        let deleted = 0;
        for (const key of context.store.keys()) {
          if (!fetchedIds.has(key)) {
            context.store.delete(key);
            deleted++;
          }
        }
        if (deleted > 0) {
          log.info(
            `[${dbShortId}] Removed ${deleted} deleted page(s) from cache.`,
          );
        }
      }

      // ---------------------------------------------------------------
      // 6. Persist sync timestamp
      // ---------------------------------------------------------------
      const nowIso = new Date().toISOString();
      try {
        context.meta.set("lastSync", nowIso);
      } catch (e: any) {
        log.debug(`[${dbShortId}] context.meta.set failed: ${e.message}`);
      }
      // Always persist to disk as fallback
      try {
        ensureDir(cacheDir);
        fs.writeFileSync(
          syncFilePath,
          JSON.stringify({ lastSync: nowIso }),
          "utf-8",
        );
      } catch (e: any) {
        log.debug(`[${dbShortId}] Disk sync file write failed: ${e.message}`);
      }

      const total = context.store.keys().length;
      log.success(
        `[${dbShortId}] ✓ ${updated} updated, ${skipped} unchanged, ${total} total.`,
      );
    },
  };
}
