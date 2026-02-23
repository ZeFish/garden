export function sanitizeConfig(config) {
  const seen = new WeakSet();
  return JSON.parse(
    JSON.stringify(config, (key, value) => {
      if (typeof value === "object" && value !== null) {
        if (seen.has(value)) {
          return;
        }
        seen.add(value);
      }
      if (typeof value === "function") {
        return undefined;
      }
      return value;
    }),
  );
}

/**
 * Generate a virtual module that wires the Standard OS runtime store.
 *
 * Module manifests declare `store:` entries as key → import path mappings:
 *
 *   store: {
 *     user:   "./models/Visitor.js#visitorStore",
 *     search: "./search.js#searchNotes",
 *     locale: "./i18n.js",              // default export
 *   }
 *
 * The loader resolves the file paths and parses the `#exportName` suffix.
 * This generator produces a module that imports each value and calls
 * `provide(key, value)` from the Standard OS runtime store.
 *
 * @param {{ key: string, path: string, export: string|null }[]} storeEntries
 * @returns {string} module source
 */
export function generateStoreModule(storeEntries = []) {
  if (!storeEntries || storeEntries.length === 0) {
    return "// No store entries registered.\n";
  }

  let importStatements = 'import { provide } from "@stnd/utils/store";\n';
  let provideStatements = "";

  storeEntries.forEach((entry, i) => {
    const alias = `__store_${i}`;
    if (entry.export) {
      // Named export: import { visitorStore as __store_0 } from "...";
      importStatements += `import { ${entry.export} as ${alias} } from ${JSON.stringify(entry.path)};\n`;
    } else {
      // Default export: import __store_0 from "...";
      importStatements += `import ${alias} from ${JSON.stringify(entry.path)};\n`;
    }
    provideStatements += `provide(${JSON.stringify(entry.key)}, ${alias});\n`;
  });

  return importStatements + "\n" + provideStatements;
}

export function generateConfigModule(finalConfig) {
  const cleanConfig = sanitizeConfig(finalConfig);
  return `export default ${JSON.stringify(cleanConfig)}`;
}

export function generateModulesModule(runtimeModules) {
  // Build a sanitized client payload with functions removed (safe for JSON serialization)
  const sanitizedModules = runtimeModules.map((m) => {
    const copy = JSON.parse(JSON.stringify(m));
    // Remove internal import path from the public payload
    delete copy.__importPath;
    return copy;
  });

  // Generate import statements for the actual module modules so their functions
  // are available at runtime (useful for SSR route handlers, etc.)
  let importStatements = "";
  const moduleNames = [];
  runtimeModules.forEach((m, i) => {
    if (m.__importPath) {
      const name = `__module_${i}`;
      importStatements += `import ${name} from ${JSON.stringify(m.__importPath)};\n`;
      moduleNames.push(name);
    } else {
      moduleNames.push("undefined");
    }
  });

  // Compose and return the virtual module source:
  // - Import module modules (preserves functions)
  // - Export `modules` (sanitized metadata) for client-side usage
  // - Export `instances` as the actual imported modules for server/runtime use
  return (
    importStatements +
    `\nexport const modules = ${JSON.stringify(sanitizedModules)};\n` +
    `export const instances = [${moduleNames.join(", ")}];`
  );
}

export function generateModulesMetadataModule(runtimeModules) {
  // Build a sanitized client payload with functions removed (safe for JSON serialization)
  const sanitizedModules = runtimeModules.map((m) => {
    const copy = JSON.parse(JSON.stringify(m));
    // Remove internal import path from the public payload
    delete copy.__importPath;
    return copy;
  });

  return `export const modules = ${JSON.stringify(sanitizedModules)};`;
}

/**
 * Generate a virtual module that statically imports all module styles.
 * This guarantees styles are included at build time (works for both
 * `output: "server"` and `output: "static"`) and avoids relying on
 * injectScript runtime quirks.
 *
 * @param {string[]} styleExtensions
 * @returns {string} module source
 */
export function generateStylesModule(styleExtensions = []) {
  const seen = new Set();
  const imports = [];
  for (const s of styleExtensions || []) {
    if (!s) continue;
    // Skip external URLs — handled separately via config._externalScripts/Base.astro
    if (/^https?:\/\//.test(s) || /^\/\//.test(s)) continue;
    if (seen.has(s)) continue;
    seen.add(s);
    imports.push(`import ${JSON.stringify(s)};`);
  }
  return imports.join("\n") + (imports.length ? "\n" : "");
}

/**
 * Generate a virtual module that statically imports all local module scripts.
 * Mirrors generateStylesModule but for client-side JS declared in module
 * manifests via `scripts: [...]`.
 *
 * External CDN URLs (https://) are excluded — they are handled separately
 * via config._externalScripts and rendered as <script src="..."> by Base.astro.
 *
 * Base.astro imports this virtual module inside a <script> tag so it always
 * runs on the client, bypassing Astro's injectScript("page") pipeline which
 * is broken in Astro 6 beta + Cloudflare adapter dev mode.
 *
 * @param {string[]} scriptPaths
 * @returns {string} module source
 */
export function generateScriptsModule(scriptPaths = []) {
  const seen = new Set();
  const imports = [];
  for (const s of scriptPaths || []) {
    if (!s) continue;
    if (seen.has(s)) continue;
    // Skip external URLs — handled by config._externalScripts in Base.astro
    if (/^https?:\/\//.test(s)) continue;
    seen.add(s);
    imports.push(`import ${JSON.stringify(s)};`);
  }
  return imports.join("\n") + (imports.length ? "\n" : "");
}

/**
 * Generate a virtual module that automatically initializes client-side scripts.
 *
 * Manifests declare:
 *   client: ["@stnd/client/copy-buttons"]
 *
 * The generator produces a script that:
 * 1. Imports each script.
 * 2. Calls its `init` function (shorthand names like `initImageZoom` or `initCopyButtons` are supported by looking for named exports starting with `init`).
 * 3. Re-runs initialization on `astro:after-swap`.
 *
 * @param {string[]} clientPaths
 * @returns {string} module source
 */
export function generateClientInitModule(clientPaths = []) {
  if (!clientPaths || clientPaths.length === 0) {
    return "// No client initialization scripts registered.\n";
  }

  let importStatements = "";
  let registerStatements = "const registry = [];\n";

  clientPaths.forEach((path, i) => {
    const alias = `__client_${i}`;
    importStatements += `import * as ${alias} from ${JSON.stringify(path)};\n`;
    registerStatements += `registry.push({ name: ${JSON.stringify(path)}, module: ${alias} });\n`;
  });

  const runner = `
function runAll() {
  registry.forEach(entry => {
    try {
      // Look for:
      // 1. Explicit 'init' or 'refresh' export
      // 2. Named export starting with 'init' (e.g. 'initCopyButtons') or 'refresh/rescan'
      // 3. Default export (if it's a function)
      const mod = entry.module;
      const keys = Object.keys(mod);

      const initKey = mod.init ? 'init' : keys.find(k => k.startsWith('init') && typeof mod[k] === 'function');
      const refreshKey = mod.refresh ? 'refresh' : keys.find(k => (k.startsWith('refresh') || k.startsWith('rescan')) && typeof mod[k] === 'function');

      // On navigation (after-swap), prefer refresh/rescan if it exists, otherwise fallback to init
      const isSwap = document.documentElement.hasAttribute('data-astro-transition');
      const targetKey = (isSwap && refreshKey) ? refreshKey : initKey;
      const fn = targetKey ? mod[targetKey] : (typeof mod.default === 'function' ? mod.default : null);

      if (typeof fn === 'function') {
        fn();
      }
    } catch (err) {
      console.error(\`[Standard] Failed to initialize client module: \${entry.name}\`, err);
    }
  });
}

if (typeof window !== 'undefined') {
  // Initial run
  runAll();
  // Refresh on View Transitions
  document.addEventListener('astro:after-swap', runAll);
}
`;

  return importStatements + "\n" + registerStatements + "\n" + runner;
}

export function generateComponentsModule(componentExtensions) {
  let importStatements = "";
  let body = "export const extensions = {};\n";
  let counter = 0;
  Object.entries(componentExtensions || {}).forEach(([zone, entries]) => {
    entries.forEach((entry) => {
      const hasComponent = entry.component && entry.component.trim().length > 0;
      const hasAction = entry.action && entry.action.trim().length > 0;

      const componentName = hasComponent
        ? `__ui_component_${counter}`
        : "undefined";
      const actionName = hasAction ? `__ui_action_${counter}` : "undefined";

      if (hasComponent) {
        importStatements += `import ${componentName} from ${JSON.stringify(entry.component)};\n`;
      }

      if (hasAction) {
        importStatements += `import ${actionName} from ${JSON.stringify(entry.action)};\n`;
      }

      body += `extensions[${JSON.stringify(zone)}] = extensions[${JSON.stringify(zone)}] || [];\n`;
      body += `extensions[${JSON.stringify(zone)}].push({ moduleId: ${JSON.stringify(entry.moduleId)}, trigger: ${entry.trigger ? JSON.stringify(entry.trigger) : "undefined"}, meta: ${JSON.stringify(entry.meta || {})}, component: ${componentName}, action: ${actionName} });\n`;

      counter += 1;
    });
  });
  return importStatements + "\n" + body;
}

export function generateMiddlewareModule(middlewareExtensions) {
  let importStatements =
    'import { sequence, defineMiddleware } from "astro/middleware";\n';
  let middlewareItems = [];
  const sorted = [...(middlewareExtensions || [])].sort(
    (a, b) => a.order - b.order,
  );
  sorted.forEach((entry, index) => {
    const importName = `__mw_${index}`;
    importStatements += `import * as ${importName} from ${JSON.stringify(entry.entrypoint)};\n`;
    const handler = `${importName}.onRequest || ${importName}.default || ${importName}`;
    middlewareItems.push(`defineMiddleware(async (context, next) => {
            const h = ${handler};
            return typeof h === "function" ? h(context, next) : next();
        })`);
  });

  return (
    importStatements +
    `\nexport const onRequest = sequence(\n  ${middlewareItems.join(",\n  ")}\n);\n`
  );
}

export function generateActionsModule(actionsExtensions) {
  let importStatements = "";
  let body = "export const actions = {};\n";
  // Aggregate all actions from modules
  (actionsExtensions || []).forEach((entry, index) => {
    if (entry.entrypoint && entry.entrypoint.trim().length > 0) {
      const importName = `__act_${index}`;
      importStatements += `import * as ${importName} from ${JSON.stringify(entry.entrypoint)};\n`;
      body += `Object.assign(actions, ${importName}.actions || ${importName}.default || ${importName});\n`;
    }
  });
  return importStatements + "\n" + body;
}

export function generateHooksModule(customHooks) {
  // Runtime Hooks Generator
  // Group custom hooks by hook name
  const hooksMap = {};
  (customHooks || []).forEach((ext) => {
    hooksMap[ext.hook] = hooksMap[ext.hook] || [];
    hooksMap[ext.hook].push(ext);
  });

  let importStatements = "";
  let body = "const hooks = {};\n";

  // We'll use dynamic imports inside the runHook function handlers
  // or static imports if we want them bundled.
  // Since hooks might only be used occasionally, static imports are safer for bundling
  // but might increase bundle size if unused.
  // Let's use static imports for reliability.

  let hookIndex = 0;
  Object.entries(hooksMap).forEach(([hookName, listeners]) => {
    body += `hooks[${JSON.stringify(hookName)}] = [];\n`;
    listeners.forEach((listener) => {
      if (listener.entrypoint && listener.entrypoint.trim().length > 0) {
        const importName = `__hook_handler_${hookIndex++}`;
        importStatements += `import ${importName} from ${JSON.stringify(listener.entrypoint)};\n`;
        body += `hooks[${JSON.stringify(hookName)}].push(${importName});\n`;
      }
    });
  });

  const runnerHelper = `
export async function runHook(name, ...args) {
const handlers = hooks[name] || [];
const results = [];
for (const handler of handlers) {
  // Check if it's a function or module with default export
  const fn = typeof handler === 'function' ? handler : handler.default;
  if (typeof fn === 'function') {
    results.push(await fn(...args));
  }
}
return results;
}

export default hooks;
`;
  return importStatements + "\n" + body + "\n" + runnerHelper;
}

export function generateContentModule(contentExtensions) {
  let importStatements = "";
  let body = "export const collections = {};\n";

  (contentExtensions || []).forEach((entry, index) => {
    const importName = `__content_${index}`;
    // pathToFileURL is not needed here as JSON.stringify(path) works for import if it's absolute
    // but 'entrypoint' is absolute path.
    // On windows it needs file://, on mac/linux absolute path needs special handling in import?
    // Vite handles absolute paths if they are in the allowed scope.
    // Better use JSON.stringify(entry.entrypoint).

    importStatements += `import * as ${importName} from ${JSON.stringify(entry.entrypoint)};\n`;

    if (entry.type === "inline") {
      // Inline: content is defined in module.default.content
      body += `
            if (${importName}.default && ${importName}.default.content && typeof ${importName}.default.content === 'object') {
               Object.assign(collections, ${importName}.default.content);
            }
            `;
    } else {
      // External: file exports collections directly or as named exports
      body += `
            // Merge named exports as collections. Exclude default unless it's explicitly 'collections'
            Object.keys(${importName}).forEach(key => {
               if (key !== 'default') {
                  collections[key] = ${importName}[key];
               }
            });
            // If default export exists and looks like a collection map (and is not the module def itself, which it shouldn't be for external content file)
            // We can optionally support export default { home: ... }
            if (${importName}.default && typeof ${importName}.default === 'object') {
               // Verify it's not a module manifest by checking for 'id' + 'name'?
               // Or just assume content file is pure content.
               Object.assign(collections, ${importName}.default);
            }
            `;
    }
  });

  return importStatements + "\n" + body;
}
