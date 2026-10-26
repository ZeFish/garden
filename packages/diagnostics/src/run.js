import { lintMarkupContent, lintRhythmConformance } from "./rules/markup.js";
import {
  lintAstroLogic,
  lintModuleBoundaries,
  lintModuleManifest,
} from "./rules/architecture.js";

const COMPONENT_EXTENSIONS = [".astro", ".svelte", ".html"];
const STYLE_EXTENSIONS = [".css", ".scss", ".astro", ".svelte", ".html"];

const extensionOf = (path) => {
  const dot = path.lastIndexOf(".");
  return dot === -1 ? "" : path.slice(dot);
};

/**
 * Run every rule that applies to one file, from its path alone (no I/O).
 * `relativePath` decides which rules apply (extension, `modules/<name>/` location).
 * `options.relative` also checks relative imports between modules (see `lintModuleBoundaries`).
 */
export function lintSource(content, relativePath = "inline", options = {}) {
  const ext = extensionOf(relativePath);
  const issues = [];

  if (COMPONENT_EXTENSIONS.includes(ext)) issues.push(...lintMarkupContent(content, relativePath));
  if (STYLE_EXTENSIONS.includes(ext)) issues.push(...lintRhythmConformance(content, relativePath));
  if (ext === ".astro") issues.push(...lintAstroLogic(content, relativePath));
  issues.push(...lintModuleBoundaries(content, relativePath, options));
  issues.push(...lintModuleManifest(content, relativePath));

  return issues;
}
