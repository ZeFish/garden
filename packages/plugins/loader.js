/**
 * Plugin/Spore Auto-Discovery and Loading System
 *
 * This module handles the discovery, loading, and processing of plugins (spores).
 * It scans the application's src directory for plugin files matching configurable patterns,
 * loads them, and processes their various roots (routes, styles, scripts, head, middleware, UI extensions).
 *
 * @module plugins/loader
 */

import { fileURLToPath, pathToFileURL } from "url";
import { globSync } from "glob";
import * as path from "path";
import { createRequire } from "module";
import Log from "@stnd/log";

/**
 * Default glob patterns for plugin discovery
 * Looks for .plugin.{ts,js} files in src/spores and src/plugins
 */
const DEFAULT_PLUGIN_PATTERNS = ["src/plugins/**/*.plugin.{ts,js}"];

export function buildPluginPatterns(config) {
  const folders = Array.isArray(config?.pluginFolder)
    ? config.pluginFolder
    : config?.pluginFolder
      ? [config.pluginFolder]
      : [];

  const cleaned = folders
    .map((f) => (f || "").replace(/^\/*|\/*$/g, ""))
    .filter(Boolean);

  if (cleaned.length > 0) {
    return cleaned.map((folder) => `${folder}/**/*.plugin.{ts,js}`);
  }

  return DEFAULT_PLUGIN_PATTERNS;
}

/**
 * Discover plugin files based on patterns
 *
 * @param {string} appRoot - Absolute path to application root
 * @param {string[]} patterns - Glob patterns to match plugin files
 * @returns {string[]} Array of absolute paths to discovered plugin files
 */
export function discoverPluginFiles(appRoot, patterns) {
  return globSync(patterns, {
    cwd: appRoot,
    absolute: true,
    ignore: ["**/_*/**", "**/.*/**"],
  });
}

/**
 * Load and process plugins
 *
 * This function:
 * 1. Discovers plugin files using configured patterns
 * 2. Loads each plugin module
 * 3. Resolves dependencies and ensures correct load order (topological sort)
 * 4. Processes plugin roots (routes, styles, scripts, head, middleware)
 * 5. Returns runtime modules for the build system
 *
 * @param {Object} params - Parameters object
 * @param {Object} params.config - Astro config object
 * @param {Object} params.finalConfig - Final merged configuration
 * @param {Function} params.injectRoute - Astro's route injection function
 * @param {Function} params.injectScript - Astro's script injection function
 * @returns {Promise<{runtimeModules: Array, uiExtensions: Object, middlewareExtensions: Array}>} Loaded plugins data
 */
export async function loadPlugins({
  config,
  finalConfig,
  injectRoute,
  injectScript,
}) {
  const log = Log({ scope: "Plugins" });
  const appRoot = fileURLToPath(config.root);
  log.success("Init");

  // Build plugin discovery patterns
  const pluginPatterns = buildPluginPatterns(finalConfig);

  const require = createRequire(import.meta.url);

  // Discover plugin files
  const discoveredFiles = discoverPluginFiles(appRoot, pluginPatterns);
  if (discoveredFiles.length === 0 && !(finalConfig.pluginLoad || []).length) {
    log.warn(
      "No plugins found for patterns:",
      pluginPatterns.join(", "),
      "- check pluginFolder and file naming (.plugin.{ts,js})",
    );
  }

  // Helper to resolve a plugin ID/Path to an absolute path
  const resolvePluginPath = (idOrPath) => {
    // If it's already an absolute path (from discovery), return it
    if (path.isAbsolute(idOrPath)) return idOrPath;

    const tryResolve = (id) => {
      try {
        return require.resolve(id);
      } catch {
        return null;
      }
    };

    const isBare =
      typeof idOrPath === "string" &&
      !idOrPath.startsWith("@") &&
      !idOrPath.startsWith(".") &&
      !idOrPath.startsWith("/");

    const prefixed = isBare ? `@stnd/${idOrPath}` : null;

    const resolved =
      tryResolve(idOrPath) || (prefixed ? tryResolve(prefixed) : null);

    if (!resolved) {
      log.warn(
        "Could not resolve plugin:",
        idOrPath,
        prefixed ? `(${prefixed})` : "",
      );
    }
    return resolved;
  };

  // 1. Resolve all plugins into a map: Path -> Definition
  const pluginMap = new Map(); // AbsolutePath -> PluginDef
  const idToPath = new Map(); // PluginID -> AbsolutePath (for dependency resolution)

  // Initial load list: Discovered files + Configured plugins
  const initialLoadList = [
    ...discoveredFiles,
    ...(Array.isArray(finalConfig.pluginLoad) ? finalConfig.pluginLoad : []),
  ];

  const loadQueue = [...initialLoadList];
  const processedPaths = new Set();

  while (loadQueue.length > 0) {
    const rawId = loadQueue.shift();
    const resolvedPath = resolvePluginPath(rawId);

    if (!resolvedPath || processedPaths.has(resolvedPath)) {
      continue;
    }

    try {
      const moduleDef = await import(
        /* @vite-ignore */ pathToFileURL(resolvedPath).href
      );
      const def = moduleDef.default;

      if (!def || !def.id) {
        log.warn(
          `Skipping invalid plugin file (no default export or id): ${resolvedPath}`,
        );
        continue;
      }

      // Check duplicates by ID
      if (idToPath.has(def.id)) {
        const existingPath = idToPath.get(def.id);
        if (existingPath !== resolvedPath) {
          log.warn(
            `Duplicate plugin ID "${def.id}" found in:` +
            `\n  - ${existingPath}` +
            `\n  - ${resolvedPath}` +
            `\n  Ignoring the second one.`,
          );
        }
        continue;
      }

      processedPaths.add(resolvedPath);
      pluginMap.set(resolvedPath, { def, filePath: resolvedPath });
      idToPath.set(def.id, resolvedPath);

      // Check for dependencies and add to queue
      if (Array.isArray(def.dependencies)) {
        for (const depId of def.dependencies) {
          // We assume dependencies are IDs or Paths, we'll try to resolve them
          // If it's an ID that is already loaded, resolving it might fail if it's not in node_modules
          // So we delay strict resolution check until the graph build or check if we already have it
          if (!idToPath.has(depId)) {
            loadQueue.push(depId);
          }
        }
      }
    } catch (e) {
      log.error(`Failed to load plugin from ${resolvedPath}:`, e);
    }
  }

  // 2. Build Dependency Graph
  const graph = []; // Edges: [dependency, dependent] for toposort (depends on order) -> actually toposort expects [node, dependency] usually or we build edges
  // Let's implement simple topological sort or use a lib if we had one.
  // Since we want "dependencies first", if A depends on B, we want B then A.
  // We can use a simple DFS.

  const sortedIds = [];
  const visited = new Set();
  const visiting = new Set();

  const visit = (pluginId) => {
    if (visited.has(pluginId)) return;
    if (visiting.has(pluginId)) {
      log.error(`Circular dependency detected involving plugin: ${pluginId}`);
      return;
    }

    visiting.add(pluginId);

    const path = idToPath.get(pluginId);
    if (path) {
      const { def } = pluginMap.get(path);
      if (def.dependencies) {
        for (const rawDep of def.dependencies) {
          let depId = rawDep;

          // If the dependency is NOT a known ID, try to resolve it as a path/specifier
          if (!idToPath.has(depId)) {
            const resolvedDepPath = resolvePluginPath(rawDep);
            if (resolvedDepPath && pluginMap.has(resolvedDepPath)) {
              depId = pluginMap.get(resolvedDepPath).def.id;
              log.debug(`  ├─ Resolved specifier: "${rawDep}" → "${depId}"`);
            }
          }

          if (!idToPath.has(depId)) {
            log.error(
              `Plugin "${pluginId}" depends on "${rawDep}" (resolved: "${depId}") which was not found.`,
            );
            continue;
          }
          visit(depId);
        }
      }
    }

    visiting.delete(pluginId);
    visited.add(pluginId);
    sortedIds.push(pluginId);
  };

  // Iterate over all discovered plugins
  for (const id of idToPath.keys()) {
    visit(id);
  }

  // 3. Process Sorted Plugins
  log.info(`Resolved dependency graph (${sortedIds.length} plugins)`);
  log.debug(`Graph Order: ${sortedIds.join(" -> ")}`);

  const runtimeModules = [];
  const aliasExtensions = {}; // alias -> absolutePath
  const uiExtensions = {}; // zone -> array of { pluginId, component, meta }
  const middlewareExtensions = []; // array of { pluginId, order, entrypoint }
  const integrationExtensions = []; // array of { pluginId, integration }
  const actionsExtensions = []; // array of { pluginId, entrypoint }
  const lifecycleExtensions = []; // array of { pluginId, hook, entrypoint }

  for (const pluginId of sortedIds) {
    const pathStr = idToPath.get(pluginId);
    if (!pathStr) continue;

    const { def, filePath } = pluginMap.get(pathStr);
    const pluginDir = path.dirname(filePath);

    if (def.status === "disabled") {
      log.info(`[${def.id}] Skipped (disabled)`);
      continue;
    }

    const stats = [
      def.routes?.length && `${def.routes.length} routes`,
      def.components && `${Object.keys(def.components).length} zones`,
      def.integrations?.length && `${def.integrations.length} integrations`,
      def.actions && `actions`,
      def.hooks && `${Object.keys(def.hooks).length} hooks`,
    ]
      .filter(Boolean)
      .join(", ");

    log.debug(`[${def.id}] Loaded ${stats ? `(${stats})` : ""}`);

    // A. ROUTES
    if (def.routes) {
      def.routes.forEach((route) => {
        const entrypoint = path.resolve(pluginDir, route.entrypoint);
        injectRoute({ pattern: route.path, entrypoint });
      });
    }

    // B. STYLES (Existing CSS files)
    if (def.styles) {
      def.styles.forEach((style) => {
        if (style.startsWith("@")) {
          injectScript("page-ssr", `import "${style}";`);
        } else {
          const absolutePath = path.resolve(pluginDir, style);
          const relativePath = path
            .relative(appRoot, absolutePath)
            .split(path.sep)
            .join("/");
          const importPath = `/${relativePath}`;
          log.debug(`  └─ Injecting style: ${path.basename(importPath)}`);
          injectScript("page-ssr", `import "${importPath}";`);
        }
      });
    }

    // C. SCRIPTS
    if (def.scripts) {
      def.scripts.forEach((script) => {
        if (script.startsWith("@")) {
          injectScript("page", `import "${script}";`);
        } else {
          const scriptPath = path.resolve(pluginDir, script);
          injectScript("page", `import "${scriptPath}";`);
        }
      });
    }

    // D. HEAD (head-level imports or inline)
    if (def.head) {
      def.head.forEach((headEntry) => {
        if (typeof headEntry === "object" && headEntry?.inline) {
          injectScript("head-inline", headEntry.inline);
        } else if (typeof headEntry === "string") {
          if (headEntry.startsWith("@")) {
            injectScript("page-ssr", `import "${headEntry}";`);
          } else {
            const headPath = path.resolve(pluginDir, headEntry);
            injectScript("page-ssr", `import "${headPath}";`);
          }
        }
      });
    }

    // F. MIDDLEWARE
    if (def.middleware) {
      def.middleware.forEach((entry) => {
        if (typeof entry === "string") {
          middlewareExtensions.push({
            pluginId: def.id,
            order: 0,
            entrypoint: path.resolve(pluginDir, entry),
          });
          return;
        }
        if (!entry || typeof entry !== "object") return;
        const entrypoint = path.resolve(pluginDir, entry.entrypoint);
        middlewareExtensions.push({
          pluginId: def.id,
          order: typeof entry.order === "number" ? entry.order : 0,
          entrypoint,
        });
      });
    }

    // G. INTEGRATIONS
    if (Array.isArray(def.integrations)) {
      def.integrations.forEach((integration) => {
        if (integration) {
          integrationExtensions.push({
            pluginId: def.id,
            integration,
          });
        }
      });
    }

    // H. COMPONENTS (UI Zones)
    if (def.components) {
      Object.entries(def.components).forEach(([zone, entries]) => {
        if (!Array.isArray(entries)) return;
        if (!uiExtensions[zone]) uiExtensions[zone] = [];
        entries.forEach((entry) => {
          if (typeof entry === "string") {
            uiExtensions[zone].push({
              pluginId: def.id,
              component: path.resolve(pluginDir, entry),
              meta: {},
            });
          } else if (entry && typeof entry === "object") {
            const componentPath = entry.component
              ? path.resolve(pluginDir, entry.component)
              : null;
            const actionPath = entry.action
              ? path.resolve(pluginDir, entry.action)
              : null;
            if (componentPath || actionPath) {
              uiExtensions[zone].push({
                pluginId: def.id,
                component: componentPath,
                action: actionPath,
                meta: entry.meta || {},
                trigger: entry.trigger,
              });
            }
          }
        });
      });
    }

    // I. ACTIONS
    if (def.actions) {
      if (typeof def.actions === "string") {
        const entrypoint = path.resolve(pluginDir, def.actions);
        actionsExtensions.push({
          pluginId: def.id,
          entrypoint,
        });
      }
    }

    // J. LIFECYCLE HOOKS
    if (def.hooks) {
      Object.entries(def.hooks).forEach(([hookName, handler]) => {
        if (typeof handler === "string") {
          lifecycleExtensions.push({
            pluginId: def.id,
            hook: hookName,
            entrypoint: path.resolve(pluginDir, handler),
          });
        }
      });
    }

    // K. ALIASES
    if (def.aliases) {
      Object.entries(def.aliases).forEach(([alias, target]) => {
        if (typeof target === "string") {
          // If target starts with ., resolve relative to plugin dir
          if (target.startsWith(".")) {
            aliasExtensions[alias] = path.resolve(pluginDir, target);
          } else {
            aliasExtensions[alias] = target;
          }
          log.debug(`  └─ Alias: ${alias} → ${aliasExtensions[alias]}`);
        }
      });
    }

    // L. RUNTIME REGISTRY
    const {
      routes,
      styles,
      scripts,
      head,
      middleware,
      integrations,
      components,
      actions,
      hooks,
      dependencies,
      aliases,
      ...clientPayload
    } = def;
    const clientKeys = Object.keys(clientPayload).filter(
      (key) => key !== "id" && key !== "name",
    );

    if (clientKeys.length > 0) {
      clientPayload.__importPath = pathToFileURL(filePath).href;
      runtimeModules.push(clientPayload);
    }
  }

  return {
    runtimeModules,
    aliasExtensions,
    uiExtensions,
    middlewareExtensions,
    integrationExtensions,
    actionsExtensions,
    lifecycleExtensions,
  };
}
