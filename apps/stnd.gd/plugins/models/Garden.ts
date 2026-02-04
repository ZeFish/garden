// @ts-nocheck
/**
 * MODELS: Garden Domain Model
 *
 * Garden represents a contextual space - either the global commons or a specific author's garden.
 * It provides scoped access to notes and operations within that context.
 *
 * Philosophy:
 * - Root = The REQUEST CONTEXT (holds db, env, visitor, services)
 * - Garden = The CONTENT SPACE (commons or author-specific, collections)
 * - Note = The THING (one item, handles its own loading via Note.load())
 * - Author = The OWNER (who owns the garden/content)
 *
 * Usage:
 *   const root = await Root.create(context);
 *
 *   // Load a single note (Note now owns its lifecycle)
 *   const note = await Note.load(root, "slug");
 *   const html = await note.getHtml();
 *
 *   // Garden handles collections
 *   const random = await root.garden.wander();
 *   const results = await root.garden.search("query");
 *   const connections = await note.getRelated(5);
 */

import type Root from "./Root.js";
import type Author from "./Author.js";
import type Visitor from "./Visitor.js";
import AuthorModel from "./Author.js";
import type { Note } from "./Note.js";
import type { APIContext } from "astro";
import Log from "@stnd/log";
import ThemeResolver from "./ThemeResolver.js";

const gardenLog = Log({ scope: "Garden" });

export const GARDEN_CONSTANTS = {
  DEFAULT_BROWSE_LIMIT: 10,
  DEFAULT_DISCOVER_LIMIT: 5,
} as const;

interface SearchOptions {
  query: string;
  ownerId?: number;
  limit?: number;
  offset?: number;
}

interface FeedOptions {
  sort?: "recent" | "popular";
  limit?: number;
  offset?: number;
}

interface BrowseOptions {
  ownerId?: number;
  visibility?: "public" | "private" | "unlisted";
  limit?: number;
  offset?: number;
}

/**
 * Garden - A contextual space for content
 * Holds reference to root and optionally an author (for author-specific gardens)
 */
export default class Garden {
  public root: Root;
  public type: "commons" | "user";
  private _author: Author | null;
  // Visitor is now accessed via root.visitor
  private _harvestCache: Map<string, Note> = new Map(); // Request-scoped cache

  /**
   * Create a new Garden instance
   * @param root - The root context (services, visitor, etc.)
   * @param author - Optional author (if null, this is the commons garden)
   * @param type - The type of garden (commons or user)
   */
  constructor(
    root: Root,
    author: Author | null = null,
    type: "commons" | "user" = "commons",
  ) {
    this.root = root;
    this._author = author;
    this.type = type;
  }

  /**
   * FACTORY: Resolve the Garden Context from the Root
   * Determines if we are in the Commons or a Personal Garden based on root.url
   */
  static async resolve(root: Root): Promise<Garden> {
    const url = root.url;
    const hostname = url.hostname;

    // Standard domains that represent the "Commons"
    const STANDARD_DOMAINS = ["standard.garden", "stdn.gd", "localhost"];
    const isStandardDomain = STANDARD_DOMAINS.some(
      (d) => hostname === d || hostname.endsWith(`.${d}`),
    );

    // 1. Check for custom domain or user-specific garden
    if (!isStandardDomain && root.db) {
      const author = await AuthorModel.findByCustomDomain(root, hostname);
      if (author) {
        return new Garden(root, author, "user");
      }
    }

    // 2. Check for subdomain on standard domains
    if (isStandardDomain && root.db) {
      for (const domain of STANDARD_DOMAINS) {
        if (hostname.endsWith(`.${domain}`)) {
          const subdomain = hostname.slice(0, -(domain.length + 1));
          // Exclude 'www' or empty
          if (subdomain && subdomain !== "www") {
            const author = await AuthorModel.findByUsername(root, subdomain);
            if (author) {
              return new Garden(root, author, "user");
            }
          }
          // Match found (it's a subdomain of a standard domain), no need to check other standard domains
          break;
        }
      }
    }

    // 3. Default to Commons
    return new Garden(root, null, "commons");
  }

  /**
   * The author who owns this garden
   * Null if this is the commons garden
   */
  get owner(): Author | null {
    return this._author;
  }

  // Legacy alias for backward compatibility (internal)
  get author(): Author | null {
    return this._author;
  }

  /**
   * Is this a personal garden (owned by a specific author)?
   */
  get isPersonal(): boolean {
    return this._author !== null;
  }

  /**
   * Is this the global commons garden?
   */
  get isCommons(): boolean {
    return this._author === null;
  }

  /**
   * Public feed for discovery (used by mycelium)
   */
  async getPublicNotes(
    options: {
      limit?: number;
      offset?: number;
      sort?: "recent" | "popular" | "pinned";
    } = {},
  ): Promise<{ notes: Note[]; total: number; hasMore: boolean }> {
    const { limit = 20, offset = 0 } = options;

    // Base WHERE clause: public, not expired
    const whereClause = `
      WHERE visibility = 'public'
        AND (expires_at IS NULL OR expires_at > datetime('now'))
    `;

    const orderClause = "ORDER BY updated_at DESC";

    // Count total for pagination
    const totalRow = await this.root.db
      .prepare(`SELECT COUNT(*) as count FROM notes ${whereClause}`)
      .first();
    const total = totalRow?.count ?? 0;

    const result = await this.root.db
      .prepare(
        `
        SELECT n.*, u.username
        FROM notes n
        LEFT JOIN users u ON n.owner_id = u.id
        ${whereClause}
        ${orderClause}
        LIMIT ? OFFSET ?
      `,
      )
      .bind(limit, offset)
      .all();

    const { Note: NoteModel } = await import("./Note.js");
    const notes = (result.results || []).map((row: any) => new NoteModel(this.root, row));
    const hasMore = offset + notes.length < total;

    return { notes, total, hasMore };
  }

  /**
   * Check if a note exists in this garden
   */
  async contains(identifier: string): Promise<boolean> {
    const { Note: NoteModel } = await import("./Note.js");
    const note = await NoteModel.load(this.root, identifier, {
      checkPermissions: false,
    });

    if (!note) return false;

    // If in personal garden, check if note belongs to author
    if (this._author && note.raw.owner_id !== this._author.raw.id) {
      return false;
    }

    return true;
  }
}
