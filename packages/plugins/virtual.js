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
        })
    );
}

export function generateConfigModule(finalConfig) {
    const cleanConfig = sanitizeConfig(finalConfig);
    return `export default ${JSON.stringify(cleanConfig)}`;
}

export function generatePluginsModule(runtimeModules) {
    // Build a sanitized client payload with functions removed (safe for JSON serialization)
    const sanitizedPlugins = runtimeModules.map((m) => {
        const copy = JSON.parse(JSON.stringify(m));
        // Remove internal import path from the public payload
        delete copy.__importPath;
        return copy;
    });

    // Generate import statements for the actual plugin modules so their functions
    // are available at runtime (useful for SSR route handlers, etc.)
    let importStatements = "";
    const pluginNames = [];
    runtimeModules.forEach((m, i) => {
        if (m.__importPath) {
            const name = `__plugin_${i}`;
            importStatements += `import ${name} from ${JSON.stringify(m.__importPath)};\n`;
            pluginNames.push(name);
        } else {
            pluginNames.push("undefined");
        }
    });

    // Compose and return the virtual module source:
    // - Import plugin modules (preserves functions)
    // - Export `plugins` (sanitized metadata) for client-side usage
    // - Export `modules` (formerly spores) as the actual imported modules for server/runtime use
    return (
        importStatements +
        `\nexport const plugins = ${JSON.stringify(sanitizedPlugins)};\n` +
        `export const modules = [${pluginNames.join(", ")}];`
    );
}

export function generateUiModule(uiExtensions) {
    let importStatements = "";
    let body = "export const extensions = {};\n";
    let counter = 0;
    Object.entries(uiExtensions || {}).forEach(([zone, entries]) => {
        entries.forEach((entry) => {
            const componentName = entry.component
                ? `__ui_component_${counter}`
                : "undefined";
            const actionName = entry.action
                ? `__ui_action_${counter}`
                : "undefined";

            if (entry.component) {
                importStatements += `import ${componentName} from ${JSON.stringify(entry.component)};\n`;
            }

            if (entry.action) {
                importStatements += `import ${actionName} from ${JSON.stringify(entry.action)};\n`;
            }

            body += `extensions[${JSON.stringify(zone)}] = extensions[${JSON.stringify(zone)}] || [];\n`;
            body += `extensions[${JSON.stringify(zone)}].push({ pluginId: ${JSON.stringify(entry.pluginId)}, trigger: ${entry.trigger ? JSON.stringify(entry.trigger) : "undefined"}, meta: ${JSON.stringify(entry.meta || {})}, component: ${componentName}, action: ${actionName} });\n`;

            counter += 1;
        });
    });
    return importStatements + "\n" + body;
}

export function generateMiddlewareModule(middlewareExtensions) {
    let importStatements = "";
    let body = "export const middlewares = [];\n";
    const sorted = [...(middlewareExtensions || [])].sort(
        (a, b) => a.order - b.order
    );
    sorted.forEach((entry, index) => {
        const importName = `__mw_${index}`;
        importStatements += `import ${importName} from ${JSON.stringify(entry.entrypoint)};\n`;
        body += `middlewares.push({ pluginId: ${JSON.stringify(entry.pluginId)}, order: ${entry.order}, handler: ${importName} });\n`;
    });
    return importStatements + "\n" + body;
}

export function generateActionsModule(actionsExtensions) {
    let importStatements = "";
    let body = "export const actions = {};\n";
    // Aggregate all actions from plugins
    (actionsExtensions || []).forEach((entry, index) => {
        const importName = `__act_${index}`;
        importStatements += `import * as ${importName} from ${JSON.stringify(entry.entrypoint)};\n`;
        // We assume the module exports either default object or named exports
        // We'll wrap them in a namespace keyed by pluginId to avoid collisions, or merge?
        // "plugin system support all of them" implies treating them as first-class actions.
        // However, Astro actions are a single object tree.
        // Best practice: actions.pluginId.actionName or merge if user desires.
        // Let's go with merging top-level keys, but maybe suffix/prefix is safer?
        // User request is generic, so let's provide a list of action modules to spread.
        // Actually, let's export an object mapping pluginId -> actionModule
        body += `actions[${JSON.stringify(entry.pluginId)}] = ${importName}.default || ${importName};\n`;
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
            const importName = `__hook_handler_${hookIndex++}`;
            importStatements += `import ${importName} from ${JSON.stringify(listener.entrypoint)};\n`;

            // Register handler
            // We assume default export is the handler function
            body += `hooks[${JSON.stringify(hookName)}].push(${importName});\n`;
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
