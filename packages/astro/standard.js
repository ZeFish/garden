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
import { loadPlugins } from "@stnd/plugins/loader";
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
} from "@stnd/plugins/virtual";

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
      }) => {
        log.info("Phase: [config:setup] starting...");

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
          pluginFolder: "plugins",
          pluginLoad: [
            "@stnd/plugins/design",
            "@stnd/plugins/robots",
            "@stnd/plugins/headers",
            "@stnd/plugins/manifest",
            "@stnd/plugins/sitemap",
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
          "design",
          "utils",
          "log",
          "themes",
          "fonts",
          "compo",
          "layout",
          "md",
          "plugins",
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
            log.warn(`Package ${pkgName} not resolved via node, using fallback: ${fallbackPath}`);
            acc[pkgName] = fallbackPath;
            acc[`${pkgName}/`] = path.join(fallbackPath, "/");
          }
          return acc;
        }, {});

        Object.assign(aliases, aliasExtensions || {});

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

        updateConfig({
          vite: {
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

        // 5. Asset Injection (Virtual Style Module + Individual Scripts)
        log.debug(
          `Assets: ${styleExtensions.length} styles, ${scriptExtensions.length} scripts, ${headExtensions.length} head tags`,
        );

        // Inject the virtual styles module automatically (Clean & SSR-Safe)
        if (styleExtensions.length > 0) {
          injectScript("page-ssr", 'import "virtual:standard/styles";');
          injectScript("page", 'import "virtual:standard/styles";');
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

        // 6. Virtual Modules
        config.vite.plugins.push({
          name: "vite-plugin-standard-internal",
          resolveId(id) {
            if (id.startsWith("virtual:standard/"))
              return "\0" + id.replace("virtual:", "virtual-");
          },
          load(id) {
            const appHooks = lifecycleExtensions.filter(
              (e) => !e.hook.startsWith("astro:"),
            );
            if (id === "\0virtual-standard/config")
              return generateConfigModule(finalConfig);
            if (id === "\0virtual-standard/plugins")
              return generatePluginsModule(runtimeModules);
            if (id === "\0virtual-standard/plugins-metadata")
              return generatePluginsMetadataModule(runtimeModules);
            if (id === "\0virtual-standard/components")
              return generateComponentsModule(componentExtensions);
            if (id === "\0virtual-standard/middleware")
              return generateMiddlewareModule(middlewareExtensions);
            if (id === "\0virtual-standard/actions")
              return generateActionsModule(actionsExtensions);
            if (id === "\0virtual-standard/hooks")
              return generateHooksModule(appHooks);
            if (id === "\0virtual-standard/styles")
              return generateStylesModule(styleExtensions);
            if (id === "\0virtual-standard/content")
              return generateContentModule(contentExtensions);
          },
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
