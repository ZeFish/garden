/**
 * @stnd/astro Astro Integration
 *
 * Standard framework orchestrater
 *
 */
import { fileURLToPath } from "url";
import * as path from "path";
import * as fs from "fs";

import Log from "@stnd/log";
import { deepMerge } from "@stnd/utils";
import { loadPlugins, discoverPluginFiles, buildPluginPatterns } from "@stnd/plugins/loader.js";
import {
  generateConfigModule,
  generatePluginsModule,
  generateUiModule,
  generateMiddlewareModule,
  generateActionsModule,
  generateHooksModule,
} from "@stnd/plugins/virtual.js";

// ES module compatibility
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ========================================
// HELPERS
// ========================================

// ========================================
// MAIN INTEGRATION
// ========================================

export default function standard(options = {}) {
  const log = Log({ scope: "Core" });
  const startTime = Date.now();
  const getDuration = (start, format = "ms") => {
    const ms = Date.now() - start;
    if (format === "human") {
      const minutes = Math.floor(ms / 60000);
      const seconds = ((ms % 60000) / 1000).toFixed(1);
      return minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`;
    }
    return `${ms.toFixed(0)}ms`;
  };

  // Get package version for banner
  let packageVersion = "0.0.0";
  try {
    const packagePath = path.join(
      path.dirname(fileURLToPath(import.meta.url)),
      "package.json",
    );
    const packageData = JSON.parse(fs.readFileSync(packagePath, "utf8"));
    packageVersion = packageData.version || "0.0.0";
    options.version = packageVersion;
  } catch (error) {
    // Fallback to default version if package.json can't be read
  }

  // Banner to indicate successful initialization
  log.banner(packageVersion);

  return {
    name: "@stnd/astro",
    hooks: {
      "astro:config:setup": async ({
        config,
        updateConfig,
        injectScript,
        injectRoute,
      }) => {
        const setupStart = Date.now();
        log.info("Phase: [config:setup] starting...");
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
          if (!unsafeKeys.includes(key)) {
            safeConfig[key] = config[key];
          }
        }

        const baseOptions = {
          pluginFolder: "plugins",
          pluginLoad: [
            "@stnd/plugins/design",
            "@stnd/plugins/robots",
            "@stnd/plugins/headers",
            "@stnd/plugins/manifest",
            "@stnd/plugins/sitemap",
          ],
        };
        const finalConfig = deepMerge({}, baseOptions, safeConfig, options);

        // Ensure site URL is set correctly
        if (!finalConfig.site?.url && finalConfig.url) {
          finalConfig.site = { ...finalConfig.site, url: finalConfig.url };
        }

        globalThis.__STANDARD_CONFIG__ = finalConfig;

        // 1. Configure Remark/Rehype Plugins (Removed per request)
        // Markdown configuration should be handled by the consumer or loaded differently if needed.

        // ============================================================
        // 🔌 PLUGIN AUTO-DISCOVERY
        // ============================================================
        //
        // Standard scans for plugin files in the application's src directory.
        // See plugins/loader.js for the complete implementation.
        // ============================================================

        const {
          runtimeModules,
          uiExtensions,
          middlewareExtensions,
          integrationExtensions,
          actionsExtensions,
          lifecycleExtensions,
          aliasExtensions,
        } = await loadPlugins({
          config,
          finalConfig,
          injectRoute,
          injectScript,
        });

        // Split Lifecycle Hooks: "astro:*" go to Integration, others go to Runtime Virtual Module
        const astroHooks = [];
        const customHooks = [];
        (lifecycleExtensions || []).forEach((ext) => {
          if (ext.hook.startsWith("astro:")) {
            astroHooks.push(ext);
          } else {
            customHooks.push(ext);
          }
        });

        // 2. Virtual Modules
        const virtualModulesPlugin = {
          name: "vite-plugin-standard-virtual",
          resolveId(id) {
            if (id === "virtual:standard/config")
              return "\0standard-virtual-config";
            if (id === "virtual:standard/plugins")
              return "\0standard-virtual-plugins";
            if (id === "virtual:standard/ui") return "\0standard-virtual-ui";
            if (id === "virtual:standard/middleware")
              return "\0standard-virtual-middleware";
            if (id === "virtual:standard/actions")
              return "\0standard-virtual-actions";
            if (id === "virtual:standard/hooks")
              return "\0standard-virtual-hooks";
          },
          load(id) {
            if (id === "\0standard-virtual-config") {
              return generateConfigModule(finalConfig);
            }
            if (id === "\0standard-virtual-plugins") {
              return generatePluginsModule(runtimeModules);
            }
            if (id === "\0standard-virtual-ui") {
              return generateUiModule(uiExtensions);
            }
            if (id === "\0standard-virtual-middleware") {
              return generateMiddlewareModule(middlewareExtensions);
            }
            if (id === "\0standard-virtual-actions") {
              return generateActionsModule(actionsExtensions);
            }
            if (id === "\0standard-virtual-hooks") {
              return generateHooksModule(customHooks);
            }
          },
        };

        updateConfig({
          vite: {
            plugins: [virtualModulesPlugin],
            optimizeDeps: {
              entries: [
                ...discoverPluginFiles(
                  fileURLToPath(config.root),
                  buildPluginPatterns(finalConfig)
                ),
              ],
            },
            resolve: {
              alias: {
                ...aliasExtensions,
                "@stnd/design": "@stnd/design",
                "@stnd/themes": "@stnd/themes",
                "@stnd/log": "@stnd/log",
                "@stnd/compo": "@stnd/compo",
                "@stnd/plugins": "@stnd/plugins",
                "@stnd/layout": "@stnd/layout",
                "@stnd/md": "@stnd/md",
                "@stnd/lab": "@stnd/lab",
                "@stnd/client": "@stnd/client",
                "@stnd/cloudflare": "@stnd/cloudflare",
                "@stnd/ai": "@stnd/ai",
                "@stnd/fonts": "@stnd/fonts",

                // @stnd/astro aliases
                "@stnd/astro/js": path.resolve(
                  __dirname,
                  "lib/standard.bundle.full.js",
                ),
                "@stnd/astro/plugins": "@stnd/plugins",
                "@stnd/astro/components": "@stnd/compo",
                "@stnd/astro/layouts": "@stnd/layout",
                "@stnd/astro/md": "@stnd/md",
                "@stnd/astro/lab": "@stnd/lab",
                "@stnd/astro/client": "@stnd/client",
                "@stnd/astro/cloudflare": "@stnd/cloudflare",
                "@stnd/astro/ai": "@stnd/ai",
                "@stnd/astro/themes": "@stnd/themes",
                "@stnd/astro/fonts": "@stnd/fonts",
                "@stnd/astro/logger": "@stnd/log",
                "@stnd/astro/log": "@stnd/log",
              },
            },
          },
        });

        // Register plugin-provided integrations
        if (integrationExtensions.length > 0) {
          updateConfig({
            integrations: integrationExtensions.map(
              ({ integration }) => integration,
            ),
          });
        }

        // Register synthetic integration for lifecycle hooks
        // ONLY valid Astro hooks
        if (astroHooks && astroHooks.length > 0) {
          const hookPlugin = {
            name: "@stnd/lifecycle-proxy",
            hooks: {},
          };

          // We group hooks by name: { "astro:build:done": [ {pluginId, entrypoint}, ... ] }
          const hooksMap = {};
          astroHooks.forEach((ext) => {
            hooksMap[ext.hook] = hooksMap[ext.hook] || [];
            hooksMap[ext.hook].push(ext);
          });

          Object.entries(hooksMap).forEach(([hookName, listeners]) => {
            hookPlugin.hooks[hookName] = async (...args) => {
              for (const listener of listeners) {
                try {
                  const mod = await import(listener.entrypoint);
                  // Expect default export or named export matching hook?
                  // Simplest: default export is the function
                  if (typeof mod.default === "function") {
                    await mod.default(...args);
                  } else {
                    log.warn(
                      `Plugin ${listener.pluginId} hook ${hookName} does not export a default function.`,
                    );
                  }
                } catch (err) {
                  log.error(
                    `Error in plugin ${listener.pluginId} hook ${hookName}:`,
                    err,
                  );
                }
              }
            };
          });

          updateConfig({
            integrations: [hookPlugin],
          });
        }

        log.success(
          `Kernel Ready: ${runtimeModules.length} plugins | ${Object.keys(uiExtensions).length} zones | ${lifecycleExtensions.length} hooks (took ${getDuration(setupStart)})`,
        );
      },

      "astro:config:done": async () => {
        log.info("Phase: [config:done] Configuration validated.");
      },

      "astro:route:setup": async ({ route }) => {
        //log.debug(`Phase: [route:setup] Route discovered: ${route.pattern}`);
      },

      "astro:server:setup": async () => {
        log.info("Phase: [server:setup] Server environment starting...");
      },

      "astro:server:start": async () => {
        log.success(
          `Phase: [server:start] Dev server ready! (total time since init: ${getDuration(startTime)})`,
        );
      },

      "astro:server:done": async () => {
        log.info(
          `Phase: [server:done] Server shutting down... (uptime: ${getDuration(startTime)})`,
        );
      },

      "astro:build:setup": async () => {
        log.info("Phase: [build:setup] Build environment starting...");
      },

      "astro:build:start": async () => {
        log.info("Phase: [build:start] Production build sequence started.");
      },

      "astro:build:ssr": async () => {
        log.info("Phase: [build:ssr] Generating server-side chunks...");
      },

      "astro:build:generated": async () => {
        log.info("Phase: [build:generated] Static assets written to disk.");
      },

      "astro:build:done": async () => {
        log.bannerSuccess(
          `Phase: [build:done] Build complete! (Total duration: ${getDuration(startTime, "human")})`,
        );
      },
    },
  };
}
