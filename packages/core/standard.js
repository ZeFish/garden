/**
 * @stnd/core Astro Integration
 *
 * The core orchestration layer that bootstraps the Standard module system,
 * manages assets, virtual modules, and proxies lifecycle hooks.
 */
import { fileURLToPath, pathToFileURL } from "url";
import * as path from "path";
import * as fs from "fs";
import { createRequire } from "module";
import Log from "@stnd/log";
import { deepMerge, mergeModuleConfigs } from "@stnd/utils";
import { loadModules } from "./src/loader.js";
import {
  generateConfigModule,
  generateModulesModule,
  generateModulesMetadataModule,
  generateStylesModule,
  generateScriptsModule,
  generateClientInitModule,
  generateComponentsModule,
  generateMiddlewareModule,
  generateActionsModule,
  generateHooksModule,
  generateContentModule,
  generateStoreModule,
} from "./src/virtual.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default function standard(options = {}) {
  const startTime = performance.now();
  const log = Log({
    scope: "Core",
    level: options?.debug ? "DEBUG" : undefined,
  });
  let allLifecycleExtensions = [];

  /** Helper to filter registered hooks by name */
  const activeHooks = (name) => {
    return allLifecycleExtensions.filter((e) => e.hook === name);
  };

  /** Helper to import and execute a hook from a module */
  const proxyHook = async (hookExt, args) => {
    try {
      const runner = await import(pathToFileURL(hookExt.entrypoint).href);
      const fn = runner.onRequest || runner.default || runner.handler || runner;
      if (typeof fn === "function") {
        await fn(args);
      }
    } catch (e) {
      log.error(
        `Failed to execute module hook [${hookExt.hook}] from [${hookExt.moduleId}]:`,
        e,
      );
    }
  };

  const integration = {
    name: "@stnd/core",
    hooks: {
      "astro:config:setup": async ({
        command,
        config,
        updateConfig,
        injectScript,
        injectRoute,
        addMiddleware,
        addWatchFile,
        addDevToolbarApp,
      }) => {
        log.debug("Phase: [config:setup] starting...");

        // Register Standard Debug Toggle in Astro Dev Bar
        addDevToolbarApp({
          id: "stnd-debug",
          name: "Standard Debug",
          icon: "puzzle",
          entrypoint: fileURLToPath(
            new URL("./src/dev-toolbar/debug-toggle.js", import.meta.url),
          ),
        });
        addDevToolbarApp({
          id: "stnd-lab",
          name: "Standard Lab",
          icon: "robot",
          entrypoint: fileURLToPath(
            new URL("./src/dev-toolbar/lab-toggle.js", import.meta.url),
          ),
        });

        // 1. Prepare Base Configuration
        const safeConfig = {};
        const unsafeKeys = [
          "vite",
          "integrations",
          "server",
          "adapter",
          "markdown",
          "build",
          "_ai",
          "_cloudflare",
        ];
        for (const key in config) {
          if (!unsafeKeys.includes(key)) safeConfig[key] = config[key];
        }

        // Gold Standard defaults — every @stnd site ships with these.
        // Users extend via `moduleLoad`, opt-out via `moduleExclude`.
        const GOLD_STANDARD_MODULES = [
          // System UI — every page gets these
          "@stnd/modules/toast",
          "@stnd/modules/confetti",
          "@stnd/modules/lab",
          "@stnd/modules/launcher",

          // Styles & fonts
          "@stnd/modules/styles",
          "@stnd/fonts/inter",
          "@stnd/fonts/source-serif-4",
          "@stnd/fonts/ibm-plex-mono",

          // Client enhancements
          "@stnd/modules/copy-buttons",
          "@stnd/modules/image-zoom",
          "@stnd/modules/scroll-wrappers",

          // Content enhancements
          "@stnd/modules/mermaid",
          "@stnd/modules/math",

          // SEO & web standards
          "@stnd/modules/robots",
          "@stnd/modules/headers",
          "@stnd/modules/manifest",
          "@stnd/modules/sitemap",
        ];

        const baseOptions = {
          moduleFolder: "modules",
        };

        // Merge everything except moduleLoad (we handle that ourselves)
        const {
          moduleLoad: userModuleLoad,
          moduleExclude: userModuleExclude,
          ...restOptions
        } = options || {};
        const finalConfig = deepMerge({}, baseOptions, safeConfig, restOptions);

        // Build the final module list: gold standard + user additions - exclusions
        const excludeSet = new Set(userModuleExclude || []);
        const goldModules = GOLD_STANDARD_MODULES.filter(
          (m) => !excludeSet.has(m),
        );
        const userModules = (userModuleLoad || []).filter(
          (m) => !GOLD_STANDARD_MODULES.includes(m),
        );
        finalConfig.moduleLoad = [...goldModules, ...userModules];
        globalThis.__STANDARD_CONFIG__ = finalConfig;

        // Keep user-level config separate so it can override module contributions
        const userConfig = { ...restOptions };

        const { modules, loadedPaths } = await loadModules({
          command,
          config,
          finalConfig,
          injectRoute,
          injectScript,
        });

        // Merge module config contributions (in load order), then user config on top.
        // deepMerge concatenates arrays (e.g. nav items) and recurses objects.
        if (modules.config.length > 0) {
          const merged = mergeModuleConfigs(
            finalConfig,
            modules.config,
            userConfig,
          );
          Object.assign(finalConfig, merged);
          globalThis.__STANDARD_CONFIG__ = finalConfig;
          log.debug(
            `Config: merged contributions from ${modules.config.length} module(s)`,
          );
        }

        // Actions Check: If modules provide actions, ensure the project has the bridge file
        if (modules.actions.length > 0) {
          const rootPath = fileURLToPath(config.root);
          // Check for index.ts, index.js or index.mjs
          const hasActionsFile = [".ts", ".js", ".mjs"].some((ext) =>
            fs.existsSync(path.resolve(rootPath, `src/actions/index${ext}`)),
          );

          if (!hasActionsFile) {
            log.warn(
              `Modules define actions but 'src/actions/index.ts' is missing.\n` +
                `      Actions will trigger 404 errors without this bridge file.\n` +
                `      See fix: https://stnd.build/actions-404`,
            );
          }
        }

        // Watch System: Trigger reload when manifest modify
        loadedPaths.forEach((p) => {
          addWatchFile(p);
        });

        // Watch System: Watch the module folder for new additions
        if (finalConfig.moduleFolder) {
          const moduleRoot = path.resolve(
            fileURLToPath(config.root),
            finalConfig.moduleFolder,
          );
          addWatchFile(moduleRoot);
        }

        allLifecycleExtensions = modules.hooks;

        // 3. Register Middlewares
        if (addMiddleware && modules.middleware.length > 0) {
          const sortedMiddleware = [...modules.middleware].sort(
            (a, b) => (a.order || 0) - (b.order || 0),
          );
          sortedMiddleware.forEach((mw) => {
            addMiddleware({
              entrypoint: mw.entrypoint,
              order: (mw.order || 0) < 0 ? "pre" : "post",
            });
          });
        }

        // 4. Vite & Workspace Aliases (Universal Resolution)
        const require = createRequire(import.meta.url);
        const packages = [
          "styles",
          "utils",
          "log",
          "themes",
          "fonts",
          "ui",
          "layout",
          "modules",
          "client",
          "cloudflare",
          "ai",
          "launcher",
          "account",
          "press",
        ];

        const aliases = packages.reduce((acc, pkg) => {
          const pkgName = `@stnd/${pkg}`;
          try {
            const pkgMain = require.resolve(`${pkgName}/package.json`);
            const pkgDir = path.dirname(pkgMain);
            acc[pkgName] = pkgDir;
            acc[`${pkgName}/`] = path.join(pkgDir, "/");
          } catch (e) {
            // Fallback for monorepo development: assume packages/pkg exists
            const fallbackPath = path.resolve(__dirname, `../${pkg}`);
            log.debug(
              `Package ${pkgName} resolved via monorepo fallback: ${fallbackPath}`,
            );
            acc[pkgName] = fallbackPath;
            acc[`${pkgName}/`] = path.join(fallbackPath, "/");
          }
          return acc;
        }, {});

        Object.assign(aliases, modules.aliases || {});

        // @modules — canonical alias for the app's vertical slice folder
        // Every @stnd/core app gets this for free. No configuration needed.
        if (finalConfig.moduleFolder) {
          const moduleRoot = path.resolve(
            fileURLToPath(config.root),
            finalConfig.moduleFolder,
          );
          aliases["@modules"] = moduleRoot;
          aliases["@modules/"] = moduleRoot + "/";
        }

        // Fix for @iconify/svelte/dist/functions resolution in monorepo
        try {
          const iconifyRoot = path.dirname(
            require.resolve("@iconify/svelte/package.json"),
          );
          aliases["@iconify/svelte/dist/functions"] = path.join(
            iconifyRoot,
            "dist/functions.js",
          );
          aliases["@iconify/svelte/dist/functions/"] = path.join(
            iconifyRoot,
            "dist/",
          );
        } catch (e) {
          // Ignore if not found
        }

        // 5. Virtual Modules — must be registered via updateConfig so the
        // module lands in the actual merged Vite config, not a stale reference.
        const virtualModuleStnd = {
          name: "vite-module-stnd",
          resolveId(id) {
            if (!id.startsWith("virtual:stnd/")) return;
            // virtual:stnd/scripts and virtual:stnd/store are imported from
            // <script> tags (client-side), so the browser fetches the URL
            // directly in dev mode.  The \0 prefix gets encoded as __x00__
            // in the URL and the dev server doesn't decode it back → 404.
            // All other virtual modules are imported from the frontmatter
            // (SSR/Vite context) where \0 works fine.
            if (id === "virtual:stnd/scripts") return "virtual-stnd/scripts";
            if (id === "virtual:stnd/client-init")
              return "virtual-stnd/client-init";
            if (id === "virtual:stnd/store") return "virtual-stnd/store";
            return "\0" + id.replace("virtual:", "virtual-");
          },
          load(id) {
            const appHooks = modules.hooks.filter(
              (e) => !e.hook.startsWith("astro:"),
            );
            if (id === "\0virtual-stnd/config")
              return generateConfigModule(finalConfig);
            if (id === "\0virtual-stnd/modules")
              return generateModulesModule(modules.runtime);
            if (id === "\0virtual-stnd/modules-metadata")
              return generateModulesMetadataModule(modules.runtime);
            if (id === "\0virtual-stnd/components")
              return generateComponentsModule(modules.components);
            if (id === "\0virtual-stnd/middleware")
              return generateMiddlewareModule(modules.middleware);
            if (id === "\0virtual-stnd/actions")
              return generateActionsModule(modules.actions);
            if (id === "\0virtual-stnd/hooks")
              return generateHooksModule(appHooks);
            if (id === "\0virtual-stnd/styles")
              return generateStylesModule(modules.styles);
            if (id === "virtual-stnd/scripts")
              return generateScriptsModule(modules.scripts);
            if (id === "virtual-stnd/client-init")
              return generateClientInitModule(modules.client);
            if (id === "virtual-stnd/store")
              return generateStoreModule(modules.store);
            if (id === "\0virtual-stnd/content")
              return generateContentModule(modules.content);
          },
        };

        updateConfig({
          vite: {
            plugins: [virtualModuleStnd],
            resolve: {
              alias: aliases,
              // Indispensable en Monorepo pour que @stnd/* reste @stnd/* et soit bundlé
              // preserveSymlinks: true, -> dont apply it or common-ancestor-path will scream
              extensions: [
                ".astro",
                ".mjs",
                ".js",
                ".ts",
                ".jsx",
                ".tsx",
                ".json",
              ],
            },
            optimizeDeps: {
              entries: (modules.runtime || [])
                .map((m) =>
                  m.__importPath ? fileURLToPath(m.__importPath) : null,
                )
                .filter(Boolean),
              include: modules.optimizeDeps || [],
              // On exclut uniquement le Standard Garden de l'optimisation
              exclude: packages.map((p) => `@stnd/${p}`),
            },
            ssr: {
              noExternal: ["@stnd/*", "@iconify/svelte"],
            },
          },
        });

        // 6. Asset Injection (Virtual Style Module + Individual Scripts)
        // Collect external CDN script URLs into finalConfig so the virtual
        // config module exposes them. Base.astro renders them as <script> / <link>
        // tags directly in <head>, which is the only reliable path in
        // Astro 6 beta + Cloudflare adapter dev mode (where the injectScript
        // API's pipeline is bypassed entirely by the NonRunnablePipeline).
        const externalScripts = [
          ...new Set(
            (modules.scripts || []).filter((s) => /^https?:\/\//.test(s)),
          ),
        ];
        const externalStyles = [
          ...new Set(
            (modules.styles || []).filter((s) => /^https?:\/\//.test(s)),
          ),
        ];
        // Keep only local styles for static imports — external styles will be rendered via <link> tags in head.
        const localStyles = (modules.styles || []).filter(
          (s) => !/^https?:\/\//.test(s),
        );
        modules.styles = localStyles;

        if (externalScripts.length > 0) {
          finalConfig._externalScripts = externalScripts;
        }
        if (externalStyles.length > 0) {
          finalConfig._externalStyles = externalStyles;
        }
        if (externalScripts.length > 0 || externalStyles.length > 0) {
          globalThis.__STANDARD_CONFIG__ = finalConfig;
        }

        log.debug(
          `Assets: ${modules.styles.length} styles, ${modules.scripts.length} scripts, ${modules.head.length} head tags`,
        );

        // Inject the virtual styles module automatically (Clean & SSR-Safe)
        if (modules.styles.length > 0) {
          injectScript("page-ssr", 'import "virtual:stnd/styles";');
          injectScript("page", 'import "virtual:stnd/styles";');
        }

        // Inject the Standard OS runtime store (provide/inject)
        // Must run before components mount so inject() calls find their values.
        if (modules.store.length > 0) {
          injectScript("page", 'import "virtual:stnd/store";');
        }

        // Inject the client initialization script (auto-init and navigation refresh)
        if (modules.client.length > 0) {
          injectScript("page", 'import "virtual:stnd/client-init";');
        }

        const allScripts = [...new Set(modules.scripts)];
        allScripts.forEach((s) => {
          if (/^https?:\/\//.test(s)) {
            // External CDN scripts can't go through Vite's bundler (import).
            // Inject via `head-inline` — unlike the `page` stage, `head-inline`
            // is NOT gated by Astro's `isPage()` check, so it renders for ALL
            // routes including injected ones in dev mode (where `isPage()` can
            // return false due to path-normalization mismatches).
            injectScript(
              "head-inline",
              `{const _s=document.createElement("script");_s.src=${JSON.stringify(s)};document.head.appendChild(_s);}`,
            );
          } else {
            injectScript("page", `import ${JSON.stringify(s)};`);
          }
        });

        modules.head.forEach((h) => {
          if (h.type === "script") {
            injectScript("page-ssr", `import ${JSON.stringify(h.content)};`);
          } else if (h.type === "inline") {
            injectScript("head-inline", h.content);
          }
        });

        log.debug("Phase: [config:setup] success");
      },

      // --- Hook Proxying ---
      "astro:config:done": async (args) => {
        for (const h of activeHooks("astro:config:done"))
          await proxyHook(h, args);
      },
      "astro:server:setup": async (args) => {
        for (const h of activeHooks("astro:server:setup"))
          await proxyHook(h, args);
      },
      "astro:server:start": async (args) => {
        const { address } = args;
        const elapsed = Math.round(performance.now() - startTime);
        const url = `http://${address.address === "0.0.0.0" || address.address === "::" ? "localhost" : address.address}:${address.port}`;
        log.bannerSuccess(`Kernel Ready: ${url} (${elapsed}ms)`);
        for (const h of activeHooks("astro:server:start"))
          await proxyHook(h, args);
      },
      "astro:build:start": async (args) => {
        for (const h of activeHooks("astro:build:start"))
          await proxyHook(h, args);
      },
      "astro:build:setup": async (args) => {
        for (const h of activeHooks("astro:build:setup"))
          await proxyHook(h, args);
      },
      "astro:build:done": async (args) => {
        for (const h of activeHooks("astro:build:done"))
          await proxyHook(h, args);
      },
    },
  };

  return integration;
}
