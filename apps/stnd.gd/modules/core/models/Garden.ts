// @ts-nocheck
/**
 * MODELS: Garden Domain Model
 *
 * Garden represents a contextual space - either the global commons or a specific author's garden.
 * It provides scoped access to notes and operations within that context.
 *
 * Philosophy:
 * - Root = The REQUEST CONTEXT (holds db, env, user, services)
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

import type Root from "./Root";
import type Author from "./Author";
import type User from "./User";
import AuthorModel from "./Author";
import type { Note } from "./Note";
import type { APIContext } from "astro";
import Log from "@stnd/log";
import ThemeResolver from "./ThemeResolver";
import { SHORT_DOMAIN } from "../shortDomain";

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
  // User is now accessed via root.user
  private _harvestCache: Map<string, Note> = new Map(); // Request-scoped cache

  /**
   * Create a new Garden instance
   * @param root - The root context (services, user, etc.)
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
    const author = await Garden.authorForHost(root, root.url.hostname);
    return author
      ? new Garden(root, author, "user")
      : new Garden(root, null, "commons");
  }

  /**
   * Which author's garden does this hostname serve? Null for the commons.
   * Shared by `resolve` (the request's own host) and the owner handoff, which
   * must decide whether a *requested* host really belongs to the logged-in
   * user — both have to give the same answer, so both go through here.
   */
  static async authorForHost(
    root: Root,
    hostname: string,
  ): Promise<AuthorModel | null> {
    // Standard domains that represent the "Commons"
    const STANDARD_DOMAINS = ["standard.garden", SHORT_DOMAIN, "localhost"];
    const isStandardDomain = STANDARD_DOMAINS.some(
      (d) => hostname === d || hostname.endsWith(`.${d}`),
    );

    // 1. Verified custom domain
    if (!isStandardDomain && root.db) {
      return AuthorModel.findByCustomDomain(root, hostname);
    }

    // 2. Subdomain on a standard domain
    if (isStandardDomain && root.db) {
      for (const domain of STANDARD_DOMAINS) {
        if (hostname.endsWith(`.${domain}`)) {
          const subdomain = hostname.slice(0, -(domain.length + 1));
          // Exclude 'www' or empty
          if (subdomain && subdomain !== "www") {
            return AuthorModel.findByUsername(root, subdomain);
          }
          // Match found (it's a subdomain of a standard domain), no need to check other standard domains
          break;
        }
      }
    }

    // 3. The Commons
    return null;
  }

  /**
   * The author who owns this garden
   * Null if this is the commons garden
   */
  get owner(): Author | null {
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
   * Database binding proxied from root
   */
  get db(): any {
    return this.root?.db;
  }

  /**
   * Environment bindings proxied from root
   */
  get env(): any {
    return this.root?.env;
  }

  /**
   * Public feed for discovery (used by mycelium)
   */
  async getPublicNotes(
    options: {
      limit?: number;
      offset?: number;
      sort?: "recent" | "random" | "neighborhood" | "roots";
    } = {},
  ): Promise<{ notes: Note[]; total: number; hasMore: boolean }> {
    const { limit = 20, offset = 0, sort = "recent" } = options;
    const ownerId = this._author?.raw?.id ?? null;

    // Base WHERE clause: public, not expired
    // and exclude opted-out paid users unless it's their own garden
    // Prefixing table n to avoid ambiguity in joins
    const whereClause = `
      WHERE n.visibility = 'public'
        AND (n.expires_at IS NULL OR n.expires_at > datetime('now'))
        AND (
          (n.owner_id = ? AND ? IS NOT NULL)
          OR NOT (
            EXISTS (
              SELECT 1 FROM "user" u
              WHERE u.id = n.owner_id
                AND u.tier = 'paid'
                AND COALESCE(
                  json_extract(u.settings, '$.profileDefaults."garden-mycelium"'),
                  json_extract(u.settings, '$.profileDefaults.mycelium'),
                  1
                ) = 0
            )
          )
        )
    `;

    // Handle "neighborhood" (semantic sort based on viewer's, garden owner's, or latest public note)
    if (sort === "neighborhood") {
      const viewerId = this.root.user?.raw?.id;
      let seedNoteId: string | null = null;

      // 1. Try to find the logged-in viewer's latest note
      if (this.root.user?.raw?.isAuthenticated && viewerId) {
        const latestNote = await this.root.db
          .prepare("SELECT nano_id FROM notes WHERE owner_id = ? ORDER BY updated_at DESC LIMIT 1")
          .bind(viewerId)
          .first();
        if (latestNote) {
          seedNoteId = latestNote.nano_id as string;
        }
      }

      // 2. Fallback to this personal garden owner's latest note
      if (!seedNoteId && this.isPersonal && this.owner?.raw?.id) {
        const latestNote = await this.root.db
          .prepare("SELECT nano_id FROM notes WHERE owner_id = ? ORDER BY updated_at DESC LIMIT 1")
          .bind(this.owner.raw.id)
          .first();
        if (latestNote) {
          seedNoteId = latestNote.nano_id as string;
        }
      }

      // 3. Fallback for Commons/anonymous: seed from the garden's most recently active public note
      if (!seedNoteId) {
        const latestPublicNote = await this.root.db
          .prepare(
            `SELECT n.nano_id FROM notes n
             ${whereClause}
             ORDER BY n.updated_at DESC LIMIT 1`,
          )
          .bind(ownerId, ownerId)
          .first();
        if (latestPublicNote) {
          seedNoteId = latestPublicNote.nano_id as string;
        }
      }

      if (seedNoteId && this.root.vectorize && this.root.ai) {
        try {
          const { Mycelium: MyceliumModel } = await import("./Mycelium");
          // Semantic search does not support direct offset/limit in DB query easily,
          // so we retrieve a larger window and slice in memory.
          const related = await MyceliumModel.getRelatedByEmbedding(this, seedNoteId, limit + offset);
          const notes = related.slice(offset, offset + limit);
          const total = related.length;
          const hasMore = offset + notes.length < total;
          return { notes, total, hasMore };
        } catch (e: any) {
          gardenLog.error("Semantic neighborhood query failed, falling back to chronological", { error: e.message });
        }
      }
    }

    // Default Sorting variables
    let orderClause = "ORDER BY n.updated_at DESC";
    let query = `
      SELECT n.*, u.username, u.custom_domain, u.custom_domain_verified
      FROM notes n
      LEFT JOIN "user" u ON n.owner_id = u.id
      ${whereClause}
      ${orderClause}
      LIMIT ? OFFSET ?
    `;
    let countQuery = `SELECT COUNT(*) as count FROM notes n ${whereClause}`;

    // Handle "random" (deterministic daily pseudo-random shuffle for stable pagination)
    if (sort === "random") {
      const daySeed = Math.floor(Date.now() / 86400000);
      orderClause = `ORDER BY ((unicode(substr(n.nano_id, 1, 1)) * 131 + unicode(substr(n.nano_id, 3, 1)) * 17 + ${daySeed} * 37) % 997) ASC`;
      query = `
        SELECT n.*, u.username, u.custom_domain, u.custom_domain_verified
        FROM notes n
        LEFT JOIN "user" u ON n.owner_id = u.id
        ${whereClause}
        ${orderClause}
        LIMIT ? OFFSET ?
      `;
    }

    // Handle "roots" (recently cited/linked notes)
    if (sort === "roots") {
      query = `
        SELECT DISTINCT n.*, u.username, u.custom_domain, u.custom_domain_verified, MAX(e.created_at) as connection_created_at
        FROM notes n
        JOIN edges e ON e.target_slug = n.slug AND (e.target_owner_id = n.owner_id OR e.target_owner_id IS NULL)
        LEFT JOIN "user" u ON n.owner_id = u.id
        ${whereClause}
        GROUP BY n.nano_id
        ORDER BY connection_created_at DESC
        LIMIT ? OFFSET ?
      `;
      countQuery = `
        SELECT COUNT(DISTINCT n.nano_id) as count
        FROM notes n
        JOIN edges e ON e.target_slug = n.slug AND (e.target_owner_id = n.owner_id OR e.target_owner_id IS NULL)
        ${whereClause}
      `;
    }

    // Count total for pagination
    const totalRow = await this.root.db
      .prepare(countQuery)
      .bind(ownerId, ownerId)
      .first();
    const total = totalRow?.count ?? 0;

    const result = await this.root.db
      .prepare(query)
      .bind(ownerId, ownerId, limit, offset)
      .all();

    const { Note: NoteModel } = await import("./Note");
    const notes = (result.results || []).map(
      (row: any) => new NoteModel(this.root, row),
    );
    const hasMore = offset + notes.length < total;

    return { notes, total, hasMore };
  }

  /**
   * Check if a note exists in this garden
   */
  async contains(identifier: string): Promise<boolean> {
    const { Note: NoteModel } = await import("./Note");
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
