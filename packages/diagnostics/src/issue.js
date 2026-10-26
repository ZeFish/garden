import { LINT, docUrl } from "./registry.js";

/**
 * Build a lint issue: the registry supplies `rule`, `severity` and `doc`, the caller
 * supplies what only it knows (file, line, snippet, message, repair).
 */
export function issue(code, details) {
  const entry = LINT[code];
  if (!entry) throw new Error(`Unknown diagnostic code "${code}" — add it to the registry.`);
  return {
    code,
    rule: entry.rule,
    severity: entry.severity,
    ...details,
    doc: docUrl(entry.slug),
  };
}
