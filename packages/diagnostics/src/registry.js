/**
 * The diagnostics registry — every known error, defined ONCE.
 *
 * Two kinds:
 *  - `lint`    — found by `stnd check`, the MCP audit and the repo scripts. Has a stable
 *                `ERR_*` code, the law/rule it enforces and a severity.
 *  - `runtime` — thrown while building or running (vault, modules, hooks…). Identified by
 *                its doc page slug.
 *
 * Every entry has a page on stnd.build at /manual/diagnostic/<slug> (Law 7: every fatal
 * error is documented); a test in stnd.build keeps the registry and the pages in step.
 */

export const DOC_BASE = "https://stnd.build/manual/diagnostic";

/** The documentation URL of a diagnostic page. */
export const docUrl = (slug) => `${DOC_BASE}/${slug}`;

/** @type {Record<string, {code: string, kind: "lint", title: string, slug: string, rule: string, severity: "error" | "warn"}>} */
export const LINT = {
  ERR_SEMANTIC_TAG_REDUNDANT: { code: "ERR_SEMANTIC_TAG_REDUNDANT", kind: "lint", title: "Semantic Tag Redundant", slug: "semantic-tag-redundant", rule: "semantic_purity", severity: "error" },
  ERR_HYBRID_ELEMENT_STYLING: { code: "ERR_HYBRID_ELEMENT_STYLING", kind: "lint", title: "Hybrid Element Styling", slug: "hybrid-element-styling", rule: "single_source_of_truth", severity: "error" },
  ERR_EXTERNAL_CDN: { code: "ERR_EXTERNAL_CDN", kind: "lint", title: "Third-Party External CDN Dependency", slug: "external-cdn", rule: "no_external_cdns", severity: "error" },
  ERR_ARBITRARY_RHYTHM_MULTIPLIER: { code: "ERR_ARBITRARY_RHYTHM_MULTIPLIER", kind: "lint", title: "Arbitrary Rhythm Multiplier", slug: "arbitrary-rhythm-multiplier", rule: "rhythm_conformance", severity: "error" },
  ERR_ASTRO_BUSINESS_LOGIC: { code: "ERR_ASTRO_BUSINESS_LOGIC", kind: "lint", title: "Business Logic in Astro Component", slug: "astro-business-logic", rule: "law_3_astro_no_logic", severity: "error" },
  ERR_FOUNDATION_IMPORTS_FEATURE: { code: "ERR_FOUNDATION_IMPORTS_FEATURE", kind: "lint", title: "Foundation Imports a Feature Module", slug: "foundation-imports-feature", rule: "law_4_vertical_slices", severity: "error" },
  ERR_CROSS_MODULE_IMPORT: { code: "ERR_CROSS_MODULE_IMPORT", kind: "lint", title: "Cross-Module Import Violation", slug: "cross-module-import", rule: "law_4_vertical_slices", severity: "error" },
  ERR_CROSS_MODULE_CALL: { code: "ERR_CROSS_MODULE_CALL", kind: "lint", title: "Cross-Module Call", slug: "cross-module-call", rule: "law_4_vertical_slices", severity: "error" },
  ERR_HOOK_SERVER_ON_ACTION: { code: "ERR_HOOK_SERVER_ON_ACTION", kind: "lint", title: "Illegal server Flag on Action Extension Hook", slug: "hook-server-on-action", rule: "hooks_integrity", severity: "error" },
  ERR_MULTIPLE_FOUNDATION_MODULES: { code: "ERR_MULTIPLE_FOUNDATION_MODULES", kind: "lint", title: "Multiple Foundation Modules", slug: "multiple-foundation-modules", rule: "law_4_vertical_slices", severity: "error" },
};

/** @type {Array<{kind: "runtime", slug: string, title: string}>} */
export const RUNTIME = [
  { kind: "runtime", slug: "actions-404", title: "Actions 404 Not Found" },
  { kind: "runtime", slug: "broken-link", title: "Broken Link Detected" },
  { kind: "runtime", slug: "content-validation", title: "Content Validation Error" },
  { kind: "runtime", slug: "core-is-not-a-module", title: "Core is not a module" },
  { kind: "runtime", slug: "dependency-resolution", title: "Module Dependency Resolution" },
  { kind: "runtime", slug: "duplicate-shortcut", title: "Duplicate Keyboard Shortcut" },
  { kind: "runtime", slug: "hook-entry-no-path", title: "Hook Entry Has No Path" },
  { kind: "runtime", slug: "hook-kind-mismatch", title: "Hook Kind Mismatch" },
  { kind: "runtime", slug: "hook-server-flag-ignored", title: "Hook Server Flag Ignored" },
  { kind: "runtime", slug: "launcher-trigger-collision", title: "Launcher Trigger Collision Detected" },
  { kind: "runtime", slug: "module-dependency-circular", title: "Circular Dependency Detected" },
  { kind: "runtime", slug: "module-dependency-unresolved", title: "Unresolved Module Dependency" },
  { kind: "runtime", slug: "module-duplicate-id", title: "Duplicate Module ID Detected" },
  { kind: "runtime", slug: "module-load-failure", title: "Module Load Failure" },
  { kind: "runtime", slug: "press-images-incomplete", title: "press.images — incomplete config" },
  { kind: "runtime", slug: "src-not-minimal", title: "Application Code Inside src Directory" },
  { kind: "runtime", slug: "vault-empty", title: "Critical Failure: Vault Empty" },
];

/** Every diagnostic, lint then runtime. */
export const ALL = [...Object.values(LINT), ...RUNTIME];

/** Look one up by `ERR_*` code or by page slug. */
export function find(codeOrSlug) {
  return LINT[codeOrSlug] ?? ALL.find((d) => d.slug === codeOrSlug);
}
