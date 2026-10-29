/**
 * SSR dependency pre-bundling for the Cloudflare Workers module runner.
 *
 * Without this, Vite discovers SSR deps one-by-one during the first dev request;
 * each discovery triggers a re-optimization that replaces chunk files, and any
 * in-flight request crashes with "The file does not exist" or a 504. We
 * pre-declare deps in `optimizeDeps.include` so everything is bundled before the
 * first request hits the worker. (Vite issues #20867, #22004.)
 *
 * `ignoreOutdatedRequests` (Vite 8.2+, vitejs/vite#21364) is a belt-and-braces
 * addition, not a replacement for the lists below: it turns a hard 504 into a
 * soft continue when a dep escapes them. The lists stay because vitejs/vite#22303
 * is still open, and enumerating subpaths in `include` remains its documented
 * workaround. The real exit is Vite's `experimental.bundledDev` (full-bundle mode)
 * once it and @cloudflare/vite-plugin's support for it leave experimental.
 *
 * Dev-only (`apply: "serve"`). This plugin owns the **framework** deps that any
 * Standard app on Cloudflare needs (Astro internals, svelte, @stnd/press's
 * markdown/prism chain, etc.). An app passes its **own** deps via `ssrInclude` /
 * `clientInclude` — that keeps app-specific knowledge (auth, payments, editor)
 * in the app, per the framework's "no assumption bleed" rule.
 *
 * ## Re-test switch (`STND_SSR_DEPS`)
 *
 * This plugin is a workaround, and a workaround has to be re-measured, not
 * trusted. `STND_SSR_DEPS` lets the re-test protocol (tests/workarounds/,
 * README "Active Workarounds & Hacks" #1) run the same cold-start dev probe
 * three ways without editing any config:
 *
 *   unset / "full"  lists + `ignoreOutdatedRequests` (production behaviour)
 *   "net-only"      `ignoreOutdatedRequests` only, no pre-bundled lists
 *   "off"           the plugin does nothing
 *
 * ## `ssrExclude` — keeping a package out of the optimizer
 *
 * Packages listed in `ssrExclude` (an app-level option, like `ssrInclude`) are
 * kept OUT of the SSR dep optimizer (`optimizeDeps.exclude`) and removed from
 * the SSR include list, so Vite loads them straight from node_modules instead
 * of through re-hashed `deps_ssr/` chunks. This is the fix for README #1 on
 * stnd.gd: the crash came from a chunk `better-auth` imports lazily, which
 * cannot be listed in `include` but can be excluded (measured 2026-10-07:
 * 34 crash signatures over 6 cold starts without it, 0 with it).
 *
 * `STND_SSR_EXCLUDE` overrides the option for re-testing: a comma-separated
 * list, or `none` to turn the exclusion off and watch the bug come back.
 *
 * @param {{ ssrInclude?: string[], ssrExclude?: string[], clientInclude?: string[] }} [options]
 */
export function ssrDepsPlugin({ ssrInclude = [], ssrExclude: ssrExcludeOption = [], clientInclude = [] } = {}) {
  const mode = process.env.STND_SSR_DEPS || "full";
  if (!["full", "net-only", "off"].includes(mode)) {
    throw new Error(
      `STND_SSR_DEPS must be "full", "net-only" or "off" (got "${mode}")`,
    );
  }
  if (mode === "off") return { name: "stnd-cloudflare-ssr-deps", apply: "serve" };
  const withLists = mode === "full";
  const envExclude = process.env.STND_SSR_EXCLUDE;
  const ssrExclude =
    envExclude === undefined
      ? ssrExcludeOption
      : envExclude.split(",").map((x) => x.trim()).filter((x) => x && x !== "none");
  const isExcluded = (dep) => ssrExclude.some((pkg) => dep === pkg || dep.startsWith(pkg + "/"));

  // Deps shared by every Standard-on-Cloudflare app.
  const FRAMEWORK_SSR = [
    "astro/compiler-runtime",
    "nanostores",
    // Astro virtual modules (discovered at runtime otherwise)
    "astro/virtual-modules/transitions.js",
    "astro/virtual-modules/transitions-router.js",
    "astro/virtual-modules/transitions-types.js",
    "astro/virtual-modules/transitions-events.js",
    "astro/virtual-modules/transitions-swap-functions.js",
    "astro/virtual-modules/middleware.js",
    "astro/content/runtime",
    "astro/zod",
    "astro/toolbar",
    // Pulled in by `imageService: "passthrough"` / `compile` on server output.
    // Discovered on the first request otherwise, and that mid-flight
    // re-optimization is precisely what crashes the runner.
    "astro/assets/services/noop",
    "zod",
    // Astro actions (discovered at first request otherwise)
    "astro/actions/runtime/entrypoints/server.js",
    "astro/actions/runtime/entrypoints/route.js",
    // Icon utils
    "@iconify/utils",
    // Compression (@stnd/ingest)
    "fflate",
    // @stnd/press transitive deps
    "markdown-it",
    "markdown-it-anchor",
    "markdown-it-obsidian-callouts",
    "markdown-it-footnote",
    "prismjs",
    "prismjs/components/prism-bash.js",
    "prismjs/components/prism-yaml.js",
    "prismjs/components/prism-json.js",
    "prismjs/components/prism-markdown.js",
    "prismjs/components/prism-javascript.js",
    "prismjs/components/prism-typescript.js",
    "prismjs/components/prism-css.js",
    "yaml",
    "linkedom",
    "dompurify",
    // Dependencies of @stnd/ingest
    "html-to-md",
    "mammoth",
    "pdfjs-dist/legacy/build/pdf.mjs",
    // Rendu Svelte SSR
    "@astrojs/svelte/server.js",
  ];

  const FRAMEWORK_CLIENT = [
    "svelte",
    "svelte/internal/client",
    "svelte/internal",
    "svelte/store",
    "nanostores",
    "astro/toolbar",
    "astro/actions/runtime/entrypoints/client.js",
    "astro/virtual-modules/transitions-router.js",
    "astro/virtual-modules/transitions-types.js",
    "astro/virtual-modules/transitions-events.js",
    "astro/virtual-modules/transitions-swap-functions.js",
    "svelte/transition",
    "svelte/easing",
    "fflate",
    "yaml",
    // Dependencies of @stnd/ingest
    "html-to-md",
    "mammoth",
    "pdfjs-dist/legacy/build/pdf.mjs",
    "pdfjs-dist/legacy/build/pdf.worker.mjs",
  ];

  return {
    name: "stnd-cloudflare-ssr-deps",
    apply: "serve",
    config() {
      return {
        optimizeDeps: {
          include: withLists
            ? [
                ...FRAMEWORK_CLIENT,
                ...clientInclude,
                "pdfjs-dist",
                "pdfjs-dist/legacy/build/pdf.mjs",
                "pdfjs-dist/legacy/build/pdf.worker.mjs",
              ]
            : [],
          ignoreOutdatedRequests: true,
        },
      };
    },
    configEnvironment(name) {
      if (["ssr", "astro", "prerender", "server"].includes(name)) {
        return {
          optimizeDeps: {
            include: withLists
              ? [...FRAMEWORK_SSR, ...ssrInclude].filter((d) => !isExcluded(d))
              : [],
            ...(ssrExclude.length && { exclude: ssrExclude }),
            ignoreOutdatedRequests: true,
          },
        };
      }
      if (name === "client") {
        return {
          optimizeDeps: {
            include: withLists ? [...FRAMEWORK_CLIENT, ...clientInclude] : [],
            ignoreOutdatedRequests: true,
          },
        };
      }
    },
  };
}
