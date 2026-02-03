/**
 * @stnd/astro Astro Integration
 */
import { fileURLToPath } from "url";
import * as path from "path";
import * as fs from "fs";

import Log from "@stnd/log";
import { deepMerge } from "@stnd/utils";
import { loadPlugins } from "@stnd/plugins/loader.js";
import {
  generateConfigModule,
  generatePluginsModule,
  generateStylesModule,
  generateComponentsModule,
  generateMiddlewareModule,
  generateActionsModule,
  generateHooksModule,
  generateContentModule,
} from "@stnd/plugins/virtual.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default function standard(options = {}) {
  const log = Log({ scope: "Core" });
  const startTime = Date.now();

  return {
    name: "@stnd/astro",
    hooks: {
      "astro:config:setup": async ({
        config,
        updateConfig,
        injectScript,
        injectRoute,
      }) => {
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

        // If user provides pluginLoad, it should completely replace the defaults
        if (options && options.pluginLoad) {
          baseOptions.pluginLoad = [];
        }

        const finalConfig = deepMerge({}, baseOptions, safeConfig, options);
        globalThis.__STANDARD_CONFIG__ = finalConfig;

        // 1. Load Plugins and assets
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
        } = await loadPlugins({
          config,
          finalConfig,
          injectRoute,
          injectScript,
        });

        log.debug(
          `Detected Assets: ${styleExtensions.length} styles, ${scriptExtensions.length} scripts`,
        );

        // 2. NATIVE ASSET INJECTION
        // Inject to both page-ssr and page to ensure visibility regardless of environment/adapter quirks
        styleExtensions.forEach((s) => {
          log.debug(`  + Injected style: ${path.basename(s)}`);
          injectScript("page-ssr", `import ${JSON.stringify(s)};`);
          injectScript("page", `import ${JSON.stringify(s)};`);
        });

        scriptExtensions.forEach((s) => {
          log.debug(`  + Injected script: ${path.basename(s)}`);
          injectScript("page", `import ${JSON.stringify(s)};`);
        });

        // 3. Virtual Modules (Core Data & Components)
        const virtualModulesPlugin = {
          name: "vite-plugin-standard-virtual",
          resolveId(id) {
            const vModules = [
              "virtual:standard/config",
              "virtual:standard/plugins",
              "virtual:standard/components",
              "virtual:standard/middleware",
              "virtual:standard/actions",
              "virtual:standard/hooks",
              "virtual:standard/content",
              "virtual:standard/styles",
            ];
            if (vModules.includes(id)) return `\0${id.replace(":", "-")}`;
          },
          load(id) {
            if (id === "\0virtual-standard/config")
              return generateConfigModule(finalConfig);
            if (id === "\0virtual-standard/plugins")
              return generatePluginsModule(runtimeModules);
            if (id === "\0virtual-standard/components")
              return generateComponentsModule(componentExtensions);
            if (id === "\0virtual-standard/middleware")
              return generateMiddlewareModule(middlewareExtensions);
            if (id === "\0virtual-standard/actions")
              return generateActionsModule(actionsExtensions);
            if (id === "\0virtual-standard/hooks")
              return generateHooksModule(
                lifecycleExtensions.filter((e) => !e.hook.startsWith("astro:")),
              );
            if (id === "\0virtual-standard/content")
              return generateContentModule(contentExtensions);
            if (id === "\0virtual-standard/styles")
              return generateStylesModule(styleExtensions);
          },
        };

        const packageRoot = path.resolve(__dirname, "..");

        // 4. Update Config
        updateConfig({
          vite: {
            plugins: [virtualModulesPlugin],
            optimizeDeps: {
              entries: (runtimeModules || [])
                .map((m) => {
                  if (m.__importPath) return fileURLToPath(m.__importPath);
                  return null;
                })
                .filter(Boolean),
              exclude: ["@cloudflare/workers-types", "miniflare", "workerd"],
            },
            resolve: {
              alias: {
                ...aliasExtensions,
                "@stnd/design": path.resolve(packageRoot, "design"),
                "@stnd/themes": path.resolve(packageRoot, "themes"),
                "@stnd/log": path.resolve(packageRoot, "log"),
                "@stnd/compo": path.resolve(packageRoot, "compo"),
                "@stnd/plugins": path.resolve(packageRoot, "plugins"),
                "@stnd/layout": path.resolve(packageRoot, "layout"),
                "@stnd/md": path.resolve(packageRoot, "md"),
                "@stnd/lab": path.resolve(packageRoot, "lab"),
                "@stnd/client": path.resolve(packageRoot, "client"),
                "@stnd/cloudflare": path.resolve(packageRoot, "cloudflare"),
                "@stnd/ai": path.resolve(packageRoot, "ai"),
                "@stnd/fonts": path.resolve(packageRoot, "fonts"),
              },
            },
          },
        });

        // 5. Register plugin-provided integrations
        if (integrationExtensions.length > 0) {
          updateConfig({
            integrations: integrationExtensions.map(
              ({ integration }) => integration,
            ),
          });
        }
      },
      "astro:server:start": async () => {
        log.success(`Kernel Ready (dev)!`);
      },
    },
  };
}
