// ============================================================================
// USER DOMAIN MODEL (stnd.gd)
// ============================================================================

import type Garden from "./Garden";
import type Root from "./Root";
import type { Note } from "./Note";
import type { APIContext, AstroCookies } from "astro";
import { getSession, signJWT } from "@stnd/server/auth";
import { isDev, isProduction } from "@stnd/server/env";
import { validateEmail } from "@stnd/utils";
import { isPublishLive } from "./publish";
import Log from "@stnd/log";

// Removed static import to avoid vite bundling for client
// import { env as cfEnv } from "cloudflare:workers";

const log = Log({ scope: "User" });

// Anonymous user ID constant
const ANONYMOUS_ID = "anonymous-system-user";

// Cookie name for preferences
const PREFS_COOKIE_NAME = "std_prefs";

/**
 * Result of a permission check.
 */
export interface PermissionResult {
  allowed: boolean;
  reason: string;
}

/**
 * Valid permission types for the garden.
 */
export type Permission = "view" | "edit" | "delete" | "create" | "admin";

/**
 * Core identity data for a User.
 */
export interface UserData {
  id: string;
  username?: string;
  email?: string;
  role?: string;
  tier?: string;
  settings?: string | unknown; // JSON column for user preferences
  api_key_hash?: string; // SHA-256 hash of the user's API key (never plaintext)
  isAnonymous?: boolean;
  isAuthenticated?: boolean;
  preferences?: UserPreferences;
}

/**
 * User preferences resolved from cookies/headers.
 */
export interface UserPreferences {
  theme: string;
  colorMode: string;
  uiLanguage: string;
}

const DEFAULT_PREFERENCES: UserPreferences = {
  theme: "",
  colorMode: "light",
  uiLanguage: "en",
};

/**
 * User interface for auth store
 */
interface VisitorAuth {
  id: string;
  email: string;
  username?: string;
  tier?: string;
  role?: string;
  [key: string]: unknown;
}

// ============================================================================
// CONSTANTS
// ============================================================================

export const ANONYMOUS_CONSTANTS = {
  USER_ID: ANONYMOUS_ID,
  NOTE_LIFETIME_MS: 7 * 24 * 60 * 60 * 1000,
  USERNAME: "anonymous",
} as const;

// ============================================================================
// AUTH STORE — Delegates to canonical @stnd/account store
// ============================================================================

export { userStore, setUser, clearUser } from "@stnd/account/models/User.js";

export function getUserPreferences(): UserPreferences {
  if (typeof document === "undefined") {
    return { ...DEFAULT_PREFERENCES };
  }

  try {
    const cookiePair = document.cookie
      .split("; ")
      .find((row) => row.startsWith(`${PREFS_COOKIE_NAME}=`));

    if (!cookiePair) return { ...DEFAULT_PREFERENCES };

    const rawValue = cookiePair.slice(PREFS_COOKIE_NAME.length + 1);
    const decoded = decodeURIComponent(rawValue);
    const parsed = JSON.parse(decoded);

    return { ...DEFAULT_PREFERENCES, ...parsed };
  } catch (error) {
    log.warn("Failed to read user preferences cookie:", error);
    return { ...DEFAULT_PREFERENCES };
  }
}

export async function fetchUserPreferences(): Promise<UserPreferences> {
  if (typeof window === "undefined") {
    log.warn("Preference fetch requires browser environment.");
    return { ...DEFAULT_PREFERENCES };
  }

  try {
    const { actions } = await import("astro:actions");
    const { data, error } = await actions.getPreferences();

    if (error) {
      throw new Error(error.message || "Failed to fetch preferences");
    }

    return { ...DEFAULT_PREFERENCES, ...(data?.data || {}) };
  } catch (error) {
    log.warn("Failed to fetch user preferences:", error);
    return { ...DEFAULT_PREFERENCES };
  }
}

export async function saveUserPreferences(
  newPrefs: Partial<UserPreferences>,
): Promise<boolean> {
  if (typeof window === "undefined") {
    log.warn("Preference save requires browser environment.");
    return false;
  }

  try {
    const { actions } = await import("astro:actions");
    const { error } = await actions.updatePreferences(
      newPrefs as {
        theme?: string;
        colorMode?: "light" | "dark" | "auto";
        uiLanguage?: "en" | "fr" | "de" | "it" | "es";
      },
    );

    if (error) {
      throw new Error(error.message || "Failed to save preferences");
    }

    return true;
  } catch (error) {
    log.warn("Failed to save user preferences:", error);
    return false;
  }
}

// ============================================================================
// VISITOR CLASS
// ============================================================================

/**
 * THE VISITOR
 * Represents the actor currently interacting with the garden.
 */
export default class User {
  // Hold reference to cookies for writing preferences
  private cookies?: AstroCookies;
  private db?: any;
  private kv?: any;
  public raw: UserData;

  constructor(raw: UserData, cookies?: AstroCookies, db?: any, kv?: any) {
    this.raw = raw;
    this.cookies = cookies;
    this.db = db;
    this.kv = kv;

    if (!this.raw.preferences) {
      this.raw.preferences = { ...DEFAULT_PREFERENCES };
    }
    this.raw.isAnonymous = this.raw.id === ANONYMOUS_ID;
    this.raw.isAuthenticated = !this.raw.isAnonymous;
  }

  /**
   * FACTORY: Create a User within the Root context
   *
   * @param root The Root context
   * @param context Astro APIContext (for cookies/headers)
   */
  static async fromUrl(root: Root, context: APIContext): Promise<User> {
    const { request, cookies } = context;
    const { db, env } = root;
    const secret = env.JWT_SECRET || "dev-secret-key-change-me";

    // Default preferences
    const DEFAULT_PREFS: UserPreferences = { ...DEFAULT_PREFERENCES };

    // 1. READ COOKIE PREFERENCES (The "Device" State)
    let cookiePrefs = { ...DEFAULT_PREFS };
    if (cookies) {
      try {
        const cookieVal = cookies.get(PREFS_COOKIE_NAME)?.value;
        if (cookieVal) {
          const parsed = JSON.parse(cookieVal);
          cookiePrefs = { ...DEFAULT_PREFS, ...parsed };
        }
      } catch (e) {
        // Log cookie corruption for debugging
        log.warn("Failed to parse preference cookie:", e);
      }
    }

    // 2. Technical Heavy Lifting (Standard Framework)
    let sessionId = context.locals?.user?.id;
    if (!sessionId) {
      const legacySession = await getSession(request, secret, "std_session");
      if (legacySession?.id) {
        sessionId = legacySession.id;
      }
    }

    if (!sessionId) {
      log.info("    Nice to meet you!");
    }

    // 3. Resolve Domain Identity
    if (sessionId) {
      const row = (await db
        .prepare(
          'SELECT id, username, email, role, tier, settings, api_key_hash FROM "user" WHERE id = ?',
        )
        .bind(sessionId)
        .first()) as UserData;

      if (row) {
        log.info(`    ${row.role}: ${row.username} <${row.email}>`);

        // 4. Load DB preferences from settings JSON column
        const dbPrefs: Partial<UserPreferences> = {};

        if (row.settings) {
          try {
            const settingsData =
              typeof row.settings === "string"
                ? JSON.parse(row.settings)
                : row.settings;

            // Extract known preference fields
            if (settingsData.theme !== undefined) {
              dbPrefs.theme = settingsData.theme || "";
            }
            if (settingsData.colorMode !== undefined) {
              dbPrefs.colorMode = settingsData.colorMode || "light";
            }
            if (settingsData.uiLanguage !== undefined) {
              dbPrefs.uiLanguage = String(settingsData.uiLanguage || "en");
            }
          } catch (e) {
            log.warn("Failed to parse user settings JSON:", e);
          }
        }

        // 5. MERGE STRATEGY: DB wins conflicts, Cookie fills gaps
        // This ensures: Account state > Device state > Defaults
        const finalPrefs: UserPreferences = {
          theme: dbPrefs.theme ?? cookiePrefs.theme ?? DEFAULT_PREFS.theme,
          colorMode:
            dbPrefs.colorMode ??
            cookiePrefs.colorMode ??
            DEFAULT_PREFS.colorMode,
          uiLanguage:
            dbPrefs.uiLanguage ??
            cookiePrefs.uiLanguage ??
            DEFAULT_PREFS.uiLanguage,
        };

        row.preferences = finalPrefs;

        // 6. SYNC BACK: Update cookie to match final merged state
        // This ensures the next load is flicker-free
        if (cookies) {
          const finalString = JSON.stringify(finalPrefs);
          const currentCookie = cookies.get(PREFS_COOKIE_NAME)?.value;

          if (currentCookie !== finalString) {
            cookies.set(PREFS_COOKIE_NAME, finalString, {
              path: "/",
              maxAge: 60 * 60 * 24 * 365, // 1 year
              httpOnly: false,
              sameSite: "lax",
              secure: isProduction(),
            });
          }
        }

        return new User(row, cookies, db, env.GARDEN_KV || env.KV);
      }
    }

    // Anonymous user - use cookie preferences
    const anonVisitor = new User(
      {
        id: ANONYMOUS_ID,
        username: ANONYMOUS_CONSTANTS.USERNAME,
        tier: "anonymous",
        preferences: cookiePrefs,
      },
      cookies,
      db,
      env.GARDEN_KV || env.KV,
    );

    return anonVisitor;
  }

  static anonymous(): User {
    return new User({
      id: ANONYMOUS_ID,
      username: ANONYMOUS_CONSTANTS.USERNAME,
      tier: "anonymous",
    });
  }

  // ============================================================================
  // QUERY HELPERS
  // ============================================================================

  /**
   * Find a user by ID
   */
  static async findById(garden: Garden | any, id: string): Promise<any> {
    const db = garden.db;
    const row = await db
      .prepare('SELECT * FROM "user" WHERE id = ?')
      .bind(id)
      .first();

    return row || null;
  }

  /**
   * Find a user by email
   */
  static async findByEmail(garden: Garden | any, email: string): Promise<any> {
    const db = garden.db;
    const normalized = email.toLowerCase().trim();
    const row = await db
      .prepare('SELECT * FROM "user" WHERE LOWER(email) = LOWER(?)')
      .bind(normalized)
      .first();

    return row || null;
  }

  /**
   * Create a new anonymous user record (often used before upgrading to full account)
   */
  static async createAnonymous(
    garden: Garden | any,
    data: { email: string },
  ): Promise<UserData | null> {
    const db = garden.db;
    const normalizedEmail = validateEmail(data.email);

    const result = await db
      .prepare(
        `INSERT INTO "user" (id, name, email, emailVerified, tier, lang, createdAt, updatedAt) 
         VALUES (?, 'Anonymous', ?, 1, 'anonymous', 'en', strftime('%s', 'now') * 1000, strftime('%s', 'now') * 1000)`,
      )
      .bind(crypto.randomUUID(), normalizedEmail)
      .run();

    if (!result.success) {
      throw new Error("Failed to create anonymous user");
    }

    const userId = result.meta?.last_row_id;
    // Note: D1 might not return exactly the UUID we inserted via last_row_id.
    // In actual practice, it's better to fetch by the email since it's unique.

    return await User.findByEmail(garden, normalizedEmail);
  }

  // ============================================================================
  // AUTHENTICATION FLOWS
  // ============================================================================

  // Methods `requestAuthChallenge` and `verifyAuthCode` have been removed
  // and are now handled entirely by the @stnd/account module using BetterAuth

  // ============================================================================
  // PREFERENCES MANAGEMENT
  // ============================================================================

  /**
   * Update user preferences.
   * Handles Cookie writing AND Database syncing automatically.
   *
   * For authenticated users: Updates both cookie (instant feedback) and DB (persistence)
   * For anonymous users: Updates cookie only
   */
  async updatePreferences(newPrefs: Partial<UserPreferences>): Promise<void> {
    const updatedPrefs: UserPreferences = {
      ...(this.raw.preferences || DEFAULT_PREFERENCES),
      ...newPrefs,
    } as UserPreferences;

    // 1. Update In-Memory
    this.raw.preferences = updatedPrefs;

    // 2. Write to Cookie (Always - for instant UI feedback)
    if (this.cookies) {
      this.cookies.set(PREFS_COOKIE_NAME, JSON.stringify(updatedPrefs), {
        path: "/",
        maxAge: 60 * 60 * 24 * 365, // 1 year
        httpOnly: false, // Allow client to read for instant UI updates if needed
        sameSite: "lax",
        secure: isProduction(),
      });
    }

    // 3. Write to DB (If Authenticated)
    if (this.raw.isAuthenticated && this.db) {
      try {
        const currentUser = (await this.db
          .prepare('SELECT settings FROM "user" WHERE id = ?')
          .bind(this.raw.id)
          .first()) as { settings: string };

        let currentSettings = {};
        if (currentUser?.settings) {
          try {
            currentSettings =
              typeof currentUser.settings === "string"
                ? JSON.parse(currentUser.settings)
                : currentUser.settings;
          } catch (e) {
            log.warn("Failed to parse existing settings, starting fresh:", e);
          }
        }

        const updatedSettings = {
          ...currentSettings,
          ...newPrefs,
        };

        const originalSettings = currentUser?.settings || "{}";
        const result = await this.db
          .prepare(
            `
            UPDATE "user"
            SET settings = ?, updatedAt = strftime('%s', 'now') * 1000
            WHERE id = ? AND (settings = ? OR settings IS NULL)
          `,
          )
          .bind(JSON.stringify(updatedSettings), this.raw.id, originalSettings)
          .run();

        if (result.meta && result.meta.changes === 0) {
          log.warn("Settings changed during update, retrying...");

          const retryUser = (await this.db
            .prepare('SELECT settings FROM "user" WHERE id = ?')
            .bind(this.raw.id)
            .first()) as { settings: string };

          let retrySettings = {};
          if (retryUser?.settings) {
            try {
              retrySettings =
                typeof retryUser.settings === "string"
                  ? JSON.parse(retryUser.settings)
                  : retryUser.settings;
            } catch (e) {
              log.warn("Failed to parse settings on retry:", e);
            }
          }

          const retryUpdatedSettings = {
            ...retrySettings,
            ...newPrefs,
          };

          await this.db
            .prepare(
              `
              UPDATE "user"
              SET settings = ?, updatedAt = strftime('%s', 'now') * 1000
              WHERE id = ?
            `,
            )
            .bind(JSON.stringify(retryUpdatedSettings), this.raw.id)
            .run();
        }
      } catch (error) {
        log.error(
          "Failed to sync preferences to DB (cookie still updated):",
          error,
        );
      }
    }

    // 4. Write to KV (Sync for high-performance retrieval)
    if (this.raw.isAuthenticated && this.kv) {
      const key = `prefs:${this.raw.id}`;
      try {
        const currentRaw = await this.kv.get(key);
        let current: Record<string, any> = {};
        if (currentRaw) {
          try {
            current = JSON.parse(currentRaw) || {};
          } catch {
            current = {};
          }
        }
        const next = { ...current, ...newPrefs };
        await this.kv.put(key, JSON.stringify(next));
      } catch (e) {
        log.warn("Failed to sync preferences to KV:", e);
      }
    }
  }

  // ============================================================================
  // LIFECYCLE HELPERS
  // ============================================================================

  getNoteExpiration(createdAt: string | Date): Date {
    const created =
      typeof createdAt === "string" ? new Date(createdAt) : createdAt;
    return new Date(created.getTime() + ANONYMOUS_CONSTANTS.NOTE_LIFETIME_MS);
  }

  getDaysUntilNoteExpires(createdAt: string | Date): number {
    const created =
      typeof createdAt === "string" ? new Date(createdAt) : createdAt;
    const expiration = this.getNoteExpiration(created);
    const diff = expiration.getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  }

  // ============================================================================
  // PERMISSIONS
  // ============================================================================

  canView(note: Note | { raw: any } | { data: any }): PermissionResult {
    const noteData =
      "raw" in note ? note.raw : "data" in note ? (note as any).data : note;

    if (noteData.id === "anonymous-system-user") {
      log.debug(
        "canView: Note is id anonymous-system-user (profile?), allowing.",
      );
      return { allowed: true, reason: "Special case anonymous ID" };
    }

    log.debug("canView Check:", {
      visitorId: this.raw.id,
      noteId: noteData.nano_id,
      noteOwnerId: noteData.owner_id,
      visibility: noteData.visibility,
    });

    if (
      noteData.visibility === "public" ||
      noteData.visibility === "unlisted"
    ) {
      const isOwner =
        this.raw.isAuthenticated &&
        String(this.raw.id) === String(noteData.owner_id);

      // A scheduled (not-yet-live) note still has a real URL — the owner
      // can preview/manage it there before its `publish:` date arrives —
      // but anyone else hits the same wall a private note would give them.
      if (!isOwner && !isPublishLive(noteData.frontmatter?.publish)) {
        return { allowed: false, reason: "Not yet published" };
      }

      return { allowed: true, reason: "Public/Unlisted content" };
    }

    if (!this.raw.isAuthenticated) {
      return { allowed: false, reason: "Private content requires identity" };
    }

    if (String(this.raw.id) === String(noteData.owner_id)) {
      return { allowed: true, reason: "Owner" };
    }

    return { allowed: false, reason: "Access denied" };
  }

  canEdit(note: Note | { raw: any } | { data: any }): PermissionResult {
    log.debug("Checking edit permission:", {
      isAnonymous: !this.raw.isAuthenticated,
      visitorId: this.raw.id,
      visitorUsername: this.raw.username,
    });

    if (!this.raw.isAuthenticated)
      return { allowed: false, reason: "Anonymous cannot edit" };
    const noteData =
      "raw" in note ? note.raw : "data" in note ? (note as any).data : note;

    const canEdit = String(this.raw.id) === String(noteData.owner_id);
    log.debug("Edit permission result:", {
      canEdit,
      visitorId: this.raw.id,
      noteOwnerId: noteData.owner_id,
      noteSlug: noteData.slug,
    });

    return canEdit
      ? { allowed: true, reason: "Owner" }
      : { allowed: false, reason: "Not owner" };
  }

  canDelete(note: Note | { raw: any } | { data: any }): PermissionResult {
    if (!this.raw.isAuthenticated)
      return { allowed: false, reason: "Anonymous cannot delete" };
    const noteData =
      "raw" in note ? note.raw : "data" in note ? (note as any).data : note;
    return String(this.raw.id) === String(noteData.owner_id) ||
      this.raw.role === "admin"
      ? { allowed: true, reason: "Owner/Admin" }
      : { allowed: false, reason: "Permission denied" };
  }

  canCreate(): PermissionResult {
    return { allowed: true, reason: "Creation allowed" };
  }

  assert(permission: Permission, resource?: any): void {
    let result: PermissionResult;
    switch (permission) {
      case "view":
        result = this.canView(resource);
        break;
      case "edit":
        result = this.canEdit(resource);
        break;
      case "delete":
        result = this.canDelete(resource);
        break;
      case "create":
        result = this.canCreate();
        break;
      case "admin":
        result =
          this.raw.role === "admin"
            ? { allowed: true, reason: "Admin" }
            : { allowed: false, reason: "Not admin" };
        break;
      default:
        throw new Error(`Unknown permission: ${permission}`);
    }
    if (!result.allowed) throw new Error(`Veil Error: ${result.reason}`);
  }
}
