import { Client } from "@notionhq/client";
import { NotionToMarkdown } from "notion-to-md";
import type { Loader, LoaderContext } from "astro/loaders";
import { slugify as toSlug } from "@stnd/utils";
import fs from "node:fs";
import path from "node:path";
import https from "node:https";
import http from "node:http";
import crypto from "node:crypto";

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

async function downloadImage(url: string, destPath: string): Promise<{ destPath: string, contentHash: string }> {
    return new Promise((resolve, reject) => {
        const protocol = url.startsWith("https") ? https : http;
        const file = fs.createWriteStream(destPath);
        const hash = crypto.createHash("md5");

        const req = protocol.get(url, (response) => {
            if (response.statusCode !== 200) {
                reject(new Error(`Failed to download image: ${response.statusCode} ${url}`));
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
            fs.unlink(destPath, () => { });
            reject(err);
        });
        file.on("error", (err) => {
            fs.unlink(destPath, () => { });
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
    const match = urlWithoutQuery.match(/\.(jpg|jpeg|png|gif|webp|svg)$/i);
    return match ? match[1].toLowerCase() : "jpg";
}

// Download image and return local public path
async function saveNotionImage(url: string, prefix: string, imagesDir: string, publicPath: string, logger: any) {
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

        // 3. Rename or reuse
        if (fs.existsSync(finalPath)) {
            fs.unlinkSync(destPath); // Remove temp
            // logger.info(`Image cached: ${finalName}`);
        } else {
            fs.renameSync(destPath, finalPath);
            logger.info(`Downloaded image: ${finalName}`);
        }

        const webPath = path.posix.join(publicPath, finalName);
        imageCache.set(url, webPath);
        return webPath;
    } catch (e: any) {
        logger.warn(`Failed to download image ${url}: ${e.message}`);
        return url; // Fallback to remote URL
    }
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
}

export function notionLoader(options: NotionLoaderOptions): Loader {
    return {
        name: "notion-loader",
        load: async (context: any) => {
            const token = options.token || import.meta.env.NOTION_TOKEN;
            if (!token) {
                context.logger.error("Missing NOTION_TOKEN in options or environment.");
                return;
            }

            // Setup directories for images
            // Default: public/assets/notion/<databaseId>
            const assetsRelDir = options.assetsDir || `assets/notion/${options.databaseId.substring(0, 6)}`;
            // We need absolute path for fs operations
            const publicDir = path.resolve("public");
            const imagesDir = path.join(publicDir, assetsRelDir);
            const webPathPrefix = "/" + assetsRelDir.replace(/^\//, '');

            const notion = new Client({ auth: token });
            const n2m = new NotionToMarkdown({ notionClient: notion });

            // 1. Fetch pages
            const pages = [];
            let cursor: string | undefined = undefined;
            let hasMore = true;

            context.logger.info(`Notion: Fetching from DB ${options.databaseId}...`);

            while (hasMore) {
                let response;

                // Try standard method first
                if (notion.databases && typeof notion.databases.query === 'function') {
                    try {
                        const formattedId = formatUuid(options.databaseId);
                        response = await notion.databases.query({
                            database_id: formattedId,
                            start_cursor: cursor,
                            filter: options.filter,
                            sorts: options.sorts,
                        }) as any;
                    } catch (e: any) {
                        context.logger.warn(`Standard Notion query failed, trying fetch fallback: ${e.message}`);
                        // Don't throw, let it fall through to fetch fallback
                    }
                }

                if (!response) {
                    // NUCLEAR OPTION: Direct native fetch
                    // Because the SDK is acting weird in the bundle
                    const dbId = formatUuid(options.databaseId);
                    context.logger.info(`Notion: Using native fetch fallback for DB ${dbId}...`);

                    try {
                        const fetchResponse = await fetch(`https://api.notion.com/v1/databases/${dbId}/query`, {
                            method: "POST",
                            headers: {
                                "Authorization": `Bearer ${token}`,
                                "Notion-Version": "2022-06-28",
                                "Content-Type": "application/json",
                            },
                            body: JSON.stringify({
                                filter: options.filter,
                                sorts: options.sorts,
                                start_cursor: cursor,
                            })
                        });

                        if (!fetchResponse.ok) {
                            const errorText = await fetchResponse.text();
                            throw new Error(`Notion API error ${fetchResponse.status}: ${errorText}`);
                        }

                        response = await fetchResponse.json();

                    } catch (e: any) {
                        context.logger.error(`Notion fallback fetch failed: ${e.message}`);
                        throw e;
                    }
                }

                pages.push(...response.results);
                hasMore = response.has_more;
                cursor = response.next_cursor || undefined;
            }

            context.logger.info(`Notion: Found ${pages.length} pages.`);

            // 2. Process
            for (const page of pages) {
                if (!("properties" in page)) continue;
                const pageId = page.id;
                const lastEdited = page.last_edited_time;

                // Helper to get raw notion props extracted
                const props: Record<string, any> = {};
                for (const [key, val] of Object.entries(page.properties)) {
                    const extracted = extractPropValue(val);
                    if (extracted !== null) props[key] = extracted;
                }

                // Title and Slug
                let title = extractPropValue(Object.values(page.properties).find((p: any) => p.type === 'title'));
                if (!title) title = "Untitled";

                // Slug strategy
                let slugStr = props['slug'] || props['Slug'] || title;
                const slug = toSlug(slugStr);

                // Check cache digest
                const existing = context.store.get(pageId);
                if (existing && existing.digest === lastEdited) {
                    continue; // Skip processing
                }

                // Process Metadata Images
                if (page.cover) {
                    const coverUrl = page.cover.type === "external" ? page.cover.external?.url : page.cover.file?.url;
                    if (coverUrl) {
                        props.coverImage = await saveNotionImage(coverUrl, `${slug}-cover`, imagesDir, webPathPrefix, context.logger);
                    }
                }
                if (page.icon) {
                    const iconUrl = page.icon.type === "external" ? page.icon.external?.url : page.icon.file?.url;
                    if (iconUrl) {
                        props.iconImage = await saveNotionImage(iconUrl, `${slug}-icon`, imagesDir, webPathPrefix, context.logger);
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
                    const replacements: { original: string, replacement: string }[] = [];
                    let match;
                    while ((match = linkRegex.exec(mdContent)) !== null) {
                        const [fullMatch, alt, url] = match;
                        if (url.includes("notion.so") || url.includes("amazonaws.com")) {
                            const localPath = await saveNotionImage(url, `${slug}-${replacements.length}`, imagesDir, webPathPrefix, context.logger);
                            replacements.push({
                                original: fullMatch,
                                replacement: `![${alt}](${localPath})`
                            });
                        }
                    }

                    for (const rep of replacements) {
                        mdContent = mdContent.replace(rep.original, rep.replacement);
                    }

                } catch (e: any) {
                    context.logger.error(`Error processing markdown for ${slug}: ${e.message}`);
                }

                // DATA sent to Content Layer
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
                    digest: lastEdited
                });
            }
        }
    };
}
