import { issue } from "../issue.js";

/**
 * 3. Check Astro business logic (Law #3)
 */
export function lintAstroLogic(content, relativePath = "inline.astro") {
  const issues = [];
  const frontmatterMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!frontmatterMatch) return issues;

  const frontmatter = frontmatterMatch[1];
  const lines = frontmatter.split("\n");

  lines.forEach((line, index) => {
    const lineNum = index + 2;
    const trimmed = line.trim();

    // Skip comment lines
    if (trimmed.startsWith("//") || trimmed.startsWith("/*") || trimmed.startsWith("*")) {
      return;
    }

    // Direct DB query calls
    if (/\b(d1|db|database|kysely|prisma|drizzle)\.(prepare|selectFrom|select|insertInto|insert|update|delete|raw|execute)\b/i.test(line)) {
      issues.push(issue("ERR_ASTRO_BUSINESS_LOGIC", {
        file: relativePath,
        line: lineNum,
        snippet: trimmed,
        message: "Found direct database query in .astro frontmatter. Law #3: .astro files must hold no business logic.",
        repair: {
          problem: "Presentation template directly querying database.",
          solution: "Move queries into domain models under @modules/core/models/ or feature models.",
          bad: trimmed,
          good: "const data = await getDomainModel();"
        }
      }));
    }

    // Direct database client imports
    if (/from\s+["'](kysely|drizzle-orm|better-auth\/db|@better-auth\/kysely-adapter)["']/i.test(line)) {
      issues.push(issue("ERR_ASTRO_BUSINESS_LOGIC", {
        file: relativePath,
        line: lineNum,
        snippet: trimmed,
        message: "Direct database client imported in .astro frontmatter.",
        repair: {
          problem: "Database client imported directly into rendering component.",
          solution: "Encapsulate database access in domain models under @modules/core/models/.",
          bad: trimmed,
          good: "import { getModel } from '@modules/core/models/...';"
        }
      }));
    }
  });

  return issues;
}

/**
 * For a relative import, the module it points into when that is another module:
 * `modules/writer/ui/x.js` importing `../../tags/y.js` lands in `tags`. Null when the
 * import stays inside its own module or leaves `modules/` altogether.
 */
function relativeModuleTarget(filePath, importPath) {
  if (!importPath.startsWith(".")) return null;
  const at = filePath.lastIndexOf("modules/");
  if (at === -1) return null;
  const parts = filePath.slice(at + "modules/".length).split("/");
  parts.pop(); // the file name
  for (const seg of importPath.split("/")) {
    if (seg === "..") {
      if (parts.length === 0) return null; // climbed out of modules/ altogether
      parts.pop();
    } else if (seg !== "." && seg !== "") parts.push(seg);
  }
  const [module] = parts;
  return module && parts.length > 1 ? module : null;
}


/**
 * 3. Check module boundaries (Law #4: Vertical slices)
 *
 * Imports are recognised through the `@modules/<name>` alias. Relative imports that climb
 * into a sibling module (`../tags/x.js`) are only checked with `{ relative: true }`: some
 * apps use `modules/` as plain feature folders with no manifests (Reveal's desktop app),
 * where relative imports between folders are how they are meant to talk, so the rule
 * only applies when the caller knows it is looking at a Standard module.
 */
export function lintModuleBoundaries(content, relativePath, { relative = false } = {}) {
  const issues = [];
  const normalized = relativePath.replace(/\\/g, "/");
  const moduleMatch = normalized.match(/(?:^|\/)modules\/([^/]+)\//);
  if (!moduleMatch) return issues;

  const currentModuleName = moduleMatch[1];
  const isFoundation = currentModuleName === "core";

  // Strip comments before analyzing imports
  const codeWithoutComments = content
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

  const importRegex = /(?:import|from)\s+["']([^"']+)["']/g;
  let match;

  while ((match = importRegex.exec(codeWithoutComments)) !== null) {
    const importPath = match[1];

    // The module an import lands in: `@modules/<target>/…`, or a relative path that
    // climbs out of this module into a sibling (`../<target>/…`).
    const target =
      importPath.match(/^@modules\/([^/]+)/)?.[1] ??
      (relative ? relativeModuleTarget(normalized, importPath) : null);

    if (target) {
      if (isFoundation && target !== "core") {
        // The foundation is the shell: features depend on it, never the reverse.
        issues.push(issue("ERR_FOUNDATION_IMPORTS_FEATURE", {
          file: relativePath,
          snippet: match[0],
          message: `The foundation module "core" imports feature module "${target}" ("${importPath}"). Law #4: dependencies flow features -> core, never the reverse.`,
          repair: {
            problem: `The shell (core) depends on the feature module "${target}", so "${target}" can no longer be removed or extracted.`,
            solution: `Open a hook zone in core and let "${target}" fill it: <Hook zone="core:<name>" props={{ ... }} /> in core, and hooks: { "core:<name>": ["./Component.astro"] } in the manifest of "${target}".`,
            bad: match[0],
            good: `<Hook zone="core:<name>" />`
          }
        }));
        continue;
      }
      if (!isFoundation && target !== currentModuleName && target !== "core") {
        issues.push(issue("ERR_CROSS_MODULE_IMPORT", {
          file: relativePath,
          snippet: match[0],
          message: `Illegal sibling module import "${importPath}". Law #4: Feature modules must never import from sibling feature modules directly.`,
          repair: {
            problem: `Feature module "${currentModuleName}" directly imports sibling module "${target}".`,
            solution: `Route through foundation spine (@modules/core), an @stnd/* package, or a hook event.`,
            bad: match[0],
            good: `import { ... } from "@modules/core/..."`
          }
        }));
      }
    }
  }

  return issues;
}

/**
 * 4. Check module manifest (hooks validity)
 */
export function lintModuleManifest(content, relativePath) {
  const issues = [];
  if (!relativePath.endsWith("index.module.js") && !relativePath.endsWith("index.module.ts")) {
    return issues;
  }

  const lines = content.split("\n");
  lines.forEach((line, index) => {
    const lineNum = index + 1;
    if (/(?:launcher:|selection:|:action)/.test(line) && /server:\s*true/.test(line)) {
      issues.push(issue("ERR_HOOK_SERVER_ON_ACTION", {
        file: relativePath,
        line: lineNum,
        snippet: line.trim(),
        message: "Setting server: true on an action extension hook is a fatal build error. Action extensions have no SSR/client split.",
        repair: {
          problem: "Action extensions execute client-side and cannot be server-only.",
          solution: "Remove server: true from the action hook registration.",
          bad: line.trim(),
          good: line.replace(/server:\s*true,?\s*/g, "").trim()
        }
      }));
    }
  });

  return issues;
}

/**
 * 5. Check foundation spine uniqueness per application
 * (Law #4: Exactly one foundation spine module per application)
 */
export function lintFoundationModules(manifestList) {
  const issues = [];
  const appsMap = new Map();

  for (const item of manifestList) {
    const norm = item.relativePath.replace(/\\/g, "/");
    const match = norm.match(/(?:^|(.*?)\/)modules\/([^/]+)\/index\.module\.(?:js|ts)$/);
    if (!match) continue;

    const appPrefix = match[1] || "root";
    const moduleName = match[2];

    if (!appsMap.has(appPrefix)) {
      appsMap.set(appPrefix, []);
    }
    appsMap.get(appPrefix).push({
      relativePath: item.relativePath,
      moduleName,
      content: item.content
    });
  }

  for (const [appName, modules] of appsMap.entries()) {
    const foundationModules = [];

    for (const mod of modules) {
      const hasFoundationRole = /role:\s*["']foundation["']/i.test(mod.content);
      const isNamedCore = mod.moduleName === "core";

      if (hasFoundationRole || isNamedCore) {
        foundationModules.push({
          moduleName: mod.moduleName,
          relativePath: mod.relativePath,
          explicitRole: hasFoundationRole
        });
      }
    }

    if (foundationModules.length > 1) {
      const names = foundationModules.map(m => `"${m.moduleName}"`).join(", ");
      for (const mod of foundationModules) {
        issues.push(issue("ERR_MULTIPLE_FOUNDATION_MODULES", {
          file: mod.relativePath,
          module: mod.moduleName,
          message: `Application "${appName}" declares multiple foundation modules: [${names}]. An application must have exactly one foundation spine.`,
          repair: {
            problem: `More than one module acts as foundation spine in "${appName}".`,
            solution: `Ensure exactly one module is the foundation spine (typically "modules/core" with role: "foundation"). Other modules must be feature slices.`,
            bad: `Multiple foundation modules: ${names}`,
            good: `Single foundation module: "core"`
          }
        }));
      }
    }
  }

  return issues;
}
