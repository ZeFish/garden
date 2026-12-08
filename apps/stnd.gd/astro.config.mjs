import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import standard from "@stnd/core";
import { ssrDepsPlugin } from "@stnd/cloudflare";

// https://astro.build/config
export default defineConfig({
  site: "https://standard.garden",
  output: "server",
  // No app uses `Astro.session` (better-auth owns its own sessions), so drop the
  // session runtime + unstorage from the SSR bundle. Astro 7.2+ / adapter 14.2+.
  session: false,
  security: {
    checkOrigin: false,
  },
  adapter: cloudflare({
    // Astro is deliberately out of the image path here. Delivery is handled one
    // layer up by `cfImage` in @stnd/press (tuned in modules/core/index.module.js):
    // it rewrites every rendered <img> into /cdn-cgi/image/…, so Cloudflare Image
    // Transformations sits in front of /cdn/[...path], which serves the original.
    // Must stay explicit — omitting this option defaults to "cloudflare-binding",
    // which expects an IMAGES binding this app does not declare.
    imageService: "passthrough",
    // Parallel CI builds race for the default inspector port 9229 (EADDRINUSE).
    inspectorPort: process.env.CI ? false : undefined,
    // CI / `pnpm check` have no Cloudflare API token; disable remote proxy
    // bindings (e.g. Vectorize `remote = true`) when running offline checks.
    remoteBindings:
      process.env.CI || process.env.CLOUDFLARE_VITE_FORCE_LOCAL === "true"
        ? false
        : undefined,
  }),
  vite: {
    build: {
      chunkSizeWarningLimit: 1500,
    },
    ssr: {
      external: [
        "cloudflare:workers",
        // Prevent the SSR bundler from graph-walking prismjs's full
        // component autoloader (~300 files, many with circular requires
        // among each other) — only the 7 explicitly imported languages
        // in @stnd/press are actually needed.
        "prismjs/components/index.js",
        "prismjs/plugins/autoloader/prism-autoloader.js",
      ],
    },
    resolve: {
      dedupe: ["svelte"],
    },
    // Framework SSR deps come from @stnd/cloudflare; only app-specific deps
    // (auth, payments, editor, sketches) are declared here.
    plugins: [
      ssrDepsPlugin({
        ssrInclude: [
          "resend",
          "stripe",
          "kysely",
          "kysely-d1",
        ],
        // better-auth imports its Kysely adapter lazily, and the optimizer
        // re-hashes that chunk mid-request ("The file does not exist at
        // .../deps_ssr/kysely-adapter-*.js"), silently failing session
        // validation on a cold dev server. It cannot be fixed with `include`;
        // loading these straight from node_modules does. README #1.
        ssrExclude: [
          "better-auth",
          "@better-auth/passkey",
          "@better-auth/kysely-adapter",
        ],
        clientInclude: [
          "codemirror",
          "@codemirror/state",
          "@codemirror/view",
          "@codemirror/autocomplete",
          "@codemirror/language",
          "@codemirror/lang-markdown",
          "@codemirror/lang-yaml",
          "better-auth/svelte",
          "@better-auth/passkey/client",
          "better-auth/client/plugins",
          "p5",
          "bezier-easing",
        ],
      }),
    ],
  },
  integrations: [
    standard({
      title: "Standard Garden",
      logLevel: "INFO",
      moduleFolder: "modules",
      moduleLoad: ["@stnd/account", "@stnd/modules/security-txt"],
      // /.well-known/security.txt: where to report a vulnerability.
      securityTxt: { contact: "mailto:hello@standard.garden" },
      // The framework's security headers (@stnd/modules/headers) enforce a content
      // policy by default. This app is the exception: report-only until the
      // violations counted at /api/csp-report stay empty (writer, sign-in and
      // personal domains load more than the other sites); then drop `mode`.
      security: {
        csp: {
          mode: "report-only",
          extend: {
            "script-src": ["https://plausible.ffp.co"],
            // Personal domains call the commons (sign-in hand-off, publishing).
            "connect-src": [
              "https://standard.garden",
              "https://*.standard.garden",
              "https://plausible.ffp.co",
            ],
          },
        },
      },
    }),
  ],
});
