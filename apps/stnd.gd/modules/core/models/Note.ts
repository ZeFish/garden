/**
 * Note domain model - Domain/Repo Hybrid (Refactored to StandardModel)
 *
 * NOW: A single Active Record class extending StandardModel.
 * "The Flower": Knows about itself, its rules, and how it looks.
 * "The Warden": Handles D1, R2, and Vectorization internally.
 */

import type { D1Database } from "@cloudflare/workers-types";
import type Root from "./Root";
import type Garden from "./Garden";
import Author, { type AuthorData } from "./Author";
import { signProtectedAssets, clearProtectedAssetCache } from "./protectedAssets";
import { syncNoteAssets, releaseNoteAssets } from "./noteAssets";
import {
  splitPassword,
  verifyPassword as verifyNotePassword,
  constantTimeEqual,
  PASSWORD_SENTINEL,
} from "./notePassword";
import { StandardModel } from "@stnd/server";
import {
  slugify,
  generateShortId,
  extractImageUrls,
  timeAgo,
} from "@stnd/utils";
import Log from "@stnd/log";
import {
  extractTitleFromContent,
  press,
  applyFrontmatterEnrichment,
  extractCssVariables,
  generateOgImageUrl,
} from "@stnd/press/helpers";
// Static (the other profile-schema uses here are dynamic): `cascadedFrontmatter`
// is a getter and cannot await. It is a plain array of strings — no runtime cost.
import { STRUCTURAL_KEYS } from "@stnd/utils/profile-schema";
// Single source of truth for `publish:` semantics (chronological sort key
// + the liveness gate used by every public listing/feed query below),
// shared with Author.ts and User.canView() without a circular import —
// see ./publish's own header for why it was extracted from here.
import { GARDEN_ORDER_EXPR, GARDEN_IS_LIVE_EXPR } from "./publish";
import {
  type WikiLinkToken,
  WIKI_LINK_REGEX,
  MARKDOWN_LINK_REGEX,
  normalizeTargetSlug,
  parseWikiLinkToken,
  extractWikiLinks,
  extractMarkdownLinks,
  getLinks,
  resolveLinks,
} from "./note/links";
import {
  hypheEnabled,
  hypheMayReadPrivate,
  syncEmbedding,
  reindexAccountForHyphe,
  reindexPrivateForHyphe,
  storeEmbedding,
  deleteEmbedding,
  storeEdges,
} from "./note/embeddings";
import {
  RE_FRONTMATTER,
  RE_H1,
  RE_LINK,
  RE_WIKILINK,
  computeNoteMetadata,
  calculateContentScore,
  sanitizeThemeToken,
  buildNoteInlineStyle,
  resolveFrontmatterSlug,
  stripSensitiveFrontmatter,
} from "./note/metadata";
import {
  cachedProfileDefaults,
  extractProfileCss,
  syncProfileDefaultsCache,
} from "./note/profile";
import {
  queryWander,
  queryFeed,
  queryBrowse,
  queryDaily,
  queryStats,
  querySearch,
} from "./note/queries";

export type { WikiLinkToken };

const noteLog = Log({ scope: "Note" }) as any;
const CDN_PREFIX = "/cdn/";

export interface NoteData {
  nano_id: string;
  owner_id: string | null;
  username?: string;
  custom_domain?: string;
  custom_domain_verified?: boolean;
  slug: string;
  title?: string;
  content?: string;
  visibility?: "public" | "unlisted" | "private";
  created_at?: string;
  updated_at?: string;
  excerpt?: string;
  content_r2_key?: string | null;
  content_score?: number | null;
  views?: number;
  last_viewed?: string | null;
  expires_at?: string | null;
  lang?: string;
  // Computed fields
  url?: {
    short: string;
    canonical: string;
    share: string;
    absolute: string;
  };
  daysRemaining?: number;
  // Author as full AuthorData (serializable)
  author?: AuthorData;
  // Serialized Frontmatter (JSON)
  frontmatter?: Record<string, any>;
  // Display
  theme?: string;
  pinned?: boolean;
  // Owner's settings JSON, joined in by Note.load — carries the cached
  // profileDefaults read at render (see _cachedProfileDefaults).
  owner_settings?: string | null;
  // Garden-wide design defaults resolved during render(), memoized on the row
  // so inlineStyle merges the same cascade the layout reads later.
  _designDefaults?: Record<string, unknown>;
  // Legacy/Internal
  authorDefaults?: any;
}

// =============================================================================
// THE ENTITY (StandardModel)
// =============================================================================

export class Note extends StandardModel<NoteData, Root> {
  static readonly DEFAULT_VISIBILITY = "private";
  static readonly ANONYMOUS_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;
  static readonly WIKI_LINK_REGEX = WIKI_LINK_REGEX;
  static readonly MARKDOWN_LINK_REGEX = MARKDOWN_LINK_REGEX;

  static readonly RE_FRONTMATTER = RE_FRONTMATTER;
  static readonly RE_H1 = RE_H1;
  static readonly RE_LINK = RE_LINK;
  static readonly RE_WIKILINK = RE_WIKILINK;

  /**
   * The salted hash of the note's password (`notes.password_hash`). It is taken
   * out of `raw` at construction: `raw` is handed to components and API
   * responses, and the hash must not travel with it.
   */
  private _storedHash: string | null;

  constructor(root: Root, raw: NoteData) {
    const stored = (raw as any)?.password_hash;
    if (raw && "password_hash" in (raw as any)) delete (raw as any).password_hash;
    super(root, raw);
    this._storedHash = typeof stored === "string" && stored ? stored : null;
    this._computeMetadata();
  }

  // ── Password Gate ───────────────────────────────────────────────

  /** True when the stored note has a password hash. */
  get hasStoredPassword(): boolean {
    return !!this._storedHash;
  }

  /**
   * Protected: a stored hash, or — for notes published before hashes existed —
   * a `password` still sitting in the frontmatter. A sentinel without a hash is
   * protected too, and nobody but the owner can open it: it fails closed.
   */
  get isPasswordProtected(): boolean {
    return !!this._storedHash || !!this.raw.frontmatter?.password;
  }

  /** Is `plain` the password of this note? (Server side; never in the page.) */
  async checkPassword(plain: string): Promise<boolean> {
    if (!plain) return false;
    if (this._storedHash) return verifyNotePassword(plain, this._storedHash);
    const legacy = this.raw.frontmatter?.password;
    if (legacy && String(legacy) !== PASSWORD_SENTINEL) {
      return constantTimeEqual(String(legacy), plain);
    }
    return false;
  }

  /**
   * The author's garden-wide defaults, with this note's own frontmatter on top.
   *
   * A note that declares its own `theme` means it: inheriting the author's
   * design tokens on top of a deliberately chosen theme would fight it, so the
   * whole default layer is dropped — EXCEPT the structural keys, which are not
   * design at all. "Which logo does my site wear" has nothing to do with the
   * theme a given note picked, and must survive.
   *
   * The key list comes from `STRUCTURAL_KEYS` in `@stnd/utils`. Do not inline it
   * here: a key named by hand in the schema but forgotten here still works on
   * plain notes and silently vanishes on themed ones — a partial failure that
   * hides far better than a total one.
   */
  get cascadedFrontmatter(): Record<string, any> {
    const defaults = this.raw._designDefaults || {};
    const frontmatter = this.raw.frontmatter || {};
    if (frontmatter.theme && frontmatter.theme !== "") {
      const structuralDefaults: Record<string, any> = {};
      for (const key of STRUCTURAL_KEYS) {
        if (defaults[key] !== undefined) structuralDefaults[key] = defaults[key];
      }
      return { ...structuralDefaults, ...frontmatter };
    }
    return { ...defaults, ...frontmatter };
  }

  // ===========================================================================
  // LOAD & LIFECYCLE METHODS
  // ===========================================================================

  /**
   * LOAD: Load a note from the database with full context
   * NOW USES StandardModel.withCache for automatic caching.
   */
  static async load(
    root: Root,
    identifier: string,
    options: {
      incrementViews?: boolean;
      checkPermissions?: boolean;
      applyThemeDefaults?: boolean;
    } = {},
  ): Promise<Note | null> {
    const rawId = String(identifier || "").trim();
    if (!rawId) return null;

    const {
      incrementViews = false,
      checkPermissions = true,
      applyThemeDefaults = true,
    } = options;

    const cacheKey = rawId.startsWith("a/")
      ? `note:${rawId.substring(2)}`
      : `note:${rawId}`;

    // 1. HARVEST (Data Fetching) via Standard Active Record Cache
    // We only cache the "lookup" if it's a nano_id, caching slug lookups is harder due to aliases.
    // For now, let's just use the direct lookup logic wrapped in a fetcher.
    // NOTE: We are NOT caching the full object yet because cache invalidation needs to be handled carefully.
    // Let's stick to the manual DB lookup structure for now but inside static methods.

    let row: any = null;
    const { db, bucket } = root;

    // A. Resolve Row
    if (rawId.startsWith("@")) {
      const parts = rawId.split("/");
      const username = parts[0].substring(1);
      const slug = parts.slice(1).join("/");
      row = await db
        .prepare(
          `
            SELECT n.*, u.username, u.custom_domain, u.custom_domain_verified, u.settings AS owner_settings FROM notes n
            JOIN "user" u ON n.owner_id = u.id
            WHERE n.slug = ? AND u.username = ?
        `,
        )
        .bind(slug, username)
        .first();
    } else if (rawId.startsWith("a/")) {
      const nanoId = rawId.substring(2);
      row = await db
        .prepare(
          'SELECT n.*, u.username, u.custom_domain, u.custom_domain_verified, u.settings AS owner_settings FROM notes n LEFT JOIN "user" u ON n.owner_id = u.id WHERE n.nano_id = ?',
        )
        .bind(nanoId)
        .first();
    } else {
      if (root.garden?.isPersonal && root.garden.owner?.raw.id) {
        row = await db
          .prepare(
            'SELECT n.*, u.username, u.custom_domain, u.custom_domain_verified, u.settings AS owner_settings FROM notes n LEFT JOIN "user" u ON n.owner_id = u.id WHERE (n.nano_id = ? OR n.slug = ?) AND n.owner_id = ?',
          )
          .bind(rawId, rawId, root.garden.owner.raw.id)
          .first();
      } else {
        row = await db
          .prepare(
            'SELECT n.*, u.username, u.custom_domain, u.custom_domain_verified, u.settings AS owner_settings FROM notes n LEFT JOIN "user" u ON n.owner_id = u.id WHERE n.nano_id = ? OR n.slug = ?',
          )
          .bind(rawId, rawId)
          .first();
      }
    }

    if (!row) {
      if (!(rawId.startsWith("@") && rawId.endsWith("/profile.standard"))) {
        // noteLog.warn(`No row found for identifier: ${rawId}`);
      }
      return null;
    }

    // A composted note is a removed note (a moderator's removal, or the author's
    // own). Listings already skip those rows; this lookup is the one behind the
    // note's own address, so it must too — otherwise the page keeps serving to
    // anyone holding the link. Its owner and the moderators still reach it: they
    // are the ones who manage the compost.
    if (row.composted) {
      const viewer: any = root.user?.raw;
      const manages =
        viewer?.isAuthenticated &&
        (viewer.id === row.owner_id ||
          viewer.role === "admin" ||
          viewer.role === "moderator");
      if (!manages) return null;
    }

    // B. Instantiate
    const note = new Note(root, row as NoteData);

    // C. Hydrate Content (R2)
    if (!note.raw.content && note.raw.content_r2_key && bucket) {
      const obj = await bucket.get(note.raw.content_r2_key);
      if (obj) note.raw.content = await obj.text();
    }

    // D. Visit (accurate, non-inflated tracking)
    if (incrementViews) {
      const req = (root as any).request;
      const ip =
        req?.headers?.get?.("cf-connecting-ip") ||
        req?.headers?.get?.("x-forwarded-for") ||
        undefined;
      const ua = req?.headers?.get?.("user-agent") || undefined;
      root.waitUntil(
        Note.visit(root, note.raw.nano_id, {
          ip,
          ua,
          ownerId: note.raw.owner_id,
        }),
      );
    }

    // E. Permissions
    const permissionResult = root.user.canView(note);
    if (checkPermissions && !permissionResult.allowed) {
      noteLog.warn("Access denied", {
        identifier,
        user: root.user.raw.id,
        noteVisibility: note.raw.visibility,
        reason: permissionResult.reason,
      });
      return null;
    }

    // F. Defaults
    if (applyThemeDefaults) {
      const ThemeResolver = (await import("./ThemeResolver")).default;
      await ThemeResolver.applyDefaults(root.garden, note);
    }

    return note;
  }

  /**
   * Create a new note.
   * @alias plant
   */
  static async create(
    root: Root,
    data: {
      title?: string;
      content: string;
      slug?: string;
      visibility?: "public" | "private" | "unlisted";
    },
  ): Promise<Note> {
    noteLog.debug("Attempting to plant a new note.");
    const { db, bucket } = root;
    const user = root.user;

    if (!user) {
      noteLog.error("User required to plant a note.");
      throw new Error("User required to plant a note.");
    }

    const userId = user.raw.id;
    // The password is taken out before anything is stored, exported or indexed.
    const pw = await splitPassword(data.content || "", false);
    data = { ...data, content: pw.content };
    const { Press } = await import("@stnd/press");
    const press = new Press(data.content || "");
    const frontmatter = press.frontmatter as any;

    // Content wins over a bare filename: Obsidian daily notes are named by
    // date but carry their real title as the first heading — a filename
    // passed by the caller is only the last-resort fallback.
    const title =
      frontmatter.title ||
      extractTitleFromContent(data.content || "") ||
      data.title ||
      "Untitled";
    const nanoId = generateShortId();
    // Frontmatter wins (permalink > slug) and may resolve to "" — the author's
    // root note (@user). Otherwise: caller's slug → slugified title → nano id.
    const fmSlug = Note.resolveFrontmatterSlug(frontmatter);
    let slug = fmSlug != null ? fmSlug : data.slug || slugify(title) || nanoId;

    // Ensure Unique Slug
    const existing = await db
      .prepare("SELECT nano_id FROM notes WHERE owner_id = ? AND slug = ?")
      .bind(userId, slug)
      .first();
    if (existing) slug = `${slug}-${generateShortId()}`;

    const now = new Date().toISOString();
    const createdAt = data.created_at || (frontmatter.created ? new Date(frontmatter.created).toISOString() : now);
    const updatedAt = data.updated_at || (frontmatter.modified ? new Date(frontmatter.modified).toISOString() : now);
    const isAnonUser =
      user.raw.id === Author.ANONYMOUS_ID ||
      (user.raw.tier === "anonymous" && (!user.raw.username || user.raw.username === "anonymous"));
    const expiresAt = isAnonUser
      ? new Date(Date.now() + Note.ANONYMOUS_LIFETIME_MS).toISOString()
      : null;
    const contentKey = `${nanoId}.md`;

    // R2
    if (bucket) await bucket.put(contentKey, data.content);

    // data.visibility takes precedence over frontmatter — explicit callers win.
    // Default:
    // - If publish: true in frontmatter -> public
    // - If an anonymous user plants a note -> public (shared in the living garden, composted in 7d)
    // - If authenticated user -> private (safe default draft)
    const requestedVisibility =
      data.visibility ||
      frontmatter.visibility ||
      (frontmatter.publish === true
        ? "public"
        : frontmatter.publish === false
          ? "unlisted"
          : isAnonUser
            ? "public"
            : "private");

    const baseVisibility =
      isAnonUser && requestedVisibility === "private"
        ? "unlisted"
        : requestedVisibility;
    // A protected note is never listed: feeds, the Mycelium and Hyphe only see public notes.
    const visibility =
      pw.protected && baseVisibility === "public" ? "unlisted" : baseVisibility;

    if (
      (visibility === "public" || visibility === "unlisted") &&
      frontmatter.publish === undefined
    ) {
      frontmatter.publish = true;
    }

    // D1
    await db
      .prepare(
        `
        INSERT INTO notes (nano_id, slug, owner_id, title, content, excerpt, visibility, created_at, updated_at, expires_at, content_r2_key, content_score, frontmatter)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
      )
      .bind(
        nanoId,
        slug,
        userId,
        title,
        data.content,
        pw.protected ? "" : new Press(data.content || "").excerpt,
        visibility,
        createdAt,
        updatedAt,
        expiresAt,
        contentKey,
        Note.calculateContentScore(data.content, title),
        JSON.stringify(frontmatter),
      )
      .run();

    // The hash is written on its own so a note with no password never touches
    // the column. If it cannot be stored (migration not applied yet), the note
    // is removed rather than left published without its protection.
    if (pw.action.kind === "set") {
      try {
        await db
          .prepare("UPDATE notes SET password_hash = ? WHERE nano_id = ?")
          .bind(pw.action.hash, nanoId)
          .run();
      } catch (e) {
        await db.prepare("DELETE FROM notes WHERE nano_id = ?").bind(nanoId).run();
        if (bucket) await bucket.delete(contentKey);
        noteLog.error("Could not store the password hash; note not published.", e);
        throw new Error("Password protection is not available right now: the note was not published.");
      }
    }

    if (pw.protected) clearProtectedAssetCache();
    // The files this note uses, for the storage ledger (see noteAssets.ts).
    root.waitUntil(syncNoteAssets(db, nanoId, data.content));

    // Background jobs
    root.waitUntil(
      Promise.all([
        (async () => {
          const vector = await Note._syncEmbedding(root, nanoId, userId, visibility, data.content, pw.protected);
          try {
            const { Mycelium } = await import("./Mycelium");
            await Mycelium.generateConnections(root, nanoId, data.content, vector || undefined);
          } catch (err) {
            noteLog.error("Background connections failed in create:", err);
          }
        })(),
        Note._storeEdges(db, nanoId, userId, data.content),
        // Warm the owner's design-defaults + garden CSS when this is the root note.
        Note.syncProfileDefaultsCache(
          root,
          userId,
          null,
          slug,
          frontmatter,
          data.content,
        ),
      ]),
    );

    return new Note(root, {
      nano_id: nanoId,
      slug,
      owner_id: userId,
      title,
      content: data.content,
      username: user.raw.username,
      created_at: createdAt,
      updated_at: updatedAt,
      expires_at: expiresAt,
      content_r2_key: contentKey,
      visibility: data.visibility as any,
    });
  }

  /**
   * Update an existing note.
   * @alias water
   */
  static async update(
    root: Root,
    slugOrId: string,
    updates: any,
  ): Promise<Note | null> {
    // 1. Resolve first to ensure ownership.
    //    Skip view increment and theme defaults — not needed for a save operation.
    const note = await Note.load(root, slugOrId, {
      incrementViews: false,
      applyThemeDefaults: false,
    });
    if (!note) return null;

    if (note.raw.owner_id !== root.user.raw.id) {
      throw new Error("Permission denied");
    }

    // Take the password out of what is about to be stored (see password-gate):
    // a new word is hashed, the sentinel keeps the hash, no key removes it.
    let pwResult: Awaited<ReturnType<typeof splitPassword>> | null = null;
    if (updates.content) {
      pwResult = await splitPassword(updates.content, note.hasStoredPassword);
      updates = { ...updates, content: pwResult.content };
    }

    const { db, bucket } = root;
    const now = new Date().toISOString();
    const updatedAt = updates.updated_at || now;
    const nanoId = note.raw.nano_id;

    const fields = ["updated_at = ?"];
    const values: any[] = [updatedAt];
    if (updates.created_at) {
      fields.push("created_at = ?");
      values.push(updates.created_at);
    }
    // Perennial notes (owned by registered authors) never expire
    const isAnon =
      root.user.raw.id === Author.ANONYMOUS_ID ||
      (root.user.raw.tier === "anonymous" && (!root.user.raw.username || root.user.raw.username === "anonymous"));
    if (!isAnon && note.raw.expires_at) {
      fields.push("expires_at = NULL");
    }
    let fmVisibility: string | undefined;
    let savedFrontmatter: any = null; // set when content (and thus frontmatter) changes
    let movedSlug: string | null = null; // set when a permalink/slug move applies

    if (updates.content) {
      const { Press } = await import("@stnd/press");
      const press = new Press(updates.content);
      const frontmatter = press.frontmatter as any;
      savedFrontmatter = frontmatter;
      fmVisibility = frontmatter?.visibility;
      fields.push(
        "content = ?",
        "excerpt = ?",
        "frontmatter = ?",
        "content_score = ?",
      );
      values.push(
        updates.content,
        pwResult?.protected ? "" : new Press(updates.content).excerpt,
        JSON.stringify(frontmatter),
        Note.calculateContentScore(
          updates.content,
          updates.title || note.raw.title || "",
        ),
      );
      // After the content group: each field is pushed with its value, in step.
      if (pwResult?.action.kind === "set") {
        fields.push("password_hash = ?");
        values.push(pwResult.action.hash);
      } else if (pwResult?.action.kind === "clear") {
        fields.push("password_hash = NULL");
      }

      // Honor an explicit frontmatter permalink/slug or caller-provided slug —
      // move the note if it resolves elsewhere (e.g. `permalink: "/"` → "" →
      // the author's root note @user, or when a note identified by nano_id is
      // renamed in Obsidian). Skip when another note already holds the target slug.
      const desiredSlug =
        Note.resolveFrontmatterSlug(frontmatter) ??
        (typeof updates.slug === "string"
          ? updates.slug === "~root"
            ? ""
            : updates.slug
          : null);
      if (desiredSlug != null && desiredSlug !== note.raw.slug) {
        const clash = await db
          .prepare(
            "SELECT nano_id FROM notes WHERE owner_id = ? AND slug = ? AND nano_id != ?",
          )
          .bind(note.raw.owner_id, desiredSlug, nanoId)
          .first();
        if (!clash) {
          fields.push("slug = ?");
          values.push(desiredSlug);
          movedSlug = desiredSlug;
        }
      }

      if (bucket) await bucket.put(`${nanoId}.md`, updates.content);

      root.waitUntil(
        Promise.all([
          (async () => {
            const vector = await Note._syncEmbedding(
              root,
              nanoId,
              note.raw.owner_id,
              fmVisibility ?? updates.visibility ?? note.raw.visibility,
              updates.content,
              !!pwResult?.protected,
            );
            try {
              const { Mycelium } = await import("./Mycelium");
              await Mycelium.generateConnections(root, nanoId, updates.content, vector || undefined);
            } catch (err) {
              noteLog.error("Background connections failed in update:", err);
            }
          })(),
          Note._storeEdges(db, nanoId, note.raw.owner_id, updates.content),
        ]),
      );
    }

    // Content wins over a bare filename, same priority as Note.create — an
    // Obsidian re-publish always sends the filename as `updates.title`, which
    // must not clobber a real heading-derived title on every sync.
    const derivedTitle = updates.content
      ? savedFrontmatter?.title || extractTitleFromContent(updates.content)
      : null;
    const nextTitle = derivedTitle || updates.title;
    if (nextTitle) {
      fields.push("title = ?");
      values.push(nextTitle);
    }
    // Visibility: the note's frontmatter is the source of truth (file-over-app);
    // fall back to an explicit action override.
    let visibility = fmVisibility ?? updates.visibility;
    // A protected note is never listed. When protection is lifted and nothing
    // else says how public the note is, `publish: true` makes it public again.
    if (pwResult?.protected && (visibility ?? note.raw.visibility) === "public") {
      visibility = "unlisted";
    } else if (pwResult?.action.kind === "clear" && !visibility) {
      visibility = savedFrontmatter?.publish === true ? "public" : undefined;
    }
    if (visibility && ["public", "private", "unlisted"].includes(visibility)) {
      fields.push("visibility = ?");
      values.push(visibility);
    }

    values.push(nanoId);
    await db
      .prepare(`UPDATE notes SET ${fields.join(", ")} WHERE nano_id = ?`)
      .bind(...values)
      .run();
    // The files this note uses changed, perhaps: keep the ledger's references right.
    if (updates.content) root.waitUntil(syncNoteAssets(db, nanoId, updates.content));
    // Which files are protected just changed: this isolate must not use the old answer.
    if (pwResult && (pwResult.protected || pwResult.action.kind === "clear")) clearProtectedAssetCache();

    // A visibility change on its own (no new content) can move a note in or out
    // of what Hyphe may read: private → vector removed, public again → stored.
    if (
      !updates.content &&
      visibility &&
      ["public", "private", "unlisted"].includes(visibility) &&
      visibility !== note.raw.visibility
    ) {
      root.waitUntil(
        Note._syncEmbedding(root, nanoId, note.raw.owner_id, visibility, note.raw.content || "", note.isPasswordProtected),
      );
    }

    // Keep the owner's design-defaults cache in sync if their root note was
    // saved or moved (only when content/frontmatter actually changed).
    if (savedFrontmatter) {
      root.waitUntil(
        Note.syncProfileDefaultsCache(
          root,
          note.raw.owner_id,
          note.raw.slug,
          movedSlug ?? note.raw.slug,
          savedFrontmatter,
          updates.content,
        ),
      );
    }

    // Return reloaded note, skipping side-effects not relevant to a save.
    return Note.load(root, nanoId, {
      incrementViews: false,
      applyThemeDefaults: false,
    });
  }

  /**
   * Delete a note.
   * @alias uproot
   */
  static async destroy(root: Root, noteId: string): Promise<void> {
    // Resolve & check permission
    const note = await Note.load(root, noteId);
    if (!note) return;
    if (
      note.raw.owner_id !== root.user.raw.id &&
      root.user.raw.role !== "admin"
    ) {
      throw new Error("Permission denied");
    }

    const { db, bucket } = root;
    const nanoId = note.raw.nano_id;

    // Delete note content from R2 (if stored there)
    if (note.raw.content_r2_key && bucket) {
      await bucket.delete(note.raw.content_r2_key);
    }

    // Files are never deleted here. The note's references are released, and a
    // file that no other note uses is only MARKED (`assets.orphaned_at`): the
    // nightly sweep (workers/compost) deletes it after a grace period if it is
    // still unused. (This used to check "does another note use this file?" with
    // `content LIKE '%<key>%'` — D1 refuses a LIKE pattern over 50 bytes, so the
    // check always failed and every deleted note left its images behind.)

    await db.batch([
      db.prepare("DELETE FROM search_index WHERE nano_id = ?").bind(nanoId),
      db.prepare("DELETE FROM edges WHERE source_id = ?").bind(nanoId),
      db.prepare("DELETE FROM mycelial_grafts WHERE source_id = ?").bind(nanoId),
      db.prepare("DELETE FROM attachments WHERE nano_id = ?").bind(nanoId),
      db.prepare("DELETE FROM note_views WHERE nano_id = ?").bind(nanoId),
      db.prepare("DELETE FROM referrers WHERE nano_id = ?").bind(nanoId),
      db.prepare("DELETE FROM reports WHERE nano_id = ?").bind(nanoId),
      db.prepare("DELETE FROM notes WHERE nano_id = ?").bind(nanoId),
    ]);

    root.waitUntil(releaseNoteAssets(db, nanoId));

    // Drop the Vectorize embedding too — otherwise the orphan vector keeps
    // surfacing this deleted note in Mycelium "related notes".
    root.waitUntil(Note._deleteEmbedding(root, nanoId));

    // If the root note was just deleted, clear the owner's design-defaults cache
    // so renders stop inheriting a vanished profile's garden-wide defaults.
    if (note.raw.slug === "") {
      root.waitUntil(
        Note.syncProfileDefaultsCache(
          root,
          note.raw.owner_id,
          note.raw.slug,
          "__deleted__",
          {},
        ),
      );
    }
  }

  // ===========================================================================
  // INTERNAL HELPERS (Formerly NoteRepo)
  // ===========================================================================

  static async visit(
    root: Root,
    nanoId: string,
    opts: { ip?: string; ua?: string; ownerId?: string } = {},
  ) {
    const { db, user } = root;

    // 1. Ne pas compter les visites du propriétaire de la note
    if (opts.ownerId && user?.raw?.id && user.raw.id === opts.ownerId) {
      return;
    }

    // 2. Filtre anti-robots / crawlers / scrapers
    const ua = (opts.ua || "").toLowerCase();
    if (
      !ua ||
      ua.includes("bot") ||
      ua.includes("spider") ||
      ua.includes("crawl") ||
      ua.includes("facebookexternalhit") ||
      ua.includes("slackbot") ||
      ua.includes("whatsapp") ||
      ua.includes("telegram") ||
      ua.includes("twitterbot") ||
      ua.includes("curl") ||
      ua.includes("wget") ||
      ua.includes("python") ||
      ua.includes("postman")
    ) {
      return;
    }

    const ip = opts.ip || null;
    const now = new Date().toISOString();

    // 3. Déduplication par IP sur 1 heure (évite l'inflation lors des rechargements répétés)
    if (ip) {
      try {
        const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
        const recent = await db
          .prepare(
            "SELECT id FROM note_views WHERE nano_id = ? AND ip_address = ? AND viewed_at > ? LIMIT 1",
          )
          .bind(nanoId, ip, oneHourAgo)
          .first();
        if (recent) {
          return;
        }
      } catch {
        // En cas d'erreur de requête sur note_views, continuer
      }
    }

    await db.batch([
      db
        .prepare(
          "UPDATE notes SET views = COALESCE(views, 0) + 1, last_viewed = ? WHERE nano_id = ?",
        )
        .bind(now, nanoId),
      db
        .prepare(
          "INSERT INTO note_views (nano_id, viewed_at, ip_address, user_agent) VALUES (?, ?, ?, ?)",
        )
        .bind(nanoId, now, ip, opts.ua || null),
    ]);
  }

  /**
   * Does Hyphe (the AI) get to read this author's PRIVATE notes? Only when they
   * are on Pro and switched `garden-hyphe-private` on. Everyone else: private
   * notes never reach the AI. Public (and unlisted) notes always can.
   */
  static hypheEnabled = hypheEnabled;
  static hypheMayReadPrivate = hypheMayReadPrivate;
  static _syncEmbedding = syncEmbedding;
  static reindexAccountForHyphe = reindexAccountForHyphe;
  static reindexPrivateForHyphe = reindexPrivateForHyphe;
  static _storeEmbedding = storeEmbedding;
  static _deleteEmbedding = deleteEmbedding;
  static _storeEdges = storeEdges;

  // ===========================================================================
  // INSTANCE METHODS (The Flower)
  // ===========================================================================

  private _computeMetadata() {
    if (!this.raw) {
      this.raw = {} as any;
    }
    computeNoteMetadata(this.raw);
  }

  /**
   * PURE RENDERING: Converts content to HTML/CSS/Meta
   * Needs explicit DB or pre-resolved links
   */
  async render(
    options: {
      db?: D1Database;
      root?: Root;
      viewer?: any;
      locale?: string;
      validLinks?: Map<string, string>;
    } = {},
  ): Promise<any> {
    const content = this.raw.content || "";
    let validLinks: Map<string, string> | undefined = options.validLinks;
    let privateLinks = new Set<string>();

    // Auto-resolve if root is provided and links missing
    // Use this.root if passed options.root is missing, standard active record style
    const ctxRoot = options.root || this.root;

    if (!validLinks && ctxRoot) {
      const links = Note.getLinks(content)
        .filter((l) => l.type === "wiki")
        .map((l) => l.targetSlug);
      const resolved = await Note.resolveLinks(ctxRoot, links, this.raw.owner_id);
      validLinks = resolved.validLinks;
      privateLinks = resolved.privateLinks;
    }

    // Load modules dynamically to avoid virtual module resolution during build config
    // @ts-ignore
    const { modules } = await import("virtual:stnd/modules");

    // Titles are authored directly in the note body now — render the content
    // verbatim (no injected h1).
    let contentToRender = content;

    // The root note's ```css block IS the garden CSS (stored in user.custom_css,
    // injected as a stylesheet on the owner's isolated origin) — strip it from
    // the rendered body so it styles the page instead of showing as a code block.
    if (this.raw.slug === "") {
      contentToRender = contentToRender
        .replace(/```css\b[^\n]*\n[\s\S]*?```/gi, "")
        .trim();
    }

    let connections: any[] = [];
    if (ctxRoot?.db) {
      try {
        const connectionsResult = await ctxRoot.db
          .prepare(
            `SELECT g.target_slug, g.target_owner_id, g.target_title, g.target_username, g.phrase,
                    u.custom_domain, u.custom_domain_verified
             FROM mycelial_grafts g
             LEFT JOIN "user" u ON u.id = g.target_owner_id
             WHERE g.source_id = ?`,
          )
          .bind(this.raw.nano_id)
          .all();
        connections = connectionsResult.results || [];
      } catch (e) {
        noteLog.warn("Failed to fetch connections for rendering", e);
      }
    }

    const { Press } = await import("@stnd/press");
    const press = new Press(contentToRender, {
      // Left undefined on purpose: Press then reads the note's own `lang:`
      // frontmatter first, and only falls back to the app default. A garden
      // holds notes in several languages — forcing "en" here silenced the
      // French spacing rules on every note in the vault.
      locale: options.locale,
      sanitize: true, // User-generated content — must sanitize
      plugins: modules,
      validLinks,
      privateLinks,
      connections,
      grafts: connections,
    } as any);

    // Render HTML (Action)
    await press.parse();

    let renderedHtml = press.html;

    // Le plugin Obsidian marque les embeds PDF avec le titre "pdf-embed" — la
    // seule façon de porter une intention à travers du markdown valide. On les
    // transforme ici en visionneuse, avec le lien d'origine en repli pour les
    // navigateurs (et les lecteurs d'écran) qui n'affichent pas les PDF.
    if (renderedHtml.includes('title="pdf-embed"')) {
      renderedHtml = renderedHtml.replace(
        /<a href="([^"]+)" title="pdf-embed">([^<]*)<\/a>/g,
        (_m, href, label) =>
          `<figure class="pdf-embed">` +
          `<object data="${href}" type="application/pdf">` +
          `<a href="${href}">${label || "Ouvrir le PDF"}</a>` +
          `</object>` +
          `<figcaption><a href="${href}">${label || "PDF"}</a></figcaption>` +
          `</figure>`,
      );
    }

    if (renderedHtml.includes("dynamic-feed-placeholder") && ctxRoot?.db) {
      const placeholderRegex = /<div class="dynamic-feed-placeholder" data-feed-type="([^"]+)" data-feed-query="([^"]+)"><\/div>/g;
      let match;
      const replacements = [];

      while ((match = placeholderRegex.exec(renderedHtml)) !== null) {
        const fullPlaceholder = match[0];
        const feedType = match[1];
        const query = match[2];

        // Normalize the tag query (e.g. "#portfolio/portrait" -> "portfolio/portrait")
        const normalizedTag = query.replace(/^#/, "").trim();

        // Fetch matching notes from D1
        const dbResult = await ctxRoot.db.prepare(`
          SELECT n.slug, n.title, n.created_at, n.excerpt, n.owner_id, u.username, u.custom_domain, u.custom_domain_verified,
                 -- La même clé que l'ORDER BY : sans elle la carte afficherait
                 -- sa date d'insertion tout en étant classée sur sa date de
                 -- publication, et les deux se contrediraient à l'écran.
                 ${GARDEN_ORDER_EXPR} AS garden_date,
                 -- Fenêtre de 220 caractères ouvrant sur la première image du contenu.
                 -- On laisse SQLite couper : transférer 220 octets plutôt que la note
                 -- entière (jusqu'à 57 Ko) garde le rendu du feed quasi gratuit, et
                 -- evite toute analyse DOM. Le frontmatter cover ne sert pas ici :
                 -- il contient le nom de fichier d'origine, alors que les pièces
                 -- jointes sont stockées par hachage — aucun pont entre les deux.
                 substr(n.content, instr(n.content, '](https://standard.garden/cdn/'), 220) AS first_image_window
          FROM notes n
          LEFT JOIN "user" u ON n.owner_id = u.id
          WHERE n.owner_id = ?
            AND n.visibility = 'public'
            AND ${GARDEN_IS_LIVE_EXPR}
            AND EXISTS (
              SELECT 1
              FROM json_each(n.frontmatter, '$.tags')
              WHERE LOWER(value) = LOWER(?)
            )
          ORDER BY ${GARDEN_ORDER_EXPR} DESC
        `).bind(this.raw.owner_id, normalizedTag).all();

        const feedNotes = dbResult.results || [];
        let replacedHtml = "";

        if (feedType === "list") {
          if (feedNotes.length > 0) {
            replacedHtml = `<ul class="feed-list">\n`;
            for (const n of feedNotes) {
              let noteUrl = "#";
              if (n.slug !== undefined) {
                noteUrl = Author.getNoteUrl(n as any, n.slug as string, {
                  isPersonal: Author.isNotePersonalToOwnDomain(n as any),
                });
              }
              replacedHtml += `  <li><a href="${noteUrl}">${n.title || "Untitled"}</a></li>\n`;
            }
            replacedHtml += `</ul>`;
          } else {
            replacedHtml = `<p class="feed-empty muted text-xs">No public notes found under #${normalizedTag}</p>`;
          }
        } else {
          // "feed" type
          if (feedNotes.length > 0) {
            replacedHtml = `<div class="feed-articles">\n`;
            for (const n of feedNotes) {
              let noteUrl = "#";
              if (n.slug !== undefined) {
                noteUrl = Author.getNoteUrl(n as any, n.slug as string, {
                  isPersonal: Author.isNotePersonalToOwnDomain(n as any),
                });
              }
              const date = timeAgo((n as any).garden_date || n.created_at);
              const excerpt = n.excerpt || "";
              // On ne retient que les pieces jointes servies par le CDN, et
              // seulement celles dont l'extension est bien une image : un lien
              // texte vers un PDF du CDN ne doit pas devenir une vignette.
              const coverMatch = String((n as any).first_image_window || "").match(
                /^\]\((https:\/\/standard\.garden\/cdn\/[^)\s]+\.(?:jpe?g|png|gif|webp|avif))\)/i,
              );
              const cover = coverMatch ? coverMatch[1] : "";

              replacedHtml += `  <article class="feed-article" data-note-slug="${n.slug || ""}">\n`;
              replacedHtml += `    <h2 class="feed-title">\n`;
              replacedHtml += `      <a href="${noteUrl}">${n.title || "Untitled"}</a>\n`;
              replacedHtml += `    </h2>\n`;
              replacedHtml += `    <div class="feed-meta muted text-xs mt">\n`;
              replacedHtml += `      <span class="feed-date">${date}</span>\n`;
              replacedHtml += `    </div>\n`;
              if (cover) {
                replacedHtml += `    <a class="feed-cover" href="${noteUrl}"><img src="${cover}" alt="" loading="lazy" decoding="async" /></a>\n`;
              }
              if (excerpt) {
                replacedHtml += `    <p class="feed-excerpt mt-half">${excerpt}</p>\n`;
              }
              replacedHtml += `  </article>\n`;
            }
            replacedHtml += `</div>`;
          } else {
            replacedHtml = `<p class="feed-empty muted text-xs">No public notes found under #${normalizedTag}</p>`;
          }
        }

        replacements.push({ placeholder: fullPlaceholder, replacement: replacedHtml });
      }

      for (const r of replacements) {
        renderedHtml = renderedHtml.replace(r.placeholder, r.replacement);
      }
    }

    const frontmatterTyped = press.frontmatter as any;

    // Cascade: garden-wide design defaults from the author's profile (root)
    // note sit UNDER this note's own frontmatter — the note wins per-key. Skip
    // for the profile note itself (slug ""). Cached on raw so inlineStyle (read
    // later by the layout) merges the same defaults.
    if (this.raw._designDefaults === undefined) {
      const owner = this.raw.author?.username || this.raw.username;
      if (this.raw.slug === "" || !owner || !ctxRoot) {
        this.raw._designDefaults = {};
      } else {
        // Prefer the defaults cached on the owner row at root-note save time
        // (joined in as owner_settings) — avoids loading + parsing the profile
        // note on every render. Fall back to a live read until the cache warms.
        const cached = Note._cachedProfileDefaults(this.raw.owner_settings);
        this.raw._designDefaults =
          cached !== null
            ? cached
            : await Note.loadProfileDefaults(ctxRoot, owner);
      }
    }

    // 2. META BINDING
    const stdnVars = extractCssVariables({
      signal: frontmatterTyped.signal,
      ink: frontmatterTyped.ink,
      paper: frontmatterTyped.paper,
    });

    const theme =
      frontmatterTyped.theme ||
      (this.raw._designDefaults as any)?.theme ||
      "garden";
    // Prefer the note's own first photo for the social preview — falls back
    // to the generated typographic card only when the note has no images.
    // Files that belong to password-protected notes are only served signed.
    renderedHtml = await signProtectedAssets(renderedHtml, ctxRoot || ({} as any));

    const contentImages = extractImageUrls(renderedHtml);
    const imageUrl =
      contentImages[0] ||
      generateOgImageUrl({
        title: press.title,
        theme,
        author: this.raw.author?.username || "anonymous",
      });

    return {
      html: renderedHtml + (press.css ? `<style>${press.css}</style>` : ""),
      css: press.css || "",
      head: press.head || "",
      meta: {
        title: press.title,
        description: new Press(contentToRender).excerpt,
        image: imageUrl,
        score: Note.calculateContentScore(content, press.title),
        readingTime: press.readingTime,
        date:
            (typeof frontmatterTyped.publish === "string"
              ? frontmatterTyped.publish
              : null) ||
            frontmatterTyped.created ||
            frontmatterTyped.date ||
            this.raw.created_at ||
            null,
        modified: frontmatterTyped.modified || frontmatterTyped.updated || this.raw.updated_at || null,
        author: {
          name: this.raw.author?.username,
          url: this.raw.author?.url?.profile,
          htmlLink: `<a href="${this.raw.author?.url?.profile}" class="author-link">${this.raw.author?.username}</a>`,
        },
        stdnVars,
        theme,
        expiration:
          this.raw.daysRemaining !== undefined
            ? {
                expiresAt: this.raw.expires_at,
                daysRemaining: this.raw.daysRemaining,
              }
            : undefined,
      },
      folios: {
        scripts: frontmatterTyped.scripts || [],
        styles: frontmatterTyped.styles || [],
      },
      frontmatter: Note._stripSensitiveFrontmatter(press.frontmatter),
    };
  }

  // ===========================================================================
  // HIGH-LEVEL QUERIES (The Gardeners)
  // ===========================================================================

  static async wander(root: Root, ownerId?: string): Promise<Note | null> {
    return queryWander(root, (row) => new Note(root, row as any), ownerId);
  }

  static async feed(
    root: Root,
    options: {
      limit?: number;
      offset?: number;
      sort?: "recent" | "popular";
    } = {},
  ): Promise<{ notes: Note[]; total: number; hasMore: boolean }> {
    return queryFeed(root, (row) => new Note(root, row as any), options);
  }

  static async browse(
    root: Root,
    options: {
      ownerId?: string;
      visibility?: "public" | "private" | "unlisted" | "all";
      search?: string;
      limit?: number;
      offset?: number;
    } = {},
  ): Promise<{ notes: Note[]; total: number; hasMore: boolean }> {
    return queryBrowse(root, (row) => new Note(root, row as any), options);
  }

  static async daily(root: Root): Promise<Note | null> {
    return queryDaily(root, (row) => new Note(root, row as any));
  }

  static stats = queryStats;

  static async search(
    root: Root,
    query: string,
    options: { limit?: number; offset?: number; ownerId?: number } = {},
  ): Promise<Note[]> {
    return querySearch(root, (row) => new Note(root, row as any), query, options);
  }

  // ===========================================================================
  // STATIC UTILS (Links, etc)
  // ===========================================================================

  static normalizeTargetSlug = normalizeTargetSlug;
  static parseWikiLinkToken = parseWikiLinkToken;
  static extractWikiLinks = extractWikiLinks;
  static extractMarkdownLinks = extractMarkdownLinks;
  static getLinks = getLinks;
  static resolveLinks = resolveLinks;

  static getHtml(note: Note) {
    // Instance alias
    return note.getHtml();
  }

  async getHtml(): Promise<string> {
    if (!this.root) return "";
    const r = await this.render({ root: this.root });
    return r.html;
  }

  /**
   * CONNECTIONS: Get notes that link to this one
   */
  async getBacklinks(): Promise<Note[]> {
    const { Mycelium } = await import("./Mycelium");
    // StandardModel provides access to 'this.root' which Garden needs
    const Garden = (await import("./Garden")).default;
    const garden = new Garden(this.root);
    return Mycelium.getBacklinks(garden, this.raw.nano_id);
  }

  /**
   * SEMANTIC: Get AI-related notes
   */
  async getRelated(limit: number = 5): Promise<Note[]> {
    const { Mycelium } = await import("./Mycelium");
    const Garden = (await import("./Garden")).default;
    const garden = new Garden(this.root);
    return Mycelium.getRelatedByEmbedding(garden, this.raw.nano_id, limit);
  }

  /**
   * VITALITY: Get metrics (views + citation count)
   */
  async getVitality(): Promise<{ views: number; citations: number }> {
    const { db } = this.root;
    try {
      const stats = await db
        .prepare(
          `SELECT
            (SELECT COUNT(*) FROM edges WHERE target_slug = n.slug AND (target_owner_id IS NULL OR target_owner_id = n.owner_id)) as citations
           FROM notes n WHERE nano_id = ?`,
        )
        .bind(this.raw.nano_id)
        .first();

      return {
        views: (this.raw as any).views || 0,
        citations: (stats as any)?.citations || 0,
      };
    } catch (e) {
      console.warn("Failed to fetch vitality", e);
      return { views: 0, citations: 0 };
    }
  }

  /**
   * SERIALIZE: Package note for UI/API with optional enriched components
   */
  serialize(
    extras: {
      html?: string | null;
      backlinks?: Note[] | null;
      related?: Note[] | null;
      vitality?: any | null;
      canEdit?: boolean;
    } = {},
  ): any {
    return {
      ...this.raw,
      html: extras.html ?? null,
      backlinks: extras.backlinks ? extras.backlinks.map((n) => n.raw) : null,
      related: extras.related ? extras.related.map((n) => n.raw) : null,
      vitality: extras.vitality ?? null,
      can_edit: extras.canEdit ?? false,
    };
  }

  /**
   * GARDEN CONTENT SCORE
   */
  static calculateContentScore = calculateContentScore;
  private static _sanitize = sanitizeThemeToken;

  /**
   * Garden-wide design defaults for an author, read from their profile (root)
   * note — the note at `@username` (slug ""). Returns {} when there is none.
   * These cascade UNDER each note's own frontmatter (the note wins per-key).
   */
  static async loadProfileDefaults(
    root: Root,
    username: string,
  ): Promise<Record<string, unknown>> {
    const uname = String(username || "").replace(/^@/, "");
    if (!uname) return {};
    try {
      const profile = await Note.load(root, `@${uname}`, {
        incrementViews: false,
        checkPermissions: false,
        applyThemeDefaults: false,
      });
      const content = profile?.raw?.content;
      if (!content) return {};
      const { parseFrontmatter } = await import("@stnd/press/helpers");
      const { extractDesignDefaults } = await import(
        "@stnd/utils/profile-schema"
      );
      return extractDesignDefaults(
        parseFrontmatter(content).frontmatter as Record<string, unknown>,
      );
    } catch {
      return {};
    }
  }

  private static _cachedProfileDefaults = cachedProfileDefaults;
  private static syncProfileDefaultsCache = syncProfileDefaultsCache;
  private static _extractProfileCss = extractProfileCss;
  static resolveFrontmatterSlug = resolveFrontmatterSlug;

  get inlineStyle(): string {
    return buildNoteInlineStyle(
      this.raw.frontmatter,
      this.raw._designDefaults as Record<string, unknown> | undefined,
    );
  }

  private static _stripSensitiveFrontmatter = stripSensitiveFrontmatter;

  // ── Backward-compatible aliases (garden metaphors → CRUD names) ──────────
  static readonly plant = Note.create;
  static readonly water = Note.update;
  static readonly uproot = Note.destroy;
}
