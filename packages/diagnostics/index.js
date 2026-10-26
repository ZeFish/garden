/**
 * @stnd/diagnostics — the framework's known errors and its laws, in one place.
 *
 *   registry   every known error, defined once (code, doc page, rule, severity)
 *   rules      pure checks: (source, path) -> issues
 *   laws       the non-negotiable laws and conventions, as data
 */
export { DOC_BASE, docUrl, LINT, RUNTIME, ALL, find } from "./src/registry.js";
export { issue } from "./src/issue.js";
export { lintMarkupContent, lintRhythmConformance } from "./src/rules/markup.js";
export {
  lintAstroLogic,
  lintModuleBoundaries,
  lintModuleManifest,
  lintFoundationModules,
} from "./src/rules/architecture.js";
export { lintSource } from "./src/run.js";
export { LAWS, CONVENTIONS } from "./src/laws.js";
