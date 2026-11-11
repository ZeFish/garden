/**
 * System paths and technical extensions that the [...slug] route handler
 * should never treat as user content notes.
 */

export const SYSTEM_PATHS = [
  ".well-known",
  "_astro",
  "pro",
  "terms",
  "privacy",
  "mycelium",
  "404",
  "standard",
  "@fs",
  "@id",
  "@vite",
  "node_modules",
] as const;

export const TECHNICAL_EXTENSIONS = [
  ".js",
  ".css",
  ".map",
  ".json",
  ".webmanifest",
  ".wasm",
] as const;

export function isSystemPath(slugPath: string): boolean {
  if (!slugPath) return false;
  return (
    SYSTEM_PATHS.some((p) => slugPath === p || slugPath.startsWith(`${p}/`)) ||
    TECHNICAL_EXTENSIONS.some((ext) => slugPath.endsWith(ext))
  );
}
