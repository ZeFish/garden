/**
 * @stnd/astro Astro Integration
 *
 * The core orchestration layer that bootstraps the Standard module system,
 * manages assets, virtual modules, and proxies lifecycle hooks.
 */
import { fileURLToPath, pathToFileURL } from "url";
import * as path from "path";
import { createRequire } from "module";
import Log from "@stnd/log";
import { deepMerge } from "@stnd/utils";
import { loadModules } from "@stnd/modules/loader";
import {
  generateConfigModule,
  generateModulesModule,
  generateModulesMetadataModule,
  generateStylesModule,
  generateComponentsModule,
  generateMiddlewareModule,
  generateActionsModule,
  generateHooksModule,
  generateContentModule,
} from "@stnd/modules/virtual";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default function standard(options = {}) {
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
          "@stnd/modules/enhance",
          "@stnd/modules/styles",
          "@stnd/modules/robots",
          "@stnd/modules/headers",
          "@stnd/modules/manifest",
          "@stnd/modules/sitemap",
          "@stnd/fonts/inter",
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

        const { modules, loadedPaths } = await loadModules({
          config,
          finalConfig,
          injectRoute,
          injectScript,
        });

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
          "hook",
          "md",
          "modules",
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

        Object.assign(aliases, modules.aliases || {});

        // @modules — canonical alias for the app's vertical slice folder
        // Every @stnd/astro app gets this for free. No configuration needed.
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
            if (id.startsWith("virtual:stnd/"))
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
              // On exclut uniquement le Standard Garden de l'optimisation
              exclude: packages.map((p) => `@stnd/${p}`),
            },
            ssr: {
              noExternal: ["@stnd/*", "@iconify/svelte"],
            },
          },
        });

        // 6. Asset Injection (Virtual Style Module + Individual Scripts)
        log.debug(
          `Assets: ${modules.styles.length} styles, ${modules.scripts.length} scripts, ${modules.head.length} head tags`,
        );

        // Inject the virtual styles module automatically (Clean & SSR-Safe)
        if (modules.styles.length > 0) {
          injectScript("page-ssr", 'import "virtual:stnd/styles";');
          injectScript("page", 'import "virtual:stnd/styles";');
        }
        // Ensure Standard Lab client is always available so the dev toolbar Lab button works
        injectScript("page", 'import "@stnd/client/standard.lab.js";');

        [...new Set(modules.scripts)].forEach((s) => {
          injectScript("page", `import ${JSON.stringify(s)};`);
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
