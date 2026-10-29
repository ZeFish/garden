import { betterAuth } from "better-auth";
import { passkey } from "@better-auth/passkey";
import { magicLink, emailOTP } from "better-auth/plugins";
import { Kysely } from "kysely";
import { D1Dialect } from "kysely-d1";
import { createKyselyAdapter } from "@better-auth/kysely-adapter";
import config from "virtual:stnd/config";
import Log from "@stnd/log";

const log = Log({ scope: "Account" });

/**
 * Resolves a configuration value based on the current environment.
 * Accepts either a direct value (string/array) or an object with
 * 'dev', 'preview', and 'production' keys.
 */
function resolveConfigValue(value, env) {
  if (!value) return undefined;
  if (typeof value === "string" || Array.isArray(value)) return value;

  const isDev = import.meta.env.DEV;
  const isPreview = !!env?.CF_PAGES && env?.CF_PAGES_BRANCH !== "main";

  if (isDev) {
    return value.dev || value.preview || value.production;
  } else if (isPreview) {
    return value.preview || value.production || value.dev;
  } else {
    return value.production || value.preview || value.dev;
  }
}

/**
 * Creates the BetterAuth instance relying on standard config overrides
 * if available (e.g., config.account.db). Let's lazily initialize this to
 * avoid top-level await that can crash some environments.
 */

export function initAuth(env) {
  // In Cloudflare Workers, we must be careful with singletons that capture
  // request-bound resources (like D1 bindings).
  // We recreate the instance if the env changes or simply return a fresh one
  // to avoid "Cannot perform I/O on behalf of a different request".

  // Expected standard config structure:
  // config.account = {
  //   db: env.ADE_DB,
  //   googleClientId: env.GOOGLE_CLIENT_ID,
  //   googleClientSecret: env.GOOGLE_CLIENT_SECRET,
  //   baseURL: "https://your.site",
  //   secret: env.JWT_SECRET,
  //   rpName: "Your site",            // shown in the emails and in passkey prompts
  //   emailFrom: "auth@your.site",    // sender of the sign-in emails
  //   supportEmail: "help@your.site", // target of the List-Unsubscribe mailto
  //   emailFooter: "You received this email because someone asked to sign in to Your site.", // plain text
  //   emailManageLabel: "Manage your account", // text of the link under the footer
  //   trustedOrigins: [...],          // defaults to the base URL plus the local dev origins
  // }

  const accountConfig = config.account || {};

  // For D1 bindings (Cloudflare Workers)
  // BetterAuth expects standard adapter syntax. If a raw D1 binding is provided,
  // Svelte/Astro usually relies on an adapter package like better-sqlite3 or d1
  let database = accountConfig.db || env?.DB || env?.ADE_DB || env?.Garden;

  log.debug(
    `[initAuth] Determining database. Have ADE_DB? ${!!env?.ADE_DB}. Have DB? ${!!env?.DB}. Have Garden? ${!!env?.Garden}`,
  );
  log.debug(`[initAuth] database Type: ${typeof database}`);
  if (database) {
    log.debug(`[initAuth] database keys: ${Object.keys(database).join(", ")}`);
  } else {
    log.warn(
      "No database connection provided to Account module in config.account.db",
    );
  }

  try {
    log.debug("[initAuth] Calling betterAuth(...)");

    const resolvedBaseURL = resolveConfigValue(accountConfig.baseURL, env);
    const siteURL =
      resolvedBaseURL || (env.BASE_URL ? env.BASE_URL : "http://localhost:8089");
    const appName = accountConfig.rpName || env.RP_NAME || "Standard";
    const rawEmailFrom = accountConfig.emailFrom || env.EMAIL_FROM;
    const fromHeader = !rawEmailFrom
      ? undefined
      : rawEmailFrom.includes("<")
        ? rawEmailFrom
        : `${appName} <${rawEmailFrom}>`;
    const supportEmail = accountConfig.supportEmail || env.SUPPORT_EMAIL;
    const footerText =
      accountConfig.emailFooter ||
      `You received this email because someone asked to sign in to ${appName}.`;
    const manageLabel = accountConfig.emailManageLabel || "Manage your account";
    const unsubscribeHeader = [
      `<${siteURL}>`,
      supportEmail ? `<mailto:${supportEmail}?subject=unsubscribe>` : null,
    ]
      .filter(Boolean)
      .join(", ");
    // The same closing note for every email: why it was sent, and where to manage the account.
    const emailFooterHtml = `
                      <p style="color:#888; font-size:12px; line-height:1.5; margin:0;">
                        ${footerText}<br />
                        <a href="${siteURL}" style="color:#444; text-decoration:underline;">${manageLabel}</a>
                      </p>`;
    const resolvedTrustedOrigins = resolveConfigValue(
      accountConfig.trustedOrigins,
      env,
    ) || [
        siteURL,
        // Local dev servers, ADE Desktop (Vite dev server and Tauri WebView)
        "http://localhost:8089",
        "http://localhost:1420",
        "tauri://localhost",
      ];

    const isDev = import.meta.env.DEV;
    const resolvedSecret =
      accountConfig.secret ||
      env.BETTER_AUTH_SECRET ||
      env.JWT_SECRET;

    if (!resolvedSecret) {
      if (!isDev) {
        throw new Error(
          "FATAL: BETTER_AUTH_SECRET (or JWT_SECRET) is required in production environments. Set it with `wrangler secret put BETTER_AUTH_SECRET`."
        );
      }
      log.warn("Using insecure fallback 'dev-secret-key' in development mode.");
    }

    const secret = resolvedSecret || "dev-secret-key";

    const auth = betterAuth({
      baseURL: siteURL,
      secret,
      advanced: {
        trustedOrigins: resolvedTrustedOrigins,
        useSecureCookies: !isDev,
      },
      session: {
        expiresIn: 60 * 60 * 24 * 7, // 7 days
        updateAge: 60 * 60 * 24, // Refresh every 24 hours
        cookieCache: {
          enabled: true,
          maxAge: 60 * 5, // 5 minutes cache in signed cookie
        },
      },
      rateLimit: {
        enabled: true,
        window: 60,
        max: 100,
        customRules: {
          "/sign-in/email": { window: 60, max: 5 },
          "/sign-up/email": { window: 60, max: 3 },
          "/magic-link/send": { window: 60, max: 3 },
          "/email-otp/send-verification-otp": { window: 60, max: 3 },
          "/passkey/verify-authentication": { window: 60, max: 10 },
        },
      },
      database: {
        db: new Kysely({
          dialect: new D1Dialect({
            database: database,
          }),
        }),
        type: "sqlite",
      },
      emailAndPassword: {
        enabled: true,
        minPasswordLength: 8,
        maxPasswordLength: 128,
      },
      user: {
        additionalFields: {
          access_rights: {
            type: "string",
            required: false,
            defaultValue: "{}",
          },
          settings: {
            type: "string",
            required: false,
            defaultValue: "{}",
          },
        },
      },
      socialProviders: {
        ...(accountConfig.googleClientId || env?.GOOGLE_CLIENT_ID ? {
          google: {
            clientId: accountConfig.googleClientId || env?.GOOGLE_CLIENT_ID || "",
            clientSecret: accountConfig.googleClientSecret || env?.GOOGLE_CLIENT_SECRET || "",
          },
        } : {}),
        // Apple Sign In — requires Apple Developer Program ($99/year)
        // Uncomment and set APPLE_CLIENT_ID + APPLE_CLIENT_SECRET when ready
        // ...(accountConfig.appleClientId || env?.APPLE_CLIENT_ID ? {
        //   apple: {
        //     clientId: accountConfig.appleClientId || env?.APPLE_CLIENT_ID || "",
        //     clientSecret: accountConfig.appleClientSecret || env?.APPLE_CLIENT_SECRET || "",
        //   },
        // } : {}),
      },
      plugins: [
        passkey({
          rpID: accountConfig.rpID || env.RP_ID || "localhost",
          rpName: appName,
        }),
        magicLink({
          sendMagicLink: async ({ email, token, url }) => {
            log.info(`Mock sending Magic Link to ${email}: ${url}`);

            if (!fromHeader) {
              log.warn("config.account.emailFrom (or EMAIL_FROM) is not set. Email not sent.");
              return;
            }

            if (!env.RESEND_API_KEY) {
              if (import.meta.env.DEV) return;
              log.warn("RESEND_API_KEY is not set. Magic Link not sent.");
              return;
            }

            try {
              const res = await fetch("https://api.resend.com/emails", {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${env.RESEND_API_KEY}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  from: fromHeader,
                  to: email,
                  subject: `Your login link to ${appName}`,
                  headers: { "List-Unsubscribe": unsubscribeHeader },
                  html: `
                    <div style="font-family: system-ui, sans-serif; max-width: 600px; margin: 0 auto; color: #111;">
                      <h1>Welcome!</h1>
                      <p>Click the link below to sign in:</p>
                      <a href="${url}" style="display:inline-block; padding:12px 24px; background:#111; color:#fff; text-decoration:none; border-radius:4px; font-weight:bold;">Sign In</a>
                      <p style="margin-top:24px; color:#666; font-size:14px;">This link expires in 15 minutes.</p>
                      <hr style="border:none; border-top:1px solid #e5e7eb; margin:24px 0;" />
${emailFooterHtml}
                    </div>
                  `,
                }),
              });
              if (!res.ok) throw new Error(await res.text());
            } catch (e) {
              log.error("Failed to send Magic Link email:", e);
            }
          },
        }),
        emailOTP({
          async sendVerificationOTP({ email, otp, type }) {
            log.info(`Mock sending OTP ${otp} to ${email}`);

            if (!fromHeader) {
              log.warn("config.account.emailFrom (or EMAIL_FROM) is not set. Email not sent.");
              return;
            }

            if (!env.RESEND_API_KEY) {
              if (import.meta.env.DEV) return;
              log.warn("RESEND_API_KEY is not set. OTP not sent.");
              return;
            }

            try {
              const res = await fetch("https://api.resend.com/emails", {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${env.RESEND_API_KEY}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  from: fromHeader,
                  to: email,
                  subject: `Your login code: ${otp}`,
                  headers: { "List-Unsubscribe": unsubscribeHeader },
                  html: `
                    <div style="font-family: system-ui, sans-serif; max-width: 600px; margin: 0 auto; color: #111;">
                      <h1>Your Login Code</h1>
                      <p>Use the following code to sign in to ${appName}:</p>
                      <div style="font-size: 32px; font-weight: bold; letter-spacing: 4px; padding: 20px; background: #f4f4f5; text-align: center; border-radius: 8px; margin: 24px 0;">
                        ${otp}
                      </div>
                      <p style="color:#666; font-size:14px;">This code expires in 10 minutes.</p>
                      <hr style="border:none; border-top:1px solid #e5e7eb; margin:24px 0;" />
${emailFooterHtml}
                    </div>
                  `,
                }),
              });
              if (!res.ok) throw new Error(await res.text());
            } catch (e) {
              log.error("Failed to send OTP email:", e);
            }
          }
        }),
      ],
    });
    log.debug("[initAuth] betterAuth successfully initialized");
    return auth;
  } catch (e) {
    log.error("[initAuth] FATAL: betterAuth failed to initialize", e);
    throw e;
  }
}
