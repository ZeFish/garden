import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// The content hash the server last confirmed for each note, keyed by slug.
// The CLI sends it back as `base_hash` so a push refuses to overwrite an edit
// made online (or from another device) since the last push. Stored in
// `.garden/hashes.json` beside the vault, or in the working directory.

const FILE = join(".garden", "hashes.json");

export function hashesPath(baseDir) {
  return join(baseDir, FILE);
}

export function loadHashes(baseDir) {
  const path = hashesPath(baseDir);
  if (!existsSync(path)) return {};
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    // A corrupt file must not block publishing: start from nothing. The
    // worst case is one push without a base, which the server accepts.
    return {};
  }
}

export function saveHashes(baseDir, hashes) {
  const path = hashesPath(baseDir);
  mkdirSync(join(baseDir, ".garden"), { recursive: true });
  writeFileSync(path, JSON.stringify(hashes, null, 2) + "\n", "utf8");
}
