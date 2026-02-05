/**
 * Plugin Auto-Discovery and Loading System
 *
 * This module handles the discovery, loading, and processing of plugins.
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
 * Looks for .plugin.{ts,js} files in src/plugins
 */
const DEFAULT_PLUGIN_PATTERNS = ["./plugins/**/*.plugin.{ts,js}"];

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
 * @returns {Promise<{runtimeModules: Array, componentExtensions: Object, middlewareExtensions: Array}>} Loaded plugins data
 */
export async function loadPlugins({
  config,
  finalConfig,
  injectRoute,
  injectScript,
}) {
  const log = Log({ scope: "" });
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
      log.warn("Unresolved ::", idOrPath, prefixed ? `(${prefixed})` : "");
    }
    return resolved;
  };

  // 1. Resolve all plugins into a map: Path -> Definition
  const pluginMap = new Map(); // AbsolutePath -> PluginDef
  const idToPath = new Map(); // PluginID -> AbsolutePath (for dependency resolution)

  const explicitLoadList = Array.isArray(finalConfig.pluginLoad)
    ? finalConfig.pluginLoad
    : [];

  const loadQueue = [
    ...explicitLoadList.map((rawId) => ({ rawId, origin: "explicit" })),
    ...discoveredFiles.map((rawId) => ({ rawId, origin: "discovered" })),
  ];
  const processedPaths = new Set();
  const pluginOrigins = new Map(); // PluginID -> origin

  while (loadQueue.length > 0) {
    const batch = loadQueue.splice(0, loadQueue.length);
    const tasks = batch
      .map(({ rawId, origin }) => {
        const resolvedPath = resolvePluginPath(rawId);
        if (!resolvedPath || processedPaths.has(resolvedPath)) return null;
        processedPaths.add(resolvedPath);
        return { rawId, origin, resolvedPath };
      })
      .filter(Boolean);

    if (tasks.length === 0) continue;

    const results = await Promise.allSettled(
      tasks.map(async ({ rawId, origin, resolvedPath }) => {
        const moduleDef = await import(
          /* @vite-ignore */ pathToFileURL(resolvedPath).href
        );
        return { rawId, origin, resolvedPath, moduleDef };
      }),
    );

    results.forEach((result, index) => {
      const task = tasks[index];
      if (result.status === "rejected") {
        log.error(`Failed to load :: ${task.resolvedPath}:`, result.reason);
        return;
      }

      const { moduleDef, resolvedPath, origin } = result.value;
      const def = moduleDef.default;

      if (!def || !def.id) {
        log.warn(
          `Skipping invalid plugin file (no default export or id) :: ${resolvedPath}`,
        );
        return;
      }

      const nextOrigin = origin;
      if (idToPath.has(def.id)) {
        const existingPath = idToPath.get(def.id);
        const existingOrigin = pluginOrigins.get(def.id) || "discovered";

        if (existingOrigin === "explicit" && nextOrigin !== "explicit") {
          if (existingPath !== resolvedPath) {
            log.warn(
              `Duplicate plugin ID "${def.id}" found in:` +
              `\n  - ${existingPath}` +
              `\n  - ${resolvedPath}` +
              `\n  Ignoring the second one.`,
            );
          }
          return;
        }

        if (nextOrigin === "explicit" && existingOrigin !== "explicit") {
          log.warn(
            `Duplicate plugin ID "${def.id}" found in:` +
            `\n  - ${existingPath}` +
            `\n  - ${resolvedPath}` +
            `\n  Prioritizing explicit plugin.`,
          );
          pluginMap.delete(existingPath);
        } else {
          if (existingPath !== resolvedPath) {
            log.warn(
              `Duplicate plugin ID "${def.id}" found in:` +
              `\n  - ${existingPath}` +
              `\n  - ${resolvedPath}` +
              `\n  Ignoring the second one.`,
            );
          }
          return;
        }
      }

      pluginMap.set(resolvedPath, { def, filePath: resolvedPath });
      idToPath.set(def.id, resolvedPath);
      pluginOrigins.set(def.id, nextOrigin);

      if (Array.isArray(def.dependencies)) {
        for (const depId of def.dependencies) {
          if (!idToPath.has(depId)) {
            loadQueue.push({ rawId: depId, origin: "dependency" });
          }
        }
      }
    });
  }

  // 2. Build Dependency Graph with priority ordering
  const sortedIds = [];
  const adjacency = new Map(); // depId -> Set of dependents
  const indegree = new Map(); // pluginId -> number
  const allIds = Array.from(idToPath.keys());

  const getOriginPriority = (pluginId) =>
    pluginOrigins.get(pluginId) === "explicit" ? 0 : 1;

  allIds.forEach((id) => {
    adjacency.set(id, new Set());
    indegree.set(id, 0);
  });

  for (const pluginId of allIds) {
    const pathStr = idToPath.get(pluginId);
    if (!pathStr) continue;

    const { def } = pluginMap.get(pathStr);
    if (!def?.dependencies) continue;

    for (const rawDep of def.dependencies) {
      let depId = rawDep;

      // If the dependency is NOT a known ID, try to resolve it as a path/specifier
      if (!idToPath.has(depId)) {
        const resolvedDepPath = resolvePluginPath(rawDep);
        if (resolvedDepPath && pluginMap.has(resolvedDepPath)) {
          depId = pluginMap.get(resolvedDepPath).def.id;
          log.debug(`Resolved :: "${rawDep}" → "${depId}"`);
        }
      }

      if (!idToPath.has(depId)) {
        log.error(
          `Plugin "${pluginId}" unresolved dependency "${rawDep}" :: "${depId}"`,
        );
        continue;
      }

      if (!adjacency.has(depId)) adjacency.set(depId, new Set());
      adjacency.get(depId).add(pluginId);
      indegree.set(pluginId, (indegree.get(pluginId) || 0) + 1);
    }
  }

  const ready = allIds.filter((id) => (indegree.get(id) || 0) === 0);

  while (ready.length > 0) {
    ready.sort((a, b) => {
      const priority = getOriginPriority(a) - getOriginPriority(b);
      if (priority !== 0) return priority;
      return a.localeCompare(b);
    });

    const nextId = ready.shift();
    sortedIds.push(nextId);

    const dependents = adjacency.get(nextId);
    if (!dependents) continue;

    for (const dependent of dependents) {
      const nextCount = (indegree.get(dependent) || 0) - 1;
      indegree.set(dependent, nextCount);
      if (nextCount === 0) {
        ready.push(dependent);
      }
    }
  }

  if (sortedIds.length !== allIds.length) {
    log.error("Circular dependency detected in plugin graph.");
  }

  // 3. Process Sorted Plugins
  //log.info(`Contains (${sortedIds.length} plugins)`);
  //log.debug(`Graph Order: ${sortedIds.join(" -> ")}`);

  const runtimeModules = [];
  const aliasExtensions = {}; // alias -> absolutePath
  const componentExtensions = {}; // zone -> array of { pluginId, component, meta }
  const middlewareExtensions = []; // array of { pluginId, order, entrypoint }
  const integrationExtensions = []; // array of { pluginId, integration }
  const actionsExtensions = []; // array of { pluginId, entrypoint }
  const lifecycleExtensions = []; // array of { pluginId, hook, entrypoint }
  const contentExtensions = []; // array of { pluginId, entrypoint }
  const styleExtensions = []; // array of unresolved or absolute paths
  const scriptExtensions = []; // array of scripts to inject
  const headExtensions = []; // array of head entries

  for (const pluginId of sortedIds) {
    const pathStr = idToPath.get(pluginId);
    if (!pathStr) continue;

    const { def, filePath } = pluginMap.get(pathStr);
    const pluginDir = path.dirname(filePath);

    if (def.status === "disabled") {
      log.warn(`Disabled :: [${def.id}]`);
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

    const desc = def.description?.trim();
    log.success(
      `\x1b[0m[${def.name}]${desc ? `\x1b[90m :: ${desc}` : ""}\x1b[0m`,
    );

    // A. ROUTES
    if (def.routes) {
      def.routes.forEach((route) => {
        const entrypoint = path.resolve(pluginDir, route.entrypoint);
        log.debug(
          `    └─ Route: ${route.path} -> ${path.basename(entrypoint)}`,
        );
        injectRoute({ pattern: route.path, entrypoint });
      });
    }

    // B. STYLES (Existing CSS files)
    if (def.styles) {
      def.styles.forEach((style) => {
        if (style.startsWith("@")) {
          log.debug(`    └─ Injecting style (pkg): ${style}`);
          styleExtensions.push(style);
        } else {
          const absolutePath = path.resolve(pluginDir, style);
          log.debug(`    └─ Injecting style: ${path.basename(absolutePath)}`);
          styleExtensions.push(absolutePath);
        }
      });
    }

    // C. SCRIPTS
    if (def.scripts) {
      def.scripts.forEach((script) => {
        if (script.startsWith("@")) {
          log.debug(`    └─ Script (pkg): ${script}`);
          scriptExtensions.push(script);
        } else {
          const scriptPath = path.resolve(pluginDir, script);
          log.debug(`    └─ Script: ${path.basename(scriptPath)}`);
          scriptExtensions.push(scriptPath);
        }
      });
    }

    // D. HEAD (collected for manual injection via layout/meta)
    if (def.head) {
      def.head.forEach((h) => {
        if (typeof h === "string") {
          const absolutePath = h.startsWith("@") ? h : path.resolve(pluginDir, h);
          log.debug(`    └─ Head: ${path.basename(absolutePath)}`);
          headExtensions.push({ type: "script", content: absolutePath });
        } else if (h && h.inline) {
          log.debug(`    └─ Head: inline script`);
          headExtensions.push({ type: "inline", content: h.inline });
        }
      });
    }

    // F. MIDDLEWARE
    if (def.middleware) {
      def.middleware.forEach((entry) => {
        if (typeof entry === "string") {
          log.debug(`    └─ Middleware: ${entry} (order: 0)`);
          middlewareExtensions.push({
            pluginId: def.id,
            order: 0,
            entrypoint: path.resolve(pluginDir, entry),
          });
          return;
        }
        if (!entry || typeof entry !== "object") return;
        const entrypoint = path.resolve(pluginDir, entry.entrypoint);
        const order = typeof entry.order === "number" ? entry.order : 0;
        log.debug(`    └─ Middleware: ${entry.entrypoint} (order: ${order})`);
        middlewareExtensions.push({
          pluginId: def.id,
          order,
          entrypoint,
        });
      });
    }

    // G. INTEGRATIONS
    if (Array.isArray(def.integrations)) {
      def.integrations.forEach((integration) => {
        if (integration) {
          log.debug(`    └─ Integration: ${integration.name || "unnamed"}`);
          integrationExtensions.push({
            pluginId: def.id,
            integration,
          });
        }
      });
    }

    // H. COMPONENTS (UI Zones)
    const uiPlugs = def.components || def.extensions || {};
    if (uiPlugs) {
      Object.entries(uiPlugs).forEach(([zone, entries]) => {
        if (!Array.isArray(entries)) return;
        if (!componentExtensions[zone]) componentExtensions[zone] = [];
        entries.forEach((entry) => {
          if (typeof entry === "string") {
            log.debug(`    └─ Component [${zone}]: ${entry}`);
            componentExtensions[zone].push({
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
              const name = entry.component || entry.action;
              log.debug(`    └─ Component [${zone}]: ${name}`);
              componentExtensions[zone].push({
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
        log.debug(`    └─ Actions: ${def.actions}`);
        const entrypoint = path.resolve(pluginDir, def.actions);
        actionsExtensions.push({
          pluginId: def.id,
          entrypoint,
        });
      }
    }

    // J. UNIFIED HOOKS (Intelligent Routing)
    if (def.hooks) {
      Object.entries(def.hooks).forEach(([hookName, value]) => {
        const entries = Array.isArray(value) ? value : [value];

        entries.forEach((entry) => {
          if (!entry) return;

          const entryPath = typeof entry === "string" ? entry : entry.component || entry.action;
          if (!entryPath) return;

          const absolutePath = path.resolve(pluginDir, entryPath);
          const isAstroHook = hookName.startsWith("astro:");
          const isLogicFile = entryPath.match(/\.(js|ts|mjs|cjs)$/i);

          // 1. ROUTE TO LOGIC (Handlers / Listeners)
          if (isAstroHook || isLogicFile) {
            log.debug(`    └─ Hook (Logic) [${hookName}]: ${path.basename(absolutePath)}`);
            lifecycleExtensions.push({
              pluginId: def.id,
              hook: hookName,
              entrypoint: absolutePath,
            });
          }
          // 2. ROUTE TO UI (Components / Plugs)
          else {
            if (!componentExtensions[hookName]) componentExtensions[hookName] = [];

            if (typeof entry === "string") {
              log.debug(`    └─ Hook (UI) [${hookName}]: ${path.basename(absolutePath)}`);
              componentExtensions[hookName].push({
                pluginId: def.id,
                component: absolutePath,
                meta: {},
              });
            } else {
              const name = entry.component || entry.action;
              log.debug(`    └─ Hook (UI) [${hookName}]: ${path.basename(name)}`);
              componentExtensions[hookName].push({
                pluginId: def.id,
                component: entry.component ? path.resolve(pluginDir, entry.component) : null,
                action: entry.action ? path.resolve(pluginDir, entry.action) : null,
                meta: entry.meta || {},
                trigger: entry.trigger,
              });
            }
          }
        });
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
          log.debug(`    └─ Alias: ${alias} → ${aliasExtensions[alias]}`);
        }
      });
    }

    // M. CONTENT
    if (def.content) {
      if (typeof def.content === "string") {
        log.debug(`    └─ Content (external): ${def.content}`);
        const entrypoint = path.resolve(pluginDir, def.content);
        contentExtensions.push({
          type: "external",
          entrypoint,
        });
      } else {
        log.debug(`    └─ Content (inline)`);
        contentExtensions.push({
          type: "inline",
          entrypoint: filePath,
        });
      }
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
      extensions,
      content,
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
    componentExtensions,
    middlewareExtensions,
    integrationExtensions,
    actionsExtensions,
    lifecycleExtensions,
    contentExtensions,
    styleExtensions,
    scriptExtensions,
    headExtensions,
    loadedPaths: Array.from(pluginMap.keys()),
  };
}
