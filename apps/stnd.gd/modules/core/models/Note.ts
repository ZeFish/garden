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
import { SHORT_DOMAIN } from "../shortDomain";
import { signProtectedAssets, clearProtectedAssetCache } from "./protectedAssets";
import {
  splitPassword,
  verifyPassword as verifyNotePassword,
  constantTimeEqual,
  PASSWORD_SENTINEL,
} from "./notePassword";
import { StandardModel } from "@stnd/server";
import {
  slugify,
  isNanoId,
  sanitizeSlugForFilename,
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

import {
  sanitizeCssColor,
  sanitizeCssFontFamily,
  sanitizeCssNumber,
  sanitizeCssValue,
} from "@stnd/utils";
// Static (the other profile-schema uses here are dynamic): `cascadedFrontmatter`
// is a getter and cannot await. It is a plain array of strings — no runtime cost.
import { STRUCTURAL_KEYS } from "@stnd/utils/profile-schema";
import {
  TOKEN_MAP_RAW,
  TOKEN_MAP_QUOTED,
  RAW_SANITIZER_MAP,
  QUOTED_TOKEN_SET,
} from "@stnd/utils/theme-tokens";
// Single source of truth for `publish:` semantics (chronological sort key
// + the liveness gate used by every public listing/feed query below),
// shared with Author.ts and User.canView() without a circular import —
// see ./publish's own header for why it was extracted from here.
import { GARDEN_ORDER_EXPR, GARDEN_IS_LIVE_EXPR } from "./publish";

export interface WikiLinkToken {
  slug: string;
  username?: string;
  isCrossGardener: boolean;
  isAnonymous: boolean;
  isNanoId: boolean;
  display: string;
  raw?: string;
}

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
  static readonly WIKI_LINK_REGEX = /\[\[(.*?)\]\]/g;
  static readonly MARKDOWN_LINK_REGEX = /\[([^\]]+)\]\(([^)]+)\)/g;

  static readonly RE_FRONTMATTER = /^﻿?---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/;
  static readonly RE_H1 = /^# [^\n]/gm;
  static readonly RE_LINK = /\[.+?\]\(.+?\)/;
  static readonly RE_WIKILINK = /\[\[.+?\]\]/;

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
    const isAnonUser = user.raw.tier === "anonymous"; // Or check user.raw.isAnonymous logic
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

      // Honor an explicit frontmatter permalink/slug — move the note if it
      // resolves elsewhere (e.g. `permalink: "/"` → "" → the author's root
      // note @user). Skip when another note already holds the target slug.
      const desiredSlug = Note.resolveFrontmatterSlug(frontmatter);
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

    // Delete the files this note was the last to use. A file is the owner's
    // upload, `<ownerId>/attachments/<hash>.<ext>`, and one file can sit in
    // several notes (uploads are stored once, by content hash): it goes only
    // when no other note mentions it.
    //
    // Which files? Those of this note's attachment rows AND those its text
    // names: a row belongs to a single note, so a file shared with an earlier
    // note has no row here. `instr` rather than `LIKE`: D1 refuses a LIKE
    // pattern longer than 50 bytes ("pattern too complex"), and a file key is
    // longer than that — every deleted note used to leave its images behind.
    if (bucket) {
      try {
        const keys = new Set<string>();
        const rows = await db
          .prepare("SELECT id FROM attachments WHERE nano_id = ?")
          .bind(nanoId)
          .all();
        for (const row of rows?.results || []) if (row.id) keys.add(row.id as string);
        for (const m of String(note.raw.content || "").matchAll(
          /\/cdn\/([^/\s"'<>?#)]+\/attachments\/[^\s"'<>?#)\]]+)/g,
        )) {
          keys.add(m[1]);
        }
        for (const r2Key of keys) {
          // Only this owner's own files, whatever the text says.
          if (r2Key.split("/")[0] !== note.raw.owner_id) continue;
          const others = await db
            .prepare(
              "SELECT 1 AS used FROM notes WHERE nano_id != ? AND composted = 0 AND instr(content, ?) > 0 LIMIT 1",
            )
            .bind(nanoId, r2Key)
            .first();
          if (!others) await bucket.delete(r2Key);
        }
      } catch (err) {
        // Cleanup failure should not block deleting the note, but it must be loud.
        console.error("Failed to delete attachment objects from R2:", err);
      }
    }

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
  static async hypheMayReadPrivate(root: Root, ownerId: string | null | undefined): Promise<boolean> {
    if (!ownerId || !root.db) return false;
    try {
      const row: any = await root.db
        .prepare('SELECT tier, settings FROM "user" WHERE id = ?')
        .bind(ownerId)
        .first();
      if (!row || row.tier !== "paid") return false;
      const settings = typeof row.settings === "string" ? JSON.parse(row.settings || "{}") : row.settings || {};
      const flag = settings?.profileDefaults?.["garden-hyphe-private"];
      return flag === true || flag === "true";
    } catch {
      return false;
    }
  }

  /**
   * Keep a note's vector in step with the Hyphe policy: stored for public and
   * unlisted notes, and for private ones only when the author allowed it;
   * otherwise any vector it had is removed. Returns the vector when stored.
   */
  static async _syncEmbedding(
    root: Root,
    noteId: string,
    ownerId: string | null | undefined,
    visibility: string | null | undefined,
    content: string,
    locked = false,
  ): Promise<number[] | null> {
    // A password-protected note never reaches the AI, whoever owns it.
    if (locked) {
      await Note._deleteEmbedding(root, noteId);
      return null;
    }
    if (visibility === "private" && !(await Note.hypheMayReadPrivate(root, ownerId))) {
      await Note._deleteEmbedding(root, noteId);
      return null;
    }
    if (!content || !content.trim()) return null;
    return Note._storeEmbedding(root, noteId, content);
  }

  /**
   * The author just switched "Hyphe reads my private notes" on or off: bring
   * the index in line. Off → every vector of a private note is removed. On →
   * the private notes (newest 300) are indexed now; older ones follow when
   * they are next saved.
   */
  static async reindexPrivateForHyphe(root: Root, ownerId: string, allow: boolean): Promise<void> {
    const { db, vectorize } = root;
    if (!db || !vectorize) return;
    try {
      const { results } = await db
        .prepare(
          "SELECT nano_id, content FROM notes WHERE owner_id = ? AND visibility = 'private' AND composted = 0 ORDER BY updated_at DESC LIMIT 300",
        )
        .bind(ownerId)
        .all();
      const rows: any[] = results || [];
      if (!allow) {
        for (let i = 0; i < rows.length; i += 100) {
          await vectorize.deleteByIds(rows.slice(i, i + 100).map((r) => r.nano_id));
        }
        return;
      }
      for (const r of rows) {
        if (r.content && String(r.content).trim()) await Note._storeEmbedding(root, r.nano_id, r.content);
      }
    } catch (e) {
      noteLog.warn("Private reindex for Hyphe failed", e);
    }
  }

  static async _storeEmbedding(root: Root, noteId: string, content: string): Promise<number[] | null> {
    const { ai, vectorize } = root;
    if (!ai || !vectorize) return null;
    try {
      const result = await ai.run("@cf/baai/bge-base-en-v1.5", {
        text: content.substring(0, 5000),
      });
      if (result?.data?.[0]) {
        await vectorize.upsert([
          {
            id: noteId,
            values: result.data[0],
            metadata: { updated_at: new Date().toISOString() },
          },
        ]);
        return result.data[0];
      }
    } catch (e) {
      noteLog.warn("Embedding failed", e);
    }
    return null;
  }

  // Remove a note's Vectorize embedding (stored under the nano_id in
  // _storeEmbedding). Called on destroy so a deleted note stops surfacing as a
  // related note in Mycelium.
  static async _deleteEmbedding(root: Root, noteId: string) {
    const { vectorize } = root;
    if (!vectorize) return;
    try {
      await vectorize.deleteByIds([noteId]);
    } catch (e) {
      noteLog.warn("Embedding delete failed", e);
    }
  }

  static async _storeEdges(
    db: D1Database,
    sourceId: string,
    sourceOwnerId: string | null,
    content: string,
  ) {
    await db
      .prepare("DELETE FROM edges WHERE source_id = ?")
      .bind(sourceId)
      .run();
    const links = Note.getLinks(content);
    if (links.length === 0) return;

    for (const link of links) {
      try {
        let targetOwnerId: string | null = null;
        if (link.targetOwner) {
          const userRow = await db
            .prepare('SELECT id FROM "user" WHERE username = ?')
            .bind(link.targetOwner)
            .first();
          targetOwnerId = (userRow as any)?.id || null;
        } else if (!link.isAnonymous && !link.isNanoId) {
          targetOwnerId = sourceOwnerId;
        }
        await db
          .prepare(
            `
                  INSERT INTO edges (source_id, target_slug, target_owner_id, created_at)
                  VALUES (?, ?, ?, datetime('now'))
                  ON CONFLICT (source_id, target_slug, target_owner_id) DO NOTHING
              `,
          )
          .bind(sourceId, link.targetSlug, targetOwnerId)
          .run();
      } catch (e) {}
    }
  }

  // ===========================================================================
  // INSTANCE METHODS (The Flower)
  // ===========================================================================

  private _computeMetadata() {
    if (!this.raw) {
      this.raw = {} as any;
    }

    const {
      nano_id: nanoId,
      owner_id: ownerId,
      username,
      slug,
      expires_at,
      custom_domain,
      custom_domain_verified,
    } = this.raw;

    const isAnonymous = !ownerId || ownerId === Author.ANONYMOUS_ID;

    // 1. Canonical URL — relative, always "/@username"-prefixed (or
    // "/a"-prefixed). Deliberately viewer-origin-agnostic: this is used as
    // a same-origin relative link, and "/@username/slug" resolves
    // correctly no matter which domain served the current page.
    const urlPrefix = isAnonymous
      ? "/a"
      : username
        ? `/@${username.replace("@", "")}`
        : `/@${ownerId}`;

    // Use the slug even when it's "" — that's the root note (@user), whose
    // canonical IS the profile URL (urlPrefix). `?? nanoId` only fills in when
    // slug is genuinely absent (undefined), not for the empty root slug.
    const identifier = isAnonymous ? nanoId : slug ?? nanoId;
    const path = identifier ? `${urlPrefix}/${identifier}` : urlPrefix;

    // 2. Short, Canonical, Share and Absolute URLs
    const absoluteBase = Author.getPublicBaseUrl({
      custom_domain,
      custom_domain_verified,
    });
    // The absolute/share path drops "/@username" when the author has a
    // verified custom domain — their root serves notes directly, and the
    // domain itself already disambiguates ownership (unlike the relative
    // `path` above, which must stay origin-agnostic).
    const isPersonalDomain = Author.isNotePersonalToOwnDomain({
      custom_domain,
      custom_domain_verified,
    });
    const absolutePath = isPersonalDomain
      ? identifier
        ? `/${identifier}`
        : "/"
      : path;
    this.raw.url = {
      short: nanoId ? `/${nanoId}` : path,
      canonical: path,
      share: nanoId
        ? `https://${SHORT_DOMAIN}/${nanoId}`
        : `${absoluteBase}${absolutePath}`,
      absolute: `${absoluteBase}${absolutePath}`,
    };

    // 3. Expiry
    if (expires_at) {
      const expiration = new Date(expires_at);
      const diffMs = expiration.getTime() - Date.now();
      this.raw.daysRemaining = Math.max(
        0,
        Math.ceil(diffMs / (1000 * 60 * 60 * 24)),
      );
    }

    // 4. Default Author Sync
    if (!this.raw.author) {
      this.raw.author = {
        id: ownerId || "1",
        username: username || (isAnonymous ? "anonymous" : `user-${ownerId}`),
        custom_domain,
        custom_domain_verified,
        createdAt: this.raw.created_at || new Date().toISOString(),
        updatedAt: this.raw.updated_at || new Date().toISOString(),
      };
    }

    // 5. Hydrate Frontmatter
    if (typeof this.raw.frontmatter === "string") {
      try {
        this.raw.frontmatter = JSON.parse(this.raw.frontmatter as string);
      } catch {
        this.raw.frontmatter = {};
      }
    }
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
    try {
      const params: any[] = [];
      let query =
        `SELECT n.*, u.username, u.custom_domain, u.custom_domain_verified FROM notes n LEFT JOIN "user" u ON n.owner_id = u.id WHERE n.visibility = 'public' AND ${GARDEN_IS_LIVE_EXPR} AND (n.expires_at IS NULL OR n.expires_at > datetime('now'))`;

      if (ownerId) {
        query += " AND n.owner_id = ?";
        params.push(ownerId);
      } else {
        query += ` AND NOT (
          EXISTS (
            SELECT 1 FROM "user" u2
            WHERE u2.id = n.owner_id
              AND u2.tier = 'paid'
              AND json_extract(u2.settings, '$.profileDefaults.mycelium') = false
          )
        )`;
      }

      query += " ORDER BY RANDOM() LIMIT 1";

      const result = await root.db
        .prepare(query)
        .bind(...params)
        .first();

      if (!result) return null;

      return new Note(root, result as any);
    } catch (e) {
      noteLog.error("Wander failed", e);
      return null;
    }
  }

  static async feed(
    root: Root,
    options: {
      limit?: number;
      offset?: number;
      sort?: "recent" | "popular";
    } = {},
  ): Promise<{ notes: Note[]; total: number; hasMore: boolean }> {
    const { sort = "recent", limit = 20, offset = 0 } = options;
    const garden = root.garden; // access via root properties if needed, or assume global context

    try {
      const ownerId = garden?.owner?.raw?.id ?? null;
      const myceliumFilter = ownerId
        ? ""
        : `AND NOT (
             EXISTS (
               SELECT 1 FROM "user" u2
               WHERE u2.id = n.owner_id
                 AND u2.tier = 'paid'
                 AND json_extract(u2.settings, '$.profileDefaults.mycelium') = false
             )
           )`;

      const countResult = await root.db
        .prepare(
          `SELECT COUNT(*) as count
           FROM notes n
           WHERE n.visibility = 'public'
           AND ${GARDEN_IS_LIVE_EXPR}
           AND (n.expires_at IS NULL OR n.expires_at > datetime('now'))
           ${ownerId ? `AND n.owner_id = ?` : ""}
           ${myceliumFilter}`,
        )
        .bind(...(ownerId ? [ownerId] : []))
        .first();
      const total = (countResult as any)?.count || 0;

      const orderBy =
        sort === "popular"
          ? `n.views DESC, ${GARDEN_ORDER_EXPR} DESC`
          : `${GARDEN_ORDER_EXPR} DESC`;

      const sql = `
        SELECT n.*, u.username, u.custom_domain, u.custom_domain_verified
        FROM notes n
        LEFT JOIN "user" u ON n.owner_id = u.id
        WHERE n.visibility = 'public'
        AND ${GARDEN_IS_LIVE_EXPR}
        AND (n.expires_at IS NULL OR n.expires_at > datetime('now'))
        ${ownerId ? `AND n.owner_id = ?` : ""}
        ${myceliumFilter}
        ORDER BY ${orderBy}
        LIMIT ? OFFSET ?
      `;

      const binds = ownerId ? [ownerId, limit, offset] : [limit, offset];
      const result = await root.db.prepare(sql).bind(...binds).all();

      const notes = (result.results || []).map(
        (row: any) => new Note(root, row),
      );
      const hasMore = offset + limit < total;

      return { notes, total, hasMore };
    } catch (error: any) {
      noteLog.error("Feed fetch failed", { error: error.message });
      throw new Error(`Note feed failed: ${error.message}`);
    }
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
    const ownerId = options.ownerId;
    const { visibility, search, limit = 20, offset = 0 } = options;

    try {
      const conditions = ["1=1"];
      const params: any[] = [];

      if (ownerId) {
        conditions.push("n.owner_id = ?");
        params.push(ownerId);
      }

      if (visibility === "all") {
        // no visibility filter — caller is responsible for ensuring access rights
      } else if (visibility) {
        conditions.push("n.visibility = ?");
        params.push(visibility);
      } else {
        conditions.push("n.visibility = 'public'");
      }

      // "all" is the owner's own management view (@[username].astro passes
      // it for the logged-in author) — it must show the schedule, not hide
      // it. Every other caller here IS a public listing.
      if (visibility !== "all") {
        conditions.push(GARDEN_IS_LIVE_EXPR);
      }

      conditions.push(
        "(n.expires_at IS NULL OR n.expires_at > datetime('now'))",
      );

      if (search) {
        conditions.push("n.title LIKE ?");
        params.push(`%${search}%`);
      }

      const whereClause = conditions.join(" AND ");

      const countResult = await root.db
        .prepare(
          `SELECT COUNT(*) as count FROM notes n WHERE ${whereClause}`,
        )
        .bind(...params)
        .first();
      const total = (countResult as any)?.count || 0;

      const sql = `
        SELECT n.*, u.username, u.custom_domain, u.custom_domain_verified
        FROM notes n
        LEFT JOIN "user" u ON n.owner_id = u.id
        WHERE ${whereClause}
        ORDER BY ${GARDEN_ORDER_EXPR} DESC
        LIMIT ? OFFSET ?
      `;

      const result = await root.db
        .prepare(sql)
        .bind(...params, limit, offset)
        .all();

      const notes = (result.results || []).map(
        (row: any) => new Note(root, row),
      );
      const hasMore = offset + limit < total;

      return { notes, total, hasMore };
    } catch (error: any) {
      noteLog.error("Browse failed", { error: error.message });
      throw new Error(`Note browse failed: ${error.message}`);
    }
  }

  static async daily(root: Root): Promise<Note | null> {
    try {
      const myceliumFilter = `AND NOT (
        EXISTS (
          SELECT 1 FROM "user" u2
          WHERE u2.id = n.owner_id
            AND u2.tier = 'paid'
            AND json_extract(u2.settings, '$.profileDefaults.mycelium') = false
        )
      )`;

      // Find today's most popular public note
      const result = await root.db
        .prepare(
          `SELECT n.*, u.username, u.custom_domain, u.custom_domain_verified
           FROM notes n
           LEFT JOIN "user" u ON n.owner_id = u.id
           WHERE n.visibility = 'public'
           AND date(n.created_at) = date('now')
           AND (n.expires_at IS NULL OR n.expires_at > datetime('now'))
           ${myceliumFilter}
           ORDER BY n.views DESC
           LIMIT 1`,
        )
        .first();

      if (!result) {
        // Fallback to ANY note from today if view count is low
        const fallback = await root.db
          .prepare(
            `SELECT n.*, u.username, u.custom_domain, u.custom_domain_verified
             FROM notes n
             LEFT JOIN "user" u ON n.owner_id = u.id
             WHERE n.visibility = 'public'
             AND date(n.created_at) = date('now')
             AND (n.expires_at IS NULL OR n.expires_at > datetime('now'))
             ${myceliumFilter}
             LIMIT 1`,
          )
          .first();

        if (!fallback) return null;
        return new Note(root, fallback as any);
      }

      return new Note(root, result as any);
    } catch (error: any) {
      noteLog.error("Daily note fetch failed", { error: error.message });
      return null;
    }
  }

  static async stats(root: Root): Promise<{
    totalNotes: number;
    publicNotes: number;
    totalConnections: number;
    averageConnections: number;
  }> {
    try {
      const totalNotesResult = await root.db
        .prepare("SELECT COUNT(*) as count FROM notes")
        .first();

      const publicNotesResult = await root.db
        .prepare(
          `SELECT COUNT(*) as count FROM notes
           WHERE visibility = 'public'
           AND (expires_at IS NULL OR expires_at > datetime('now'))
           AND NOT (
             EXISTS (
               SELECT 1 FROM "user" u
               WHERE u.id = owner_id
                 AND u.tier = 'paid'
                 AND json_extract(u.settings, '$.profileDefaults.mycelium') = false
             )
           )`,
        )
        .first();

      const connectionsResult = await root.db
        .prepare("SELECT COUNT(*) as count FROM edges")
        .first();

      const totalNotes = (totalNotesResult as any)?.count || 0;
      const publicNotes = (publicNotesResult as any)?.count || 0;
      const totalConnections = (connectionsResult as any)?.count || 0;
      const averageConnections =
        totalNotes > 0 ? totalConnections / totalNotes : 0;

      return {
        totalNotes,
        publicNotes,
        totalConnections,
        averageConnections: Math.round(averageConnections * 100) / 100,
      };
    } catch (error: any) {
      noteLog.error("Stats fetch failed", { error: error.message });
      return {
        totalNotes: 0,
        publicNotes: 0,
        totalConnections: 0,
        averageConnections: 0,
      };
    }
  }

  static async search(
    root: Root,
    query: string,
    options: { limit?: number; offset?: number; ownerId?: number } = {},
  ): Promise<Note[]> {
    const ownerId = options.ownerId;
    const limit = options.limit ?? 20;
    const offset = options.offset ?? 0;

    try {
      const ownerCondition = ownerId ? "AND owner_id = ?" : "";
      const myceliumFilter = ownerId
        ? ""
        : `AND (u.tier != 'paid' OR u.tier IS NULL OR COALESCE(json_extract(u.settings, '$.profileDefaults.mycelium'), 1) != 0)`;

      const sql = `
        SELECT n.*, u.username, u.custom_domain, u.custom_domain_verified
        FROM notes n
        LEFT JOIN "user" u ON n.owner_id = u.id
        WHERE (n.title LIKE ? OR n.content LIKE ?)
        ${ownerCondition}
        ${myceliumFilter}
        AND n.visibility = 'public'
        AND ${GARDEN_IS_LIVE_EXPR}
        AND (n.expires_at IS NULL OR n.expires_at > datetime('now'))
        ORDER BY ${GARDEN_ORDER_EXPR} DESC
        LIMIT ? OFFSET ?
      `;

      const params = [
        `%${query}%`,
        `%${query}%`,
        ...(ownerId ? [ownerId] : []),
        limit,
        offset,
      ];

      const result = await root.db
        .prepare(sql)
        .bind(...params)
        .all();

      return (result.results || []).map((row: any) => new Note(root, row));
    } catch (error: any) {
      noteLog.error("Search failed", { error: error.message, query });
      throw new Error(`Note search failed: ${error.message}`);
    }
  }

  // ===========================================================================
  // STATIC UTILS (Links, etc)
  // ===========================================================================

  static normalizeTargetSlug(target: string) {
    if (!target) return "";
    let normalized = target.trim();
    try {
      normalized = decodeURIComponent(normalized);
    } catch (e) {}
    normalized = normalized.replace(/\.mdx?$/i, "");
    normalized = normalized.replace(/\.html?$/i, "");
    normalized = normalized.replace(/^\.\.\//g, "");
    normalized = normalized.replace(/^\.\//g, "");
    normalized = normalized.replace(/^\/+|\/+$/g, "");
    if (!normalized) return "";

    const segments = normalized.split("/").map((segment) => slugify(segment));
    return segments.filter(Boolean).join("/");
  }

  static parseWikiLinkToken(token: string) {
    let target = token;
    let display = token;

    if (token && token.includes("|")) {
      // Wiki syntax is [[target|display]] — target BEFORE the pipe, display
      // AFTER. This was reversed, so piped links resolved the wrong slug (the
      // display text) and rendered as broken even when the target note existed.
      const pipeIndex = token.indexOf("|");
      target = token.slice(0, pipeIndex).trim();
      display = token.slice(pipeIndex + 1).trim();
    }

    let username;
    let isAnonymousLink = false;
    let isNanoIdLink = false;
    let slug = target.trim();

    if (slug.startsWith("@")) {
      const parts = slug.split("/");
      if (parts.length > 1) {
        const possibleGardenername = parts[0].substring(1).trim();
        const possibleSlug = parts.slice(1).join("/").trim();
        if (possibleGardenername && possibleSlug) {
          username = possibleGardenername;
          slug = possibleSlug;
        }
      }
    } else if (slug.startsWith("a/") || slug.startsWith("/a/")) {
      isAnonymousLink = true;
      slug = slug.replace(/^\/a\//, "").replace(/^a\//, "");
    } else if (isNanoId(slug)) {
      isNanoIdLink = true;
    }

    return {
      slug: isNanoIdLink ? slug : Note.normalizeTargetSlug(slug),
      username,
      isCrossGardener: Boolean(username),
      isAnonymous: isAnonymousLink,
      isNanoId: isNanoIdLink,
      display: display.trim(),
    };
  }

  static extractWikiLinks(content: string) {
    if (!content) return [];
    const regex = Note.WIKI_LINK_REGEX;
    regex.lastIndex = 0;
    const links: any[] = [];
    let match;

    while ((match = regex.exec(content)) !== null) {
      const token = match[1];
      const parsed = Note.parseWikiLinkToken(token);
      links.push({
        raw: match[0],
        ...parsed,
      });
    }

    return links;
  }

  static extractMarkdownLinks(content: string) {
    if (!content) return [];
    const regex = Note.MARKDOWN_LINK_REGEX;
    regex.lastIndex = 0;
    const links: any[] = [];
    let match;
    while ((match = regex.exec(content)) !== null) {
      const text = match[1];
      const url = match[2].trim();
      if (/^(https?:|mailto:|tel:|#)/i.test(url)) continue;
      links.push({ text, url });
    }
    return links;
  }

  static getLinks(content: string) {
    if (!content) return [];
    const allLinks: any[] = [];

    const wikiLinkTokens = Note.extractWikiLinks(content);
    wikiLinkTokens.forEach((link) => {
      allLinks.push({
        targetSlug: link.slug,
        targetOwner: link.username || null,
        isAnonymous: link.isAnonymous || false,
        isNanoId: link.isNanoId || false,
        display: link.display,
        type: "wiki",
      });
    });

    const markdownLinks = Note.extractMarkdownLinks(content);
    markdownLinks.forEach((link) => {
      let targetOwner = null;
      let isAnonymousLink = false;
      let isNanoIdLink = false;
      let targetSlug = link.url.trim();

      if (targetSlug.startsWith("@")) {
        const parts = targetSlug.split("/");
        if (parts.length > 1) {
          targetOwner = parts[0].substring(1);
          targetSlug = parts.slice(1).join("/");
        } else return;
      } else if (targetSlug.startsWith("a/") || targetSlug.startsWith("/a/")) {
        isAnonymousLink = true;
        targetSlug = targetSlug.replace(/^\/a\//, "").replace(/^a\//, "");
      } else if (isNanoId(targetSlug)) {
        isNanoIdLink = true;
      }

      const normalized = isNanoIdLink
        ? targetSlug
        : Note.normalizeTargetSlug(targetSlug);
      if (!normalized) return;

      allLinks.push({
        targetSlug: normalized,
        targetOwner,
        isAnonymous: isAnonymousLink,
        isNanoId: isNanoIdLink,
        display: link.text,
        type: "markdown",
      });
    });

    return allLinks;
  }

  static async resolveLinks(
    root: Root,
    links: string[],
    ownerId: string | null,
  ): Promise<{ validLinks: Map<string, string>; privateLinks: Set<string> }> {
    const { db } = root;
    if (!links || links.length === 0) return { validLinks: new Map(), privateLinks: new Set() };

    const validLinks = new Map<string, string>();
    const privateLinks = new Set<string>();
    const uniqueSlugs = [
      ...new Set(links.map((l) => Note.normalizeTargetSlug(l))),
    ];

    if (uniqueSlugs.length === 0) return { validLinks, privateLinks };

    try {
      const placeholders = uniqueSlugs.map(() => "?").join(",");
      // Query without visibility restrictions to detect if a private target note exists
      const query = `
        SELECT n.nano_id, n.slug, n.owner_id, n.visibility, u.username, u.custom_domain, u.custom_domain_verified
        FROM notes n
        LEFT JOIN "user" u ON n.owner_id = u.id
        WHERE n.slug IN (${placeholders})
      `;

      const { results } = await db
        .prepare(query)
        .bind(...uniqueSlugs)
        .all();

      if (results && results.length > 0) {
        for (const row of results) {
          const r = row as any;
          const isAnonymous = !r.owner_id || r.owner_id === Author.ANONYMOUS_ID;

          // Check if the current viewer is the owner of the note/garden
          const viewerId = root.user?.raw?.id;
          const isOwner = viewerId && viewerId === ownerId;
          const isPrivate = r.visibility === "private";

          if (isPrivate && !isOwner) {
            // Target exists but is private to the visitor -> mark as privateLink
            privateLinks.add(r.slug);
          } else {
            // Accessible (public, unlisted, or owned private note)
            if (isAnonymous) {
              validLinks.set(r.slug, `/a/${r.nano_id}`);
            } else if (root.garden?.isPersonal && r.owner_id === root.garden.owner?.raw.id) {
              // Same-page, same-domain wikilink within the viewer's own
              // garden — relative is correct and simplest.
              validLinks.set(r.slug, `/${r.slug}`);
            } else {
              // Cross-author wikilink embedded in note content — canonical
              // to the TARGET author's own domain, not the current page's.
              validLinks.set(
                r.slug,
                Author.getNoteUrl(r, r.slug, {
                  isPersonal: Author.isNotePersonalToOwnDomain(r),
                }),
              );
            }
          }
        }
      }
    } catch (err) {
      console.error("Failed to resolve links:", err);
    }

    return { validLinks, privateLinks };
  }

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
  static calculateContentScore(content: string, title: string): number {
    if (!content) return 0;
    let score = 10;
    const cleanContent = content.replace(Note.RE_FRONTMATTER, "").trim();
    if (!cleanContent) return 0;

    const length = cleanContent.length;
    if (length < 50) score += 0;
    else if (length < 200) score += 8;
    else if (length < 500) score += 16;
    else if (length < 1500) score += 24;
    else score += 30;

    const h1Count = (cleanContent.match(Note.RE_H1) || []).length;
    if (h1Count > 0) score += 5;

    if (Note.RE_LINK.test(cleanContent)) score += 4; // Links
    if (Note.RE_WIKILINK.test(cleanContent)) score += 4; // Wikilinks

    if (title && title.length > 5 && !title.includes("Untitled")) {
      score += 10;
    }

    return Math.min(100, score);
  }

  // ── Inline style token mapping ─────────────────────────────────
  //
  // Data-driven mapping from frontmatter keys → CSS custom properties.
  // Ported from the portfolio app's TOKEN_MAP system.
  //
  // Design principle: FM key === CSS property name minus the `--` prefix.
  // Legacy keys with different names are aliased below.
  //
  // Each token carries a sanitizer tag so we apply the right security
  // filter — this is user-generated content running on Cloudflare Workers.

  // Token definitions imported from @stnd/utils/theme-tokens (single source of truth)

  /** Sanitize a value based on the token type */
  private static _sanitize(
    value: unknown,
    canonicalKey: string,
  ): string | null {
    if (value == null || value === "") return null;

    // Quoted tokens (font families)
    if (QUOTED_TOKEN_SET.has(canonicalKey)) {
      return sanitizeCssFontFamily(String(value));
    }

    // Raw tokens — look up sanitizer type
    const sanitizer = RAW_SANITIZER_MAP.get(canonicalKey);
    switch (sanitizer) {
      case "color":
        return sanitizeCssColor(String(value));
      case "number":
        return sanitizeCssNumber(value as string | number);
      case "value":
        return sanitizeCssValue(value as string | number);
      default:
        // Unknown canonical key (shouldn't happen) — reject for safety
        return null;
    }
  }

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

  /**
   * Read garden-wide design defaults from a joined owner `settings` JSON string
   * (the cache written by syncProfileDefaultsCache at root-note save). Returns
   * the object when the `profileDefaults` key exists — even `{}`, meaning "no
   * defaults, but the cache IS warm" — and null when absent, so the caller
   * knows to fall back to a live profile-note read.
   */
  private static _cachedProfileDefaults(
    ownerSettings: unknown,
  ): Record<string, unknown> | null {
    if (typeof ownerSettings !== "string" || !ownerSettings) return null;
    try {
      const parsed = JSON.parse(ownerSettings);
      const d = parsed?.profileDefaults;
      return d && typeof d === "object" ? (d as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }

  /**
   * Keep the owner's derived caches in sync when their root note (slug "") is
   * saved, moved, or removed:
   *   1. design defaults → `user.settings.profileDefaults` (read at render by
   *      _cachedProfileDefaults instead of loading the profile note each time);
   *   2. garden CSS → the ```css block(s) in the profile note body are stored in
   *      `user.custom_css`, served by /api/users/:id/custom.css, and injected by
   *      Base ONLY on an isolated origin (custom domain / subdomain) — file-over-
   *      app "CSS Zen Garden", safe because the CSS only reaches the owner's own
   *      origin.
   * No-op unless the old OR new slug is the root.
   */
  private static async syncProfileDefaultsCache(
    root: Root,
    ownerId: string | null | undefined,
    oldSlug: string | null,
    newSlug: string,
    frontmatter: any,
    content?: string,
  ): Promise<void> {
    if (!ownerId) return;
    const wasRoot = oldSlug === "";
    const isRoot = newSlug === "";
    if (!wasRoot && !isRoot) return;
    try {
      // isRoot → store this root note's defaults + CSS; moved-away/deleted →
      // clear both (empty values the render/inject paths trust over stale data).
      let defaults: Record<string, unknown> = {};
      let css = "";
      if (isRoot) {
        const { extractDesignDefaults } = await import(
          "@stnd/utils/profile-schema"
        );
        defaults = extractDesignDefaults(frontmatter) || {};
        css = Note._extractProfileCss(content);
      }
      const Author = (await import("./Author")).default;
      const author = await Author.findById(root, ownerId);
      if (author) {
        await author.setSetting("profileDefaults", defaults);
        await author.setCustomCss(css);
      }
    } catch (e: any) {
      noteLog.warn("Failed to sync profile note caches", {
        ownerId,
        error: e?.message,
      });
    }
  }

  /**
   * Pull the concatenated ```css fenced block(s) out of a profile note body —
   * that CSS becomes the author's garden CSS (`user.custom_css`). Returns "" when
   * there's no content or no css block (which clears any previously stored CSS).
   */
  private static _extractProfileCss(content?: string): string {
    if (!content) return "";
    const blocks = [
      ...content.matchAll(/```css\b[^\n]*\n([\s\S]*?)```/gi),
    ].map((m) => m[1]);
    return blocks.join("\n").trim();
  }

  /**
   * Resolve a note's slug from frontmatter — `permalink` wins over `slug`,
   * both with surrounding slashes stripped (mirrors the vault loader's
   * resolveSlug). `permalink: "/"` → "" — the author's root note (@user).
   * Returns `fallback` when neither key is present. The single source of slug
   * resolution so the publish route and Note.create never diverge.
   */
  static resolveFrontmatterSlug(
    frontmatter: any,
    fallback?: string,
  ): string | undefined {
    const v = frontmatter?.permalink ?? frontmatter?.slug;
    if (v != null) return String(v).replace(/^\/+|\/+$/g, "");
    return fallback;
  }

  get inlineStyle(): string {
    // Author garden-wide design defaults (from the profile note) cascade UNDER
    // this note's own frontmatter — the note wins per-key. `_designDefaults` is
    // populated by render(); empty in card / pre-render contexts.
    const frontmatter = this.raw.frontmatter || {};
    const hasExplicitTheme = frontmatter.theme && frontmatter.theme !== "";
    const fm = {
      ...(hasExplicitTheme ? {} : ((this.raw._designDefaults as Record<string, unknown>) || {})),
      ...frontmatter,
    };
    const seen = new Set<string>();
    const parts: string[] = [];

    // Helper: emit a CSS declaration if the value passes sanitization
    const emit = (canonicalKey: string, rawValue: unknown) => {
      if (seen.has(canonicalKey)) return; // first writer wins
      const safe = Note._sanitize(rawValue, canonicalKey);
      if (!safe) return;

      // Font families get quoted in output
      if (QUOTED_TOKEN_SET.has(canonicalKey)) {
        const clean = String(safe).replace(/^["']|["']$/g, "");
        parts.push(`--${canonicalKey}: "${clean}"`);
      } else {
        parts.push(`--${canonicalKey}: ${safe}`);
      }
      seen.add(canonicalKey);
    };

    // 1. Raw tokens (1:1 mapping, canonical names)
    for (const [key] of TOKEN_MAP_RAW) {
      emit(key, fm[key]);
    }

    // 2. Quoted tokens (font families)
    for (const key of TOKEN_MAP_QUOTED) {
      emit(key, fm[key]);
    }

    return parts.join("; ");
  }

  // ── Sensitive frontmatter stripping ───────────────────────────────
  //
  // Keys listed here are removed from frontmatter before it reaches
  // the client (render output, API responses, RSS).

  private static readonly SENSITIVE_FM_KEYS = new Set(["password"]);

  /** Return a shallow copy of `fm` with sensitive keys removed. */
  private static _stripSensitiveFrontmatter(
    fm: Record<string, any> | undefined,
  ): Record<string, any> | undefined {
    if (!fm) return fm;
    let hasSensitive = false;
    for (const key of Note.SENSITIVE_FM_KEYS) {
      if (key in fm) { hasSensitive = true; break; }
    }
    if (!hasSensitive) return fm;
    const clean = { ...fm };
    for (const key of Note.SENSITIVE_FM_KEYS) delete clean[key];
    return clean;
  }

  // ── Backward-compatible aliases (garden metaphors → CRUD names) ──────────
  static readonly plant = Note.create;
  static readonly water = Note.update;
  static readonly uproot = Note.destroy;
}
