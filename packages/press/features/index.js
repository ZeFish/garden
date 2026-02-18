/**
 * Press Built-in Features
 *
 * Aggregates all built-in features that Press auto-loads during parsing.
 * These features detect content patterns (mermaid diagrams, math notation)
 * and are activated automatically — no manual plugin wiring needed.
 *
 * Client-side scripts are injected separately via the module scripts pipeline.
 *
 * @module @stnd/press/features
 */

import mermaid from "./mermaid/index.js";
import katex from "./katex/index.js";

export { mermaid, katex };

export const builtinFeatures = [mermaid, katex];
