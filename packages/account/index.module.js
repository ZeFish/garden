/**
 * Account Module Manifest
 *
 * Exposes BetterAuth authentication via the Standard Module System.
 * Handles routes, middleware, and exports the User model.
 */
export default {
  id: "stnd-account",
  name: "Stnd :: Account",
  description:
    "User authentication, Google OAuth, and Passkeys support using BetterAuth.",

  routes: [
    {
      path: "/api/auth/[...all]",
      entrypoint: "./route.js",
    },
  ],
  middleware: [
    {
      entrypoint: "./middleware.js",
      order: -100, // Run early
    },
  ],
  optimizeDeps: [
    "better-auth",
    "better-auth/db",
    "better-auth/plugins",
    "@better-auth/passkey",
    "kysely",
    "kysely-d1",
    "@better-auth/kysely-adapter",
  ],
  store: {
    user: "./models/User.js#userStore",
  },
  aliases: {
    // Allows `import { auth } from "@stnd/account/auth"`
    "@stnd/account/auth": "./auth.js",
    "@stnd/account/client": "./client.svelte.js",
    "@stnd/account/models": "./models",
    "@stnd/account/ui": "./ui",
    "@stnd/account/views": "./views",
  },
  hooks: {
    // No "::login" launcher:view hook here: apps that want a login view
    // must register their own (see apps/stnd.gd/modules/launcher). Two
    // modules both registering "::login" with override:true made the
    // winner depend on module discovery order — a real "last one wins"
    // race. LoginView.svelte is still exported via the "@stnd/account/views"
    // alias for apps that want to register it themselves.
    "launcher:action": [
      {
        action: "./actions/system.js",
        meta: { label: "Account System Actions" },
      },
    ],
  },
};
