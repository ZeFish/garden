/**
 * Folio Auto-Discovery and Loading System
 *
 * This module handles the discovery, loading, and processing of folios (vertical slices).
 */

import { fileURLToPath, pathToFileURL } from "url";
import { globSync } from "glob";
import * as path from "path";
import { createRequire } from "module";
import Log from "@stnd/log";

const DEFAULT_PLUGIN_PATTERNS = ["./folio/**/*.folio.{ts,js}"];

export function buildFolioPatterns(config) {
  const folders = Array.isArray(config?.folioFolder)
    ? config.folioFolder
    : config?.folioFolder
      ? [config.folioFolder]
      : [];

  const cleaned = folders
    .map((f) => (f || "").replace(/^\/*|\/*$/g, ""))
    .filter(Boolean);

  if (cleaned.length > 0) {
    return cleaned.map((folder) => `${folder}/**/*.folio.{ts,js}`);
  }

  return DEFAULT_PLUGIN_PATTERNS;
}

export function discoverFolioFiles(appRoot, patterns) {
  return globSync(patterns, {
    cwd: appRoot,
    absolute: true,
    ignore: ["**/_*/**", "**/.*/**"],
  });
}

export async function loadFolios({
  config,
  finalConfig,
  injectRoute,
  injectScript,
}) {
  const log = Log({ scope: "Loader" });
  const appRoot = fileURLToPath(config.root);
  log.success("Initializing folio engine...");

  const folioPatterns = buildFolioPatterns(finalConfig);
  const require = createRequire(import.meta.url);

  const discoveredFiles = discoverFolioFiles(appRoot, folioPatterns);

  const resolveFolioPath = (idOrPath) => {
    if (path.isAbsolute(idOrPath)) return idOrPath;

    const tryResolve = (id) => {
      try { return require.resolve(id); } catch { return null; }
    };

    const isBare = typeof idOrPath === "string" && !idOrPath.startsWith("@") && !idOrPath.startsWith(".") && !idOrPath.startsWith("/");
    const prefixed = isBare ? `@stnd/${idOrPath}` : null;
    const resolved = tryResolve(idOrPath) || (prefixed ? tryResolve(prefixed) : null);

    if (!resolved && !idOrPath.startsWith(".") && !idOrPath.startsWith("/")) {
      // Quiet warning for local dependencies
    }
    return resolved;
  };

  const folioMap = new Map(); 
  const idToPath = new Map(); 
  const explicitLoadList = Array.isArray(finalConfig.folioLoad) ? finalConfig.folioLoad : [];

  const loadQueue = [
    ...explicitLoadList.map((rawId) => ({ rawId, origin: "explicit" })),
    ...discoveredFiles.map((rawId) => ({ rawId, origin: "discovered" })),
  ];
  const processedPaths = new Set();
  const folioOrigins = new Map();

  while (loadQueue.length > 0) {
    const batch = loadQueue.splice(0, loadQueue.length);
    const tasks = batch
      .map(({ rawId, origin }) => {
        const resolvedPath = resolveFolioPath(rawId);
        if (!resolvedPath || processedPaths.has(resolvedPath)) return null;
        processedPaths.add(resolvedPath);
        return { rawId, origin, resolvedPath };
      })
      .filter(Boolean);

    if (tasks.length === 0) continue;

    const results = await Promise.allSettled(
      tasks.map(async ({ rawId, origin, resolvedPath }) => {
        const moduleDef = await import(pathToFileURL(resolvedPath).href);
        return { rawId, origin, resolvedPath, moduleDef };
      }),
    );

    results.forEach((result, index) => {
      const task = tasks[index];
      if (result.status === "rejected") {
        log.error(`Failed to load folio: ${task.resolvedPath}`, result.reason);
        return;
      }

      const { moduleDef, resolvedPath, origin } = result.value;
      const def = moduleDef.default;

      if (!def || !def.id) {
        log.error(`Invalid folio manifest (missing ID): ${resolvedPath}`);
        return;
      }

      // STRICT ID CHECKING
      if (idToPath.has(def.id)) {
        const existingPath = idToPath.get(def.id);
        if (existingPath !== resolvedPath) {
          log.error(
            `CRITICAL ARCHITECTURAL CONFLICT: Duplicate folio ID "${def.id}" detected.` +
            `\n  Path 1: ${existingPath}` +
            `\n  Path 2: ${resolvedPath}` +
            `\n  INDUSTRIAL RULE: Every folio must have a unique ID.`
          );
          throw new Error(`Folio ID Conflict: ${def.id}`);
        }
      }

      folioMap.set(resolvedPath, { def, filePath: resolvedPath });
      idToPath.set(def.id, resolvedPath);
      folioOrigins.set(def.id, origin);

      if (Array.isArray(def.dependencies)) {
        for (const depId of def.dependencies) {
          if (!idToPath.has(depId)) {
            loadQueue.push({ rawId: depId, origin: "dependency" });
          }
        }
      }
    });
  }

  // 2. Build Dependency Graph
  const sortedIds = [];
  const adjacency = new Map();
  const indegree = new Map();
  const allIds = Array.from(idToPath.keys());

  allIds.forEach((id) => {
    adjacency.set(id, new Set());
    indegree.set(id, 0);
  });

  for (const folioId of allIds) {
    const pathStr = idToPath.get(folioId);
    if (!pathStr) continue;
    const { def } = folioMap.get(pathStr);
    if (!def?.dependencies) continue;

    for (const rawDep of def.dependencies) {
      let depId = rawDep;
      if (!idToPath.has(depId)) {
        const resolvedDepPath = resolveFolioPath(rawDep);
        if (resolvedDepPath && folioMap.has(resolvedDepPath)) {
          depId = folioMap.get(resolvedDepPath).def.id;
        }
      }

      if (!idToPath.has(depId)) {
        log.error(`Folio "${folioId}" has unresolved dependency: "${rawDep}"`);
        continue;
      }

      if (!adjacency.has(depId)) adjacency.set(depId, new Set());
      adjacency.get(depId).add(folioId);
      indegree.set(folioId, (indegree.get(folioId) || 0) + 1);
    }
  }

  const ready = allIds.filter((id) => (indegree.get(id) || 0) === 0);
  while (ready.length > 0) {
    ready.sort();
    const nextId = ready.shift();
    sortedIds.push(nextId);
    const dependents = adjacency.get(nextId);
    if (!dependents) continue;
    for (const dependent of dependents) {
      const nextCount = (indegree.get(dependent) || 0) - 1;
      indegree.set(dependent, nextCount);
      if (nextCount === 0) ready.push(dependent);
    }
  }

  if (sortedIds.length !== allIds.length) {
    log.error("Circular dependency detected in folio graph.");
    throw new Error("Circular Dependency");
  }

  // 3. Process
  const runtimeModules = [];
  const aliasExtensions = {};
  const componentExtensions = {};
  const middlewareExtensions = [];
  const integrationExtensions = [];
  const actionsExtensions = [];
  const lifecycleExtensions = [];
  const contentExtensions = [];
  const styleExtensions = [];
  const scriptExtensions = [];
  const headExtensions = [];

  for (const folioId of sortedIds) {
    const pathStr = idToPath.get(folioId);
    const { def, filePath } = folioMap.get(pathStr);
    const folioDir = path.dirname(filePath);

    if (def.status === "disabled") continue;

    log.success(`✓ [${def.name}]`);

    if (def.routes) {
      def.routes.forEach((route) => {
        const entrypoint = path.resolve(folioDir, route.entrypoint);
        injectRoute({ pattern: route.path, entrypoint });
      });
    }

    if (def.styles) {
      def.styles.forEach((style) => {
        const pathRef = style.startsWith("@") ? style : path.resolve(folioDir, style);
        styleExtensions.push(pathRef);
      });
    }

    if (def.scripts) {
      def.scripts.forEach((script) => {
        const pathRef = script.startsWith("@") ? script : path.resolve(folioDir, script);
        scriptExtensions.push(pathRef);
      });
    }

    if (def.middleware) {
      def.middleware.forEach((entry) => {
        const entrypoint = path.resolve(folioDir, typeof entry === "string" ? entry : entry.entrypoint);
        const order = typeof entry.order === "number" ? entry.order : 0;
        middlewareExtensions.push({ folioId: def.id, order, entrypoint });
      });
    }

    if (def.actions) {
      actionsExtensions.push({ folioId: def.id, entrypoint: path.resolve(folioDir, def.actions) });
    }

    if (def.hooks) {
      Object.entries(def.hooks).forEach(([hookName, value]) => {
        const entries = Array.isArray(value) ? value : [value];
        entries.forEach((entry) => {
          if (!entry) return;
          const entryPath = typeof entry === "string" ? entry : entry.component || entry.action;
          const absolutePath = path.resolve(folioDir, entryPath);
          if (hookName.startsWith("astro:") || entryPath.match(/\.(js|ts|mjs|cjs)$/i)) {
            lifecycleExtensions.push({ folioId: def.id, hook: hookName, entrypoint: absolutePath });
          } else {
            if (!componentExtensions[hookName]) componentExtensions[hookName] = [];
            componentExtensions[hookName].push({
              folioId: def.id,
              component: entry.component ? path.resolve(folioDir, entry.component) : absolutePath,
              action: entry.action ? path.resolve(folioDir, entry.action) : null,
              meta: entry.meta || {},
              trigger: entry.trigger,
            });
          }
        });
      });
    }

    if (def.aliases) {
      Object.entries(def.aliases).forEach(([alias, target]) => {
        aliasExtensions[alias] = target.startsWith(".") ? path.resolve(folioDir, target) : target;
      });
    }

    if (def.content) {
      contentExtensions.push({
        type: typeof def.content === "string" ? "external" : "inline",
        entrypoint: typeof def.content === "string" ? path.resolve(folioDir, def.content) : filePath
      });
    }

    const { routes, styles, scripts, head, middleware, integrations, hooks, dependencies, aliases, content, ...clientPayload } = def;
    if (Object.keys(clientPayload).filter(k => k !== "id" && k !== "name").length > 0) {
      clientPayload.__importPath = pathToFileURL(filePath).href;
      runtimeModules.push(clientPayload);
    }
  }

  return { runtimeModules, aliasExtensions, componentExtensions, middlewareExtensions, integrationExtensions, actionsExtensions, lifecycleExtensions, contentExtensions, styleExtensions, scriptExtensions, headExtensions, loadedPaths: Array.from(folioMap.keys()) };
}
