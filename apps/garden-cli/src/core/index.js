// The garden's sync core: the one standard every tool shares (this CLI, an
// editor plugin, an agent). Everything here is pure: no Node, no editor, no
// network. Each tool brings its own file and network access.
export {
  parseFrontmatter,
  updateFrontmatter,
  extractShortId,
  PASSWORD_SENTINEL,
  protectPassword,
  restorePassword,
} from "./frontmatter.js";
export { VISIBILITIES, publishState } from "./rules.js";
export { resolveNoteSlug, fileNameForSlug } from "./identity.js";
export { TOLERANCE_MS, newerSide, planSync, serverFields, withPolicy } from "./plan.js";
export { noteDate, missingDates } from "./stamp.js";
export { comparableText, hasLocalImages, parseNoteDate } from "./compare.js";
export {
  embedAt,
  findAttachments,
  hostedHash,
  isImageName,
  isLocalTarget,
  mapFrontmatterFiles,
  replaceAttachments,
} from "./images.js";
export { expandEmbeds, noteEmbeds } from "./embeds.js";
export { basename, dirname, joinPath, normalizePath, relativePath } from "./paths.js";
