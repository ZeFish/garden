import { MAX_KEYS_PER_APP } from "./connectedApps";
import type Garden from "./Garden";
import type Root from "./Root";
import type { Note } from "./Note";
import { generateShortId } from "@stnd/utils";
import Log from "@stnd/log";
import { gardenIsLiveExpr } from "./publish";

const authorLog = Log({ scope: "Author" });

/**
 * Author data (full profile and settings)
 */
export interface AuthorData {
  id: string;
  username: string;
  email?: string;
  role?: string;
  tier?: string;
  api_key_hash?: string;
  stripe_customer_id?: string;
  custom_domain?: string;
  custom_domain_verified?: boolean;
  custom_domain_verification_token?: string;
  custom_domain_verified_at?: string;
  email_address?: string;
  email_token?: string;
  custom_css?: string;
  custom_css_etag?: string;
  settings?: string;
  createdAt: number | string;
  updatedAt: number | string;
  // Computed fields
  url?: {
    profile: string;
    rss: string;
    feed: string;
  };
  isAnonymous?: boolean;
  displayName?: string;
  isPaying?: boolean;
}

export default class Author {
  // ============================================================================
  // CONSTANTS
  // ============================================================================

  /**
   * Anonymous User ID
   * User ID "anonymous-system-user" is reserved for anonymous/temporary notes.
   * These notes expire after 7 days unless claimed by a user.
   */
  static readonly ANONYMOUS_ID = "anonymous-system-user";

  // ============================================================================
  // VALIDATION
  // ============================================================================

  /**
   * Validate email address
   */
  static validateEmail(email: string): string {
    if (!email || typeof email !== "string") {
      throw new Error("Email is required");
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      throw new Error("Invalid email format");
    }
    if (email.length > 254) {
      throw new Error("Email too long");
    }
    return email.toLowerCase().trim();
  }

  /**
   * Names nobody can claim: the project's own (`utopie` is not in the list on
   * purpose: it is the name of the free example garden, claimed through the
   * normal sign-up), the roles that look official,
   * and the words that would make an address read like a page of the site.
   */
  static readonly RESERVED_USERNAMES = new Set([
    "admin", "administrator", "root", "system", "staff", "moderator", "mod",
    "support", "help", "security", "abuse", "postmaster", "webmaster", "noreply",
    "standard", "stnd", "garden", "standardgarden", "standard-garden",
    "official", "team", "anonymous", "null", "undefined",
    "api", "app", "www", "mail", "blog", "guide", "docs", "pro", "pricing",
    "login", "logout", "signin", "signup", "connect", "account", "settings",
  ]);

  static isReservedUsername(username: string): boolean {
    return Author.RESERVED_USERNAMES.has(String(username).trim().toLowerCase());
  }

  /**
   * Validate username: returns the form that is stored and compared (always
   * lowercase, so `Francis` and `francis` are one name).
   */
  static validateUsername(username: string): string {
    if (!username || typeof username !== "string") {
      throw new Error("Username is required");
    }
    const trimmed = username.trim();
    if (trimmed.length < 3 || trimmed.length > 30) {
      throw new Error("Username must be 3-30 characters");
    }
    if (!/^[a-zA-Z0-9_-]+$/.test(trimmed)) {
      throw new Error(
        "Username can only contain letters, numbers, underscores, and hyphens",
      );
    }
    if (Author.isReservedUsername(trimmed)) {
      throw new Error("This username is reserved");
    }
    return trimmed.toLowerCase();
  }

  // ============================================================================
  // BUSINESS LOGIC
  // ============================================================================

  /**
   * Validate that this author has paid tier
   * @returns {{valid: boolean, error: string|null}}
   */
  validatePaidTier(): { valid: boolean; error: string | null } {
    if (this.raw.isPaying) {
      return { valid: true, error: null };
    }

    return {
      valid: false,
      error: "This feature is only available for paid users",
    };
  }

  private root: Root;
  public raw: AuthorData;

  constructor(root: Root, raw: AuthorData) {
    this.root = root;
    this.raw = raw;
    // Compute URL data
    const cleanUsername = (this.raw.username || "").replace("@", "");
    this.raw.url = {
      profile: `/@${cleanUsername}`,
      rss: `/feed/@${cleanUsername}`,
      feed: `/feed/@${cleanUsername}`,
    };

    // Compute status
    this.raw.isAnonymous = this.raw.id === Author.ANONYMOUS_ID;

    // Compute display name
    this.raw.displayName = this.raw.username || `Author ${this.raw.id}`;

    // Compute paid status
    this.raw.isPaying = this.raw.tier === "paid";
  }

  // ============================================================================
  // IDENTITY & GETTERS
  // ============================================================================

  /**
   * Get author ID (convenience accessor)
   */
  get id(): string {
    return this.raw.id;
  }

  /**
   * Static helper for display names
   */
  static getPublicDisplayName(data: Partial<AuthorData>): string {
    return data.displayName || data.username || `Author ${data.id}`;
  }

  /** Author's own canonical origin: verified custom domain, else standard.garden. */
  static readonly STANDARD_ORIGIN = "https://standard.garden";

  static getPublicBaseUrl(
    author: Pick<AuthorData, "custom_domain" | "custom_domain_verified"> | null | undefined,
  ): string {
    if (import.meta.env?.DEV) {
      return "";
    }
    if (author?.custom_domain && author.custom_domain_verified) {
      return `https://${author.custom_domain}`;
    }
    return Author.STANDARD_ORIGIN;
  }

  /**
   * Canonical profile URL for an author (absolute).
   */
  static getProfileUrl(
    author: Pick<AuthorData, "custom_domain" | "custom_domain_verified"> & {
      username?: string;
      id?: string;
    },
  ): string {
    const base = Author.getPublicBaseUrl(author);
    const uname = (author.username || `user-${author.id}`).replace("@", "");
    return `${base}/@${uname}`;
  }

  /**
   * Canonical note URL for a note owned by `author`. Intrinsic to
   * (author, slug) — NOT dependent on who is viewing or what page linked
   * here. `opts.isPersonal` = author has a verified custom domain, so the
   * root serves `/slug` instead of `/@username/slug`.
   */
  static getNoteUrl(
    author: Pick<AuthorData, "custom_domain" | "custom_domain_verified"> & {
      username?: string;
      id?: string;
    },
    slug: string,
    opts: { isPersonal?: boolean } = {},
  ): string {
    const base = Author.getPublicBaseUrl(author);
    if (opts.isPersonal) return slug ? `${base}/${slug}` : base;
    const uname = (author.username || `user-${author.id}`).replace("@", "");
    return slug ? `${base}/@${uname}/${slug}` : `${base}/@${uname}`;
  }

  /**
   * True when a verified custom domain means this author's notes drop the
   * "/@username" segment (their root domain serves notes directly).
   */
  static isNotePersonalToOwnDomain(
    author: Pick<AuthorData, "custom_domain" | "custom_domain_verified"> | null | undefined,
  ): boolean {
    return !!(author?.custom_domain && author.custom_domain_verified);
  }

  // ============================================================================
  // SETTINGS & METADATA
  // ============================================================================

  /**
   * Get parsed user settings
   */
  getSettings(): Record<string, any> {
    if (!this.raw.settings) return {};
    try {
      return JSON.parse(this.raw.settings);
    } catch (e: any) {
      authorLog.error("Failed to parse user settings", {
        error: e.message,
        userId: this.id,
      });
      return {};
    }
  }

  /**
   * Update a specific user setting
   */
  async setSetting(key: string, value: any): Promise<void> {
    if (!this.root?.db) throw new Error("Database required to update settings");

    const settings = this.getSettings();
    settings[key] = value;

    const settingsJson = JSON.stringify(settings);

    await this.root.db
      .prepare(
        "UPDATE \"user\" SET settings = ?, updatedAt = strftime('%s', 'now') * 1000 WHERE id = ?",
      )
      .bind(settingsJson, this.id)
      .run();

    this.raw.settings = settingsJson;
  }

  // ============================================================================
  // DESIGN & APPEARANCE (THE PRESS)
  // ============================================================================

  getCustomCss(): string | undefined {
    return this.raw.custom_css;
  }

  getCustomCssETag(): string | undefined {
    return this.raw.custom_css_etag;
  }

  /**
   * Set custom CSS for the user's garden
   */
  async setCustomCss(css: string): Promise<void> {
    if (!this.root?.db) throw new Error("Database required to update CSS");

    const sanitized = this.sanitizeCss(css);
    const etag = await this.computeETag(sanitized);

    await this.root.db
      .prepare(
        "UPDATE \"user\" SET custom_css = ?, custom_css_etag = ?, updatedAt = strftime('%s', 'now') * 1000 WHERE id = ?",
      )
      .bind(sanitized, etag, this.id)
      .run();

    this.raw.custom_css = sanitized;
    this.raw.custom_css_etag = etag;
    authorLog.info("Custom CSS updated", {
      userId: this.id,
      size: sanitized.length,
    });
  }

  private sanitizeCss(css: string): string {
    const MAX_CSS_SIZE = 50 * 1024; // 50KB limit
    let sanitized = css || "";

    if (sanitized.length > MAX_CSS_SIZE) {
      authorLog.warn("CSS truncated due to size", {
        userId: this.id,
        originalSize: sanitized.length,
      });
      sanitized = sanitized.substring(0, MAX_CSS_SIZE);
    }

    return sanitized;
  }

  private async computeETag(content: string): Promise<string> {
    const msgUint8 = new TextEncoder().encode(content);
    const hashBuffer = await crypto.subtle.digest("SHA-1", msgUint8);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  // ============================================================================
  // CUSTOM DOMAINS
  // ============================================================================

  /**
   * Set a custom domain for this user
   */
  async setCustomDomain(
    domain: string,
  ): Promise<{ success: boolean; error?: string }> {
    if (!this.root?.db) throw new Error("Database required to update domain");

    const normalized = domain.toLowerCase().trim();
    const validation = /^[a-z0-9]+([\-\.]{1}[a-z0-9]+)*\.[a-z]{2,5}$/.test(
      normalized,
    );

    if (!validation) {
      return { success: false, error: "Invalid domain format" };
    }

    const verificationToken = `std_verify_${generateShortId(16)}`;

    await this.root.db
      .prepare(
        "UPDATE \"user\" SET custom_domain = ?, custom_domain_verified = 0, custom_domain_verification_token = ?, updatedAt = strftime('%s', 'now') * 1000 WHERE id = ?",
      )
      .bind(normalized, verificationToken, this.id)
      .run();

    this.raw.custom_domain = normalized;
    this.raw.custom_domain_verified = false;
    this.raw.custom_domain_verification_token = verificationToken;

    // Cloudflare for SaaS API provisioning
    const cfToken = this.root.env?.CLOUDFLARE_API_TOKEN;
    const cfZoneId = this.root.env?.CLOUDFLARE_ZONE_ID;
    if (cfToken && cfZoneId) {
      try {
        const url = `https://api.cloudflare.com/client/v4/zones/${cfZoneId}/custom_hostnames`;
        const cfRes = await fetch(url, {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${cfToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            hostname: normalized,
            ssl: { method: "txt", type: "dv" },
          }),
        });
        const cfData = (await cfRes.json()) as any;
        if (!cfRes.ok || !cfData.success) {
          const errorMsg = cfData.errors?.map((e: any) => e.message).join(", ") || "Unknown Cloudflare error";
          authorLog.error("Cloudflare custom hostname add failed, rolling back DB:", errorMsg);
          await this.removeCustomDomain();
          return { success: false, error: `Cloudflare provisioning failed: Cloudflare API error: ${errorMsg}` };
        }
      } catch (cfErr: any) {
        authorLog.error("Cloudflare provisioning exception, rolling back DB:", cfErr);
        await this.removeCustomDomain();
        return { success: false, error: cfErr.message };
      }
    }

    authorLog.info("Custom domain requested", {
      userId: this.id,
      domain: normalized,
    });

    return { success: true };
  }

  async verifyCustomDomain(): Promise<boolean> {
    // Note: Actual DNS verification happens in a background worker or server action
    // This method just updates the status in the DB once verified.
    if (!this.root?.db) throw new Error("Database required to verify domain");

    const now = new Date().toISOString();
    await this.root.db
      .prepare(
        "UPDATE \"user\" SET custom_domain_verified = 1, custom_domain_verified_at = ?, updatedAt = strftime('%s', 'now') * 1000 WHERE id = ?",
      )
      .bind(now, this.id)
      .run();

    this.raw.custom_domain_verified = true;
    this.raw.custom_domain_verified_at = now;
    authorLog.info("Custom domain verified", {
      userId: this.id,
      domain: this.raw.custom_domain,
    });
    return true;
  }

  async removeCustomDomain(): Promise<void> {
    if (!this.root?.db) throw new Error("Database required to remove domain");

    const domain = this.raw.custom_domain;
    const cfToken = this.root.env?.CLOUDFLARE_API_TOKEN;
    const cfZoneId = this.root.env?.CLOUDFLARE_ZONE_ID;

    // Delete custom hostname from Cloudflare if provisioned
    if (domain && cfToken && cfZoneId) {
      try {
        const listUrl = `https://api.cloudflare.com/client/v4/zones/${cfZoneId}/custom_hostnames?hostname=${encodeURIComponent(domain)}`;
        const listRes = await fetch(listUrl, {
          headers: { "Authorization": `Bearer ${cfToken}` },
        });
        if (listRes.ok) {
          const listData = (await listRes.json()) as any;
          if (listData.success && listData.result && listData.result.length > 0) {
            const hostnameId = listData.result[0].id;
            const deleteUrl = `https://api.cloudflare.com/client/v4/zones/${cfZoneId}/custom_hostnames/${hostnameId}`;
            await fetch(deleteUrl, {
              method: "DELETE",
              headers: { "Authorization": `Bearer ${cfToken}` },
            });
          }
        }
      } catch (cfErr: any) {
        authorLog.warn("Failed to remove custom hostname from Cloudflare:", cfErr);
      }
    }

    await this.root.db
      .prepare(
        "UPDATE \"user\" SET custom_domain = NULL, custom_domain_verified = 0, custom_domain_verification_token = NULL, custom_domain_verified_at = NULL, updatedAt = strftime('%s', 'now') * 1000 WHERE id = ?",
      )
      .bind(this.id)
      .run();

    this.raw.custom_domain = undefined;
    this.raw.custom_domain_verified = false;
    this.raw.custom_domain_verification_token = undefined;
    this.raw.custom_domain_verified_at = undefined;
    authorLog.info("Custom domain removed", { userId: this.id });
  }

  // ============================================================================
  // EMAIL CONDUIT
  // ============================================================================

  /**
   * Get or create a magic email address for the user
   */
  async getOrCreateEmailAddress(): Promise<{
    success: boolean;
    emailAddress: string;
  }> {
    if (this.raw.email_address) {
      return { success: true, emailAddress: this.raw.email_address };
    }

    const token = generateShortId(12);
    const domain = "notes.standard.garden"; // Central magic domain
    const emailAddress = `${token}@${domain}`;

    await this.root.db
      .prepare(
        "UPDATE \"user\" SET email_address = ?, email_token = ?, updatedAt = strftime('%s', 'now') * 1000 WHERE id = ?",
      )
      .bind(emailAddress, token, this.id)
      .run();

    this.raw.email_address = emailAddress;
    this.raw.email_token = token;

    return { success: true, emailAddress };
  }

  /**
   * Regenerate the magic email address
   */
  async regenerateEmailAddress(): Promise<{
    success: boolean;
    emailAddress: string;
  }> {
    const token = generateShortId(12);
    const domain = "notes.standard.garden";
    const emailAddress = `${token}@${domain}`;

    await this.root.db
      .prepare(
        "UPDATE \"user\" SET email_address = ?, email_token = ?, updatedAt = strftime('%s', 'now') * 1000 WHERE id = ?",
      )
      .bind(emailAddress, token, this.id)
      .run();

    this.raw.email_address = emailAddress;
    this.raw.email_token = token;

    return { success: true, emailAddress };
  }

  // ============================================================================
  // AUTH & KEY MANAGEMENT
  // ============================================================================

  /**
   * Rotate the user's API key.
   * Generates a new plaintext key, hashes it with SHA-256, stores only the
   * hash in `api_key_hash`, and returns the plaintext key to the caller so
   * the UI can display it once.
   */
  async rotateApiKey(): Promise<string> {
    if (!this.root?.db) throw new Error("Database required to rotate API key");

    const newApiKey = `sg_${generateShortId(32)}`;

    // Hash the plaintext key — only the hash is persisted
    const keyHash = await Author.hashApiKey(newApiKey);

    await this.root.db
      .prepare(
        "UPDATE \"user\" SET api_key_hash = ?, updatedAt = strftime('%s', 'now') * 1000 WHERE id = ?",
      )
      .bind(keyHash, this.id)
      .run();

    this.raw.api_key_hash = keyHash;
    authorLog.info("API key rotated", { userId: this.id });

    // Return the plaintext key — caller must show it to the user exactly once
    return newApiKey;
  }

  /**
   * Compute a hex-encoded SHA-256 hash of an API key string.
   * Shared by rotateApiKey() and any authentication path that needs to
   * verify an incoming key against the stored hash.
   */
  static async hashApiKey(key: string): Promise<string> {
    const msgUint8 = new TextEncoder().encode(key);
    const hashBuffer = await crypto.subtle.digest("SHA-256", msgUint8);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  /**
   * Create a new, independently-revocable API key scoped to a connected app
   * (`label`, e.g. "reveal") — unlike `rotateApiKey`, this never touches the
   * personal key or any other app's key, so connecting a new app can't
   * silently break an existing integration. The label is `<app>` or
   * `<app>:<device>`: reconnecting the SAME device rotates its key (prior keys
   * under that exact label are deleted first), while another device of the same
   * app — the iPhone next to the computer — keeps its own.
   * Returns the plaintext key once; only its hash is persisted
   * (`api_keys.key_hash`, `0000_complete_schema.sql`).
   */
  async createAppKey(label: string): Promise<string> {
    if (!this.root?.db) throw new Error("Database required to create an API key");

    const newKey = `sg_${generateShortId(32)}`;
    const keyHash = await Author.hashApiKey(newKey);

    await this.root.db
      .prepare("DELETE FROM api_keys WHERE user_id = ? AND label = ?")
      .bind(this.id, label)
      .run();

    await this.root.db
      .prepare(
        "INSERT INTO api_keys (id, user_id, label, key_hash, created_at) VALUES (?, ?, ?, ?, ?)",
      )
      .bind(generateShortId(16), this.id, label, keyHash, Date.now())
      .run();

    // Several devices may each hold a key for the same app; keep the newest few
    // so an abandoned phone or old laptop cannot pile up keys forever.
    const app = label.split(":")[0];
    await this.root.db
      .prepare(
        `DELETE FROM api_keys
          WHERE user_id = ? AND (label = ? OR label LIKE ?)
            AND id NOT IN (
              SELECT id FROM api_keys
               WHERE user_id = ? AND (label = ? OR label LIKE ?)
               ORDER BY created_at DESC LIMIT ?
            )`,
      )
      .bind(this.id, app, `${app}:%`, this.id, app, `${app}:%`, MAX_KEYS_PER_APP)
      .run();

    authorLog.info("App API key created", { userId: this.id, label });

    // Users with an app API key are registered gardeners: ensure free tier and perennial notes
    if (this.raw.tier === "anonymous") {
      await this.root.db
        .prepare("UPDATE \"user\" SET tier = 'free', updatedAt = strftime('%s', 'now') * 1000 WHERE id = ?")
        .bind(this.id)
        .run()
        .catch(() => {});
      await this.root.db
        .prepare("UPDATE notes SET expires_at = NULL WHERE owner_id = ?")
        .bind(this.id)
        .run()
        .catch(() => {});
      this.raw.tier = "free";
    }

    return newKey;
  }

  /**
   * Resolve an incoming `x-api-key` header to its owning user — the
   * per-app `api_keys` table first, falling back to the legacy personal
   * key on `user.api_key_hash`. Shared by every route that accepts
   * `x-api-key` (`/api/me`, `/api/publish/*`) so both key kinds work
   * everywhere, not just wherever someone remembered to check both.
   */
  static async resolveApiKey(
    db: any,
    apiKey: string,
  ): Promise<{ id: string; username: string; email?: string; tier?: string; role?: string; custom_domain?: string; custom_domain_verified?: boolean } | null> {
    if (!apiKey || typeof apiKey !== "string") return null;
    const keyHash = await Author.hashApiKey(apiKey);

    const appKeyRow = await db
      .prepare(
        `SELECT u.id, u.username, u.email, u.tier, u.role, u.banned, u.custom_domain, u.custom_domain_verified FROM api_keys k
         JOIN "user" u ON u.id = k.user_id WHERE k.key_hash = ?`,
      )
      .bind(keyHash)
      .first();
    // A banned account's keys stop working: a ban that only blocks the sign-in
    // page leaves the API open, which is how automated publishers keep going.
    if (appKeyRow?.banned) return null;
    if (appKeyRow) {
      if (appKeyRow.tier === "anonymous" && appKeyRow.username && appKeyRow.username !== "anonymous") {
        db.prepare("UPDATE \"user\" SET tier = 'free' WHERE id = ?").bind(appKeyRow.id).run().catch(() => {});
        db.prepare("UPDATE notes SET expires_at = NULL WHERE owner_id = ?").bind(appKeyRow.id).run().catch(() => {});
        appKeyRow.tier = "free";
      }
      // Best-effort — a stale last_used_at is never worth failing the request over.
      db.prepare("UPDATE api_keys SET last_used_at = ? WHERE key_hash = ?")
        .bind(Date.now(), keyHash)
        .run()
        .catch(() => {});
      return appKeyRow;
    }

    const legacyRow = await db
      .prepare('SELECT id, username, email, tier, role, banned, custom_domain, custom_domain_verified FROM "user" WHERE api_key_hash = ?')
      .bind(keyHash)
      .first();
    if (legacyRow?.banned) return null;
    if (legacyRow) {
      if (legacyRow.tier === "anonymous" && legacyRow.username && legacyRow.username !== "anonymous") {
        db.prepare("UPDATE \"user\" SET tier = 'free' WHERE id = ?").bind(legacyRow.id).run().catch(() => {});
        db.prepare("UPDATE notes SET expires_at = NULL WHERE owner_id = ?").bind(legacyRow.id).run().catch(() => {});
        legacyRow.tier = "free";
      }
      return legacyRow;
    }
    return null;
  }

  /**
   * Set username (usually after first login)
   */
  async setUsername(
    newUsername: string,
  ): Promise<{ success: boolean; error?: string }> {
    if (!this.root?.db) throw new Error("Database required to set username");

    // Same rules as the availability check: charset, reserved names, lowercase.
    try {
      newUsername = Author.validateUsername(newUsername);
    } catch (e) {
      return { success: false, error: (e as Error).message };
    }

    // Check availability
    const existingRow = await this.root.db
      .prepare(
        'SELECT id FROM "user" WHERE LOWER(username) = LOWER(?) AND id != ?',
      )
      .bind(newUsername, this.id)
      .first();

    if (existingRow) {
      return { success: false, error: "Username already taken" };
    }

    await this.root.db
      .prepare(
        "UPDATE \"user\" SET username = ?, tier = CASE WHEN tier = 'anonymous' THEN 'free' ELSE tier END, updatedAt = strftime('%s', 'now') * 1000 WHERE id = ?",
      )
      .bind(newUsername, this.id)
      .run();

    // Notes of a registered author are perennial (never expire)
    await this.root.db
      .prepare("UPDATE notes SET expires_at = NULL WHERE owner_id = ?")
      .bind(this.id)
      .run()
      .catch(() => {});

    this.raw.username = newUsername;
    if (this.raw.tier === "anonymous") {
      this.raw.tier = "free";
    }
    authorLog.info("Username updated", {
      userId: this.id,
      newUsername,
    });
    return { success: true };
  }

  // ============================================================================
  // CONTENT & NOTES
  // ============================================================================

  /**
   * Get all public notes for this author
   * Used by RSS feeds, profile pages, and discovery
   * @param garden Garden instance (contains db and all services)
   * @param authorId Author ID
   * @param limit Maximum number of notes to return (default: 100)
   * @returns Array of note metadata
   */
  static async getPublicNotes(
    root: Root,
    authorId: string,
    limit: number = 100,
  ): Promise<Note[]> {
    // Dynamic import replaced with NoteDefault

    // Uses the shared `./publish` gate — a `publish:` date in the future
    // (or `false`/missing/unparseable) is not live, still saved as
    // visibility='public' so the owner can see and manage it, but this
    // feeds RSS and the profile page fallback (public-facing surfaces),
    // which must not leak it early. Previously duplicated inline here
    // because Note.ts imports Author as a value, so importing a runtime
    // export back from Note.ts would have been circular — `./publish` has
    // no dependency on either, so both can import it directly.
    const query = `
      SELECT n.*, u.username, u.custom_domain, u.custom_domain_verified
      FROM notes n
      LEFT JOIN "user" u ON n.owner_id = u.id
      WHERE n.owner_id = ? AND n.visibility = 'public'
        AND ${gardenIsLiveExpr("n.")}
        AND (n.expires_at IS NULL OR n.expires_at > datetime('now'))
      ORDER BY n.updated_at DESC
      LIMIT ?
    `;

    const result = await root.db.prepare(query).bind(authorId, limit).all();
    const { Note: NoteModel } = await import("./Note");

    return (result.results || []).map((row: any) => new NoteModel(root, row));
  }

  // ============================================================================
  // STATIC FINDERS
  // ============================================================================

  static async findByUsername(
    root: Root,
    username: string,
  ): Promise<Author | null> {
    const row = (await root.db
      .prepare('SELECT * FROM "user" WHERE LOWER(username) = LOWER(?)')
      .bind(username)
      .first()) as AuthorData | null;

    return row ? new Author(root, row) : null;
  }

  static async findById(root: Root, id: string): Promise<Author | null> {
    const row = (await root.db
      .prepare('SELECT * FROM "user" WHERE id = ?')
      .bind(id)
      .first()) as AuthorData | null;

    return row ? new Author(root, row) : null;
  }

  static async findByCustomDomain(
    root: Root,
    domain: string,
  ): Promise<Author | null> {
    const normalized = domain.toLowerCase().trim();
    const row = (await root.db
      .prepare(
        'SELECT * FROM "user" WHERE custom_domain = ? AND custom_domain_verified = 1',
      )
      .bind(normalized)
      .first()) as AuthorData | null;

    return row ? new Author(root, row) : null;
  }
}
