/**
 * @stnd/astro Astro Integration
 *
 * The core orchestration layer that bootstraps the Standard plugin system,
 * manages assets, virtual modules, and proxies lifecycle hooks.
 */
import { fileURLToPath, pathToFileURL } from "url";
import * as path from "path";
import { createRequire } from "module";
import Log from "@stnd/log";
import { deepMerge } from "@stnd/utils";
import { loadPlugins } from "@stnd/folio/loader";
import {
  generateConfigModule,
  generatePluginsModule,
  generatePluginsMetadataModule,
  generateStylesModule,
  generateComponentsModule,
  generateMiddlewareModule,
  generateActionsModule,
  generateHooksModule,
  generateContentModule,
} from "@stnd/folio/virtual";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default function standard(options = {}) {
  const log = Log({ scope: "Core" });
  let allLifecycleExtensions = [];

  /** Helper to filter registered hooks by name */
  const activeHooks = (name) => {
    return allLifecycleExtensions.filter((e) => e.hook === name);
  };

  /** Helper to import and execute a hook from a plugin */
  const proxyHook = async (hookExt, args) => {
    try {
      const runner = await import(pathToFileURL(hookExt.entrypoint).href);
      const fn = runner.onRequest || runner.default || runner.handler || runner;
      if (typeof fn === "function") {
        await fn(args);
      }
    } catch (e) {
      log.error(
        `Failed to execute plugin hook [${hookExt.hook}] from [${hookExt.pluginId}]:`,
        e,
      );
    }
  };

  const integration = {
    name: "@stnd/astro",
    hooks: {
      "astro:config:setup": async ({
        config,
        updateConfig,
        injectScript,
        injectRoute,
        addMiddleware,
        addWatchFile,
        addDevToolbarApp,
      }) => {
        log.info("Phase: [config:setup] starting...");

        // Register Standard Debug Toggle in Astro Dev Bar
        addDevToolbarApp({
          id: "stnd-debug",
          name: "Standard Debug",
          entrypoint: fileURLToPath(
            new URL("./src/dev-toolbar/debug-toggle.js", import.meta.url),
          ),
        });
        addDevToolbarApp({
          id: "stnd-lab",
          name: "Standard Lab",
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

        const baseOptions = {
          pluginFolder: "folio",
          pluginLoad: [
            "@stnd/folio/styles",
            "@stnd/folio/robots",
            "@stnd/folio/headers",
            "@stnd/folio/manifest",
            "@stnd/folio/sitemap",
            "@stnd/fonts/inter",
          ],
        };

        if (options && options.pluginLoad) {
          baseOptions.pluginLoad = [];
        }

        const finalConfig = deepMerge({}, baseOptions, safeConfig, options);
        globalThis.__STANDARD_CONFIG__ = finalConfig;

        // 2. Load Plugins and Assets
        const {
          runtimeModules,
          componentExtensions,
          middlewareExtensions,
          integrationExtensions,
          actionsExtensions,
          lifecycleExtensions,
          contentExtensions,
          aliasExtensions,
          styleExtensions,
          scriptExtensions,
          headExtensions,
          loadedPaths,
        } = await loadPlugins({
          config,
          finalConfig,
          injectRoute,
          injectScript,
        });

        // Watch System: Trigger reload when manifest modify
        loadedPaths.forEach((p) => {
          addWatchFile(p);
        });

        // Watch System: Watch the plugin folder for new additions
        if (finalConfig.pluginFolder) {
          const pluginRoot = path.resolve(
            fileURLToPath(config.root),
            finalConfig.pluginFolder,
          );
          addWatchFile(pluginRoot);
        }

        allLifecycleExtensions = lifecycleExtensions;

        // 3. Register Middlewares
        if (addMiddleware && middlewareExtensions.length > 0) {
          const sortedMiddleware = [...middlewareExtensions].sort(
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
          "md",
          "folio",
          "client",
          "cloudflare",
          "ai",
          "launcher",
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

        Object.assign(aliases, aliasExtensions || {});

        // @folio — canonical alias for the app's vertical slice folder
        // Every @stnd/astro app gets this for free. No configuration needed.
        if (finalConfig.pluginFolder) {
          const folioRoot = path.resolve(
            fileURLToPath(config.root),
            finalConfig.pluginFolder,
          );
          aliases["@folio"] = folioRoot;
          aliases["@folio/"] = folioRoot + "/";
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
        // plugin lands in the actual merged Vite config, not a stale reference.
        const virtualModulePlugin = {
          name: "vite-plugin-stnd",
          resolveId(id) {
            if (id.startsWith("virtual:stnd/"))
              return "\0" + id.replace("virtual:", "virtual-");
          },
          load(id) {
            const appHooks = lifecycleExtensions.filter(
              (e) => !e.hook.startsWith("astro:"),
            );
            if (id === "\0virtual-stnd/config")
              return generateConfigModule(finalConfig);
            if (id === "\0virtual-stnd/plugins")
              return generatePluginsModule(runtimeModules);
            if (id === "\0virtual-stnd/plugins-metadata")
              return generatePluginsMetadataModule(runtimeModules);
            if (id === "\0virtual-stnd/components")
              return generateComponentsModule(componentExtensions);
            if (id === "\0virtual-stnd/middleware")
              return generateMiddlewareModule(middlewareExtensions);
            if (id === "\0virtual-stnd/actions")
              return generateActionsModule(actionsExtensions);
            if (id === "\0virtual-stnd/hooks")
              return generateHooksModule(appHooks);
            if (id === "\0virtual-stnd/styles")
              return generateStylesModule(styleExtensions);
            if (id === "\0virtual-stnd/content")
              return generateContentModule(contentExtensions);
          },
        };

        updateConfig({
          vite: {
            plugins: [virtualModulePlugin],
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
              entries: (runtimeModules || [])
                .map((m) =>
                  m.__importPath ? fileURLToPath(m.__importPath) : null,
                )
                .filter(Boolean),
              // On exclut uniquement le Standard Garden de l'optimisation
              exclude: packages.map((p) => `@stnd/${p}`),
            },
            ssr: {
              noExternal: ["@stnd/*"],
            },
          },
        });

        // 6. Asset Injection (Virtual Style Module + Individual Scripts)
        log.debug(
          `Assets: ${styleExtensions.length} styles, ${scriptExtensions.length} scripts, ${headExtensions.length} head tags`,
        );

        // Inject the virtual styles module automatically (Clean & SSR-Safe)
        if (styleExtensions.length > 0) {
          injectScript("page-ssr", 'import "virtual:stnd/styles";');
          injectScript("page", 'import "virtual:stnd/styles";');
          injectScript("page", 'import "@stnd/client/standard.lab.js";');
        }

        [...new Set(scriptExtensions)].forEach((s) => {
          injectScript("page", `import ${JSON.stringify(s)};`);
        });

        headExtensions.forEach((h) => {
          if (h.type === "script") {
            injectScript("page-ssr", `import ${JSON.stringify(h.content)};`);
          } else if (h.type === "inline") {
            injectScript("head-inline", h.content);
          }
        });

        log.info("Phase: [config:setup] success");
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
        log.success("Kernel Ready (dev)!");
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
