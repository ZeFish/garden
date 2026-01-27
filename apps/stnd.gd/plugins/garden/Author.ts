import type Garden from "./Garden.js";
import type Root from "./Root.js";
import type { Note } from "./Note.js";
import { generateShortId } from "@stnd/utils";
import Log from "@stnd/log";

const authorLog = Log({ scope: "Author" });

/**
 * Author data (full profile and settings)
 */
export interface AuthorData {
  id: number;
  username: string;
  email?: string;
  role?: string;
  tier?: string;
  api_key?: string;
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
  created_at: string;
  updated_at: string;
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
   * User ID 1 is reserved for anonymous/temporary notes.
   * These notes expire after 7 days unless claimed by a user.
   */
  static readonly ANONYMOUS_ID = 1;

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
   * Validate username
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

  constructor(
    root: Root,
    raw: AuthorData,
  ) {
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
  get id(): number {
    return this.raw.id;
  }

  /**
   * Static helper for display names
   */
  static getPublicDisplayName(data: Partial<AuthorData>): string {
    return data.displayName || data.username || `Author ${data.id}`;
  }

  /**
   * Static helper for profile URLs
   */
  static constructProfileUrl(
    username?: string,
    id?: number,
    baseUrl: string = "",
  ): string {
    let uname = username || `user-${id}`;
    const clean = uname.replace("@", "");
    return `${baseUrl}/@${clean}`;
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
        "UPDATE users SET settings = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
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
        "UPDATE users SET custom_css = ?, custom_css_etag = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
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
        "UPDATE users SET custom_domain = ?, custom_domain_verified = 0, custom_domain_verification_token = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      )
      .bind(normalized, verificationToken, this.id)
      .run();

    this.raw.custom_domain = normalized;
    this.raw.custom_domain_verified = false;
    this.raw.custom_domain_verification_token = verificationToken;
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
        "UPDATE users SET custom_domain_verified = 1, custom_domain_verified_at = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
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

    await this.root.db
      .prepare(
        "UPDATE users SET custom_domain = NULL, custom_domain_verified = 0, custom_domain_verification_token = NULL, custom_domain_verified_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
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
  async getOrCreateEmailAddress(): Promise<{ success: boolean; emailAddress: string }> {
    if (this.raw.email_address) {
      return { success: true, emailAddress: this.raw.email_address };
    }

    const token = generateShortId(12);
    const domain = "notes.standard.garden"; // Central magic domain
    const emailAddress = `${token}@${domain}`;

    await this.root.db
      .prepare(
        "UPDATE users SET email_address = ?, email_token = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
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
  async regenerateEmailAddress(): Promise<{ success: boolean; emailAddress: string }> {
    const token = generateShortId(12);
    const domain = "notes.standard.garden";
    const emailAddress = `${token}@${domain}`;

    await this.root.db
      .prepare(
        "UPDATE users SET email_address = ?, email_token = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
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
   * Rotate the user's API key
   */
  async rotateApiKey(): Promise<string> {
    if (!this.root?.db) throw new Error("Database required to rotate API key");

    const newApiKey = `sg_${generateShortId(32)}`;

    await this.root.db
      .prepare(
        "UPDATE users SET api_key = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      )
      .bind(newApiKey, this.id)
      .run();

    this.raw.api_key = newApiKey;
    authorLog.info("API key rotated", { userId: this.id });
    return newApiKey;
  }

  /**
   * Set username (usually after first login)
   */
  async setUsername(
    newUsername: string,
  ): Promise<{ success: boolean; error?: string }> {
    if (!this.root?.db) throw new Error("Database required to set username");

    // Check availability
    const existingRow = await this.root.db
      .prepare(
        "SELECT id FROM users WHERE LOWER(username) = LOWER(?) AND id != ?",
      )
      .bind(newUsername, this.id)
      .first();

    if (existingRow) {
      return { success: false, error: "Username already taken" };
    }

    await this.root.db
      .prepare(
        "UPDATE users SET username = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      )
      .bind(newUsername, this.id)
      .run();

    this.raw.username = newUsername;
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
   * @param limit Maximum number of notes to return (default: 50)
   * @returns Array of note metadata
   */
  static async getPublicNotes(
    root: Root,
    authorId: number,
    limit: number = 50,
  ): Promise<Note[]> {
    // Dynamic import replaced with NoteDefault

    const query = `
      SELECT n.*, u.username
      FROM notes n
      LEFT JOIN users u ON n.owner_id = u.id
      WHERE n.owner_id = ? AND n.visibility = 'public'
        AND (n.expires_at IS NULL OR n.expires_at > datetime('now'))
      ORDER BY n.updated_at DESC
      LIMIT ?
    `;

    const result = await root.db.prepare(query).bind(authorId, limit).all();
    const { Note: NoteModel } = await import("./Note.js");

    return (result.results || []).map(
      (row: any) => new NoteModel(root, row),
    );
  }

  // ============================================================================
  // STATIC FINDERS
  // ============================================================================

  static async findByUsername(
    root: Root,
    username: string,
  ): Promise<Author | null> {
    const row = await root.db
      .prepare("SELECT * FROM users WHERE LOWER(username) = LOWER(?)")
      .bind(username)
      .first() as AuthorData | null;

    return row ? new Author(root, row) : null;
  }

  static async findById(root: Root, id: number): Promise<Author | null> {
    const row = await root.db
      .prepare("SELECT * FROM users WHERE id = ?")
      .bind(id)
      .first() as AuthorData | null;

    return row ? new Author(root, row) : null;
  }

  static async findByCustomDomain(
    root: Root,
    domain: string,
  ): Promise<Author | null> {
    const normalized = domain.toLowerCase().trim();
    const row = await root.db
      .prepare(
        "SELECT * FROM users WHERE custom_domain = ? AND custom_domain_verified = 1",
      )
      .bind(normalized)
      .first() as AuthorData | null;

    return row ? new Author(root, row) : null;
  }

  /**
   * Alias for findByCustomDomain to match philosophy examples
   */
  static async findByDomain(
    domain: string,
    root: Root,
  ): Promise<Author | null> {
    return Author.findByCustomDomain(root, domain);
  }
}
