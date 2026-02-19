// ============================================================================
// VISITOR DOMAIN MODEL
// ============================================================================

import type Garden from "./Garden";
import type Root from "./Root";
import type { Note } from "./Note";
import type { APIContext, AstroCookies } from "astro";
import { atom } from "nanostores";
import { getSession, signJWT } from "@stnd/server/auth";
import { isDev, isProduction } from "@stnd/server/env";
import { validateEmail } from "@stnd/utils";
import Log from "@stnd/log";

// Removed static import to avoid vite bundling for client
// import { env as cfEnv } from "cloudflare:workers";

const log = Log({ scope: "Visitor" });

// Anonymous user ID constant
const ANONYMOUS_ID = 1;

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
 * Core identity data for a Visitor.
 */
export interface VisitorData {
  id: number;
  username?: string;
  email?: string;
  role?: string;
  tier?: string;
  settings?: string | unknown; // JSON column for user preferences
  isAnonymous?: boolean;
  preferences?: VisitorPreferences;
}

/**
 * User preferences resolved from cookies/headers.
 */
export interface VisitorPreferences {
  theme: string;
  colorMode: string;
  uiLanguage: string;
}

const DEFAULT_PREFERENCES: VisitorPreferences = {
  theme: "",
  colorMode: "light",
  uiLanguage: "en",
};

/**
 * Visitor interface for auth store
 */
interface VisitorAuth {
  id: number;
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
// AUTH STORE
// ============================================================================

export const visitorStore = atom<VisitorAuth | null>(null);

export function setVisitor(visitorData: VisitorAuth): void {
  log.info("🔄 Setting visitor store:", visitorData);
  visitorStore.set(visitorData);
  if (typeof window !== "undefined") {
    (window as any).setVisitor = setVisitor;
    window.dispatchEvent(new CustomEvent("visitor-login"));
  }
}

export function clearVisitor(): void {
  visitorStore.set(null);
  if (typeof window !== "undefined") {
    (window as any).clearVisitor = clearVisitor;
    window.dispatchEvent(new CustomEvent("visitor-logout"));
  }
}

// Ensure functions are available on window immediately upon module load if in browser
if (typeof window !== "undefined") {
  (window as any).setVisitor = setVisitor;
  (window as any).clearVisitor = clearVisitor;
}

export function getVisitorPreferences(): VisitorPreferences {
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
    log.warn("Failed to read visitor preferences cookie:", error);
    return { ...DEFAULT_PREFERENCES };
  }
}

export async function fetchVisitorPreferences(): Promise<VisitorPreferences> {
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
    log.warn("Failed to fetch visitor preferences:", error);
    return { ...DEFAULT_PREFERENCES };
  }
}

export async function saveVisitorPreferences(
  newPrefs: Partial<VisitorPreferences>,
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
    log.warn("Failed to save visitor preferences:", error);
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
export default class Visitor {
  // Hold reference to cookies for writing preferences
  private cookies?: AstroCookies;
  private db?: any;
  public raw: VisitorData;

  constructor(raw: VisitorData, cookies?: AstroCookies, db?: any) {
    this.raw = raw;
    this.cookies = cookies;
    this.db = db;

    if (!this.raw.preferences) {
      this.raw.preferences = { ...DEFAULT_PREFERENCES };
    }
    this.raw.isAnonymous = this.raw.id === ANONYMOUS_ID;
  }

  /**
   * FACTORY: Create a Visitor within the Root context
   *
   * @param root The Root context
   * @param context Astro APIContext (for cookies/headers)
   */
  static async fromUrl(root: Root, context: APIContext): Promise<Visitor> {
    const { request, cookies } = context;
    const { db, env } = root;
    const secret = env.JWT_SECRET || "dev-secret-key-change-me";

    // Default preferences
    const DEFAULT_PREFS: VisitorPreferences = { ...DEFAULT_PREFERENCES };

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
    const session = await getSession(request, secret, "std_session");

    if (session) {
    } else {
      log.info("    Nice to meet you!");
    }

    // 3. Resolve Domain Identity
    if (session?.id) {
      const row = (await db
        .prepare(
          "SELECT id, username, email, role, tier, settings FROM users WHERE id = ?",
        )
        .bind(session.id)
        .first()) as VisitorData;

      if (row) {
        log.info(`    ${row.role}: ${row.username} <${row.email}>`);

        // 4. Load DB preferences from settings JSON column
        const dbPrefs: Partial<VisitorPreferences> = {};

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
        const finalPrefs: VisitorPreferences = {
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

        return new Visitor(row, cookies, db);
      }
    }

    // Anonymous user - use cookie preferences
    const anonVisitor = new Visitor(
      {
        id: ANONYMOUS_ID,
        username: ANONYMOUS_CONSTANTS.USERNAME,
        tier: "anonymous",
        preferences: cookiePrefs,
      },
      cookies,
      db,
    );

    return anonVisitor;
  }

  static anonymous(): Visitor {
    return new Visitor({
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
  static async findById(garden: Garden | any, id: number): Promise<any> {
    const db = garden.db;
    const row = await db
      .prepare("SELECT * FROM users WHERE id = ?")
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
      .prepare("SELECT * FROM users WHERE LOWER(email) = LOWER(?)")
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
  ): Promise<VisitorData | null> {
    const db = garden.db;
    const normalizedEmail = validateEmail(data.email);

    const result = await db
      .prepare(
        "INSERT INTO users (email, tier, lang, created_at, updated_at) VALUES (?, 'anonymous', 'en', datetime('now'), datetime('now'))",
      )
      .bind(normalizedEmail)
      .run();

    if (!result.success) {
      throw new Error("Failed to create anonymous user");
    }

    const userId = result.meta?.last_row_id;
    if (!userId) {
      throw new Error("Failed to get user ID after creation");
    }

    return await Visitor.findById(garden, userId);
  }

  // ============================================================================
  // AUTHENTICATION FLOWS
  // ============================================================================

  /**
   * Request authentication challenge (send OTP code via email)
   * Uses KV for OTP storage with automatic TTL expiration
   */
  static async requestAuthChallenge(
    garden: Garden | any,
    email: string,
  ): Promise<void> {
    const db = garden.db;
    const env = garden.env;

    if (!env || !env.GARDEN_KV) {
      log.error("GARDEN_KV missing in Visitor.requestAuthChallenge", {
        envKeys: env ? Object.keys(env) : "env is null",
      });
      throw new Error(
        "Authentication service unavailable (KV configuration error)",
      );
    }

    const normalizedEmail = validateEmail(email);

    // Check if user exists, create if not
    let user = await Visitor.findByEmail(garden, normalizedEmail);
    if (!user) {
      user = await Visitor.createAnonymous(garden, { email: normalizedEmail });
    }

    // Rate limiting: Check if they already requested a code recently
    const rateLimitKey = `rate_limit:${normalizedEmail}`;
    const lastRequest = await env.GARDEN_KV.get(rateLimitKey);

    if (lastRequest) {
      throw new Error("Please wait 60 seconds before requesting another code.");
    }

    // Generate 6-digit OTP code
    const code = Math.floor(100000 + Math.random() * 900000).toString();

    // Store OTP in KV with 10-minute TTL
    const otpKey = `otp:${normalizedEmail}`;
    await env.GARDEN_KV.put(otpKey, code, {
      expirationTtl: 600, // 10 minutes in seconds
    });

    // Set rate limit cooldown (60 seconds) with metadata for monitoring
    await env.GARDEN_KV.put(
      rateLimitKey,
      JSON.stringify({
        firstRequestAt: Date.now(),
        attempts: 1,
      }),
      {
        expirationTtl: 60,
      },
    );

    // DEV: Log code to console for easy access during local development
    log.info(`🔐 OTP Code for ${normalizedEmail}: ${code}`);

    // Send email via Resend
    if (!env.RESEND_API_KEY) {
      // In development without a key, we just return success (code is in console)
      if (isDev({ env })) {
        return;
      }
      throw new Error("Email service not configured");
    }

    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "Standard Garden <auth@standard.garden>",
        to: normalizedEmail,
        subject: `Your login code: ${code}`,
        html: `
          <div style="font-family: system-ui, sans-serif; max-width: 600px; margin: 0 auto;">
            <h1 style="color: #ff3b30;">Welcome to Standard Garden</h1>
            <p>Your login code is:</p>
            <div style="font-size: 32px; font-weight: bold; color: #ff3b30; letter-spacing: 4px; text-align: center; padding: 20px; border: 2px solid #ff3b30; border-radius: 8px; margin: 20px 0;">
              ${code}
            </div>
            <p>This code will expire in 10 minutes.</p>
          </div>
        `,
      }),
    });

    if (!emailResponse.ok) {
      const errorData = await emailResponse.text();
      let errorMessage = errorData;

      // Try to parse JSON error (Resend standard)
      try {
        const json = JSON.parse(errorData);
        if (json.message) {
          errorMessage = json.message;
        }
      } catch (e) {
        // If it's HTML (likely an upstream error or proxy issue), sanitize it
        if (errorData.trim().startsWith("<")) {
          errorMessage = `Email service error (${emailResponse.status})`;
        }
      }

      log.error(`[Email Error] Failed to send email: ${errorMessage}`, {
        fullError: errorData,
      });

      // In development, ignore email failures so we can still login via console code
      if (isDev({ env })) {
        log.warn(
          "[DEV] Ignoring email failure. Proceed with code from console.",
        );
        return;
      }

      throw new Error(errorMessage);
    }
  }

  /**
   * Verify authentication code and create JWT session
   * Uses @stnd/utils/auth.js for token generation
   * Retrieves OTP from KV and deletes after verification
   */
  static async verifyAuthCode(
    garden: Garden | any,
    email: string,
    code: string,
  ): Promise<{ user: any; token: string }> {
    const db = garden.db;
    const env = garden.env;
    const normalizedEmail = validateEmail(email);

    // Get OTP from KV (automatically expired if > 10 minutes)
    const otpKey = `otp:${normalizedEmail}`;
    const storedCode = await env.GARDEN_KV.get(otpKey);

    if (!storedCode || storedCode !== code) {
      throw new Error("Invalid or expired code");
    }

    // Delete OTP from KV immediately (prevent replay attacks)
    await env.GARDEN_KV.delete(otpKey);

    // Find or create user
    let user = await Visitor.findByEmail(garden, normalizedEmail);
    if (!user) {
      user = await Visitor.createAnonymous(garden, { email: normalizedEmail });
    }

    // Create session token using Standard Auth
    const payload = {
      id: user.id,
      email: user.email,
      iat: Math.floor(Date.now() / 1000),
      // 30 days expiration
      exp: Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60,
    };

    const token = await signJWT(
      payload,
      env.JWT_SECRET || "dev-secret-key-change-me",
    );

    return { user, token };
  }

  // ============================================================================
  // PREFERENCES MANAGEMENT
  // ============================================================================

  /**
   * Update visitor preferences.
   * Handles Cookie writing AND Database syncing automatically.
   *
   * For authenticated users: Updates both cookie (instant feedback) and DB (persistence)
   * For anonymous users: Updates cookie only
   */
  async updatePreferences(
    newPrefs: Partial<VisitorPreferences>,
  ): Promise<void> {
    const updatedPrefs: VisitorPreferences = {
      theme: String(
        newPrefs.theme ??
          this.raw.preferences?.theme ??
          DEFAULT_PREFERENCES.theme,
      ),
      colorMode: String(
        newPrefs.colorMode ??
          this.raw.preferences?.colorMode ??
          DEFAULT_PREFERENCES.colorMode,
      ),
      uiLanguage: String(
        newPrefs.uiLanguage ??
          this.raw.preferences?.uiLanguage ??
          DEFAULT_PREFERENCES.uiLanguage,
      ),
    };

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
    if (!this.raw.isAnonymous && this.db) {
      try {
        const currentUser = (await this.db
          .prepare("SELECT settings FROM users WHERE id = ?")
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
            UPDATE users
            SET settings = ?, updated_at = datetime('now')
            WHERE id = ? AND (settings = ? OR settings IS NULL)
          `,
          )
          .bind(JSON.stringify(updatedSettings), this.raw.id, originalSettings)
          .run();

        if (result.meta && result.meta.changes === 0) {
          log.warn("Settings changed during update, retrying...");

          const retryUser = (await this.db
            .prepare("SELECT settings FROM users WHERE id = ?")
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
              UPDATE users
              SET settings = ?, updated_at = datetime('now')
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

    if (noteData.id === 1) {
      log.debug("canView: Note is id 1 (profile?), allowing.");
      return { allowed: true, reason: "Special case id 1" };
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
      return { allowed: true, reason: "Public/Unlisted content" };
    }

    if (this.raw.isAnonymous) {
      return { allowed: false, reason: "Private content requires identity" };
    }

    if (Number(this.raw.id) === Number(noteData.owner_id)) {
      return { allowed: true, reason: "Owner" };
    }

    return { allowed: false, reason: "Access denied" };
  }

  canEdit(note: Note | { raw: any } | { data: any }): PermissionResult {
    log.debug("Checking edit permission:", {
      isAnonymous: this.raw.isAnonymous,
      visitorId: this.raw.id,
      visitorUsername: this.raw.username,
    });

    if (this.raw.isAnonymous)
      return { allowed: false, reason: "Anonymous cannot edit" };
    const noteData =
      "raw" in note ? note.raw : "data" in note ? (note as any).data : note;

    const canEdit = this.raw.id === noteData.owner_id;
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
    if (this.raw.isAnonymous)
      return { allowed: false, reason: "Anonymous cannot delete" };
    const noteData =
      "raw" in note ? note.raw : "data" in note ? (note as any).data : note;
    return Number(this.raw.id) === Number(noteData.owner_id) ||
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
