/**
 * MODELS: Domain Model Index
 *
 * Central export point for all domain models.
 *
 * Architecture (Root Context Pattern):
 * - Root = The CONTEXT (contains everything for a request)
 * - Visitor = The ACTOR viewing (who is looking/interacting now)
 * - Author = The ACTOR owning (who created/owns content)
 * - Garden = The SPACE (commons or author-specific context)
 * - Note = The THING (one item)
 *
 * The Three Pillars:
 * 1. Root - The central context containing db, env, services, visitor, author
 * 2. Visitor - The subject viewing (session-scoped, can be anonymous)
 * 3. Author - The content owner (persistent identity)
 *
 * Key Distinction:
 * - Visitor = WHO IS VIEWING (request context, session-based)
 * - Author = WHO OWNS CONTENT (persistent identity)
 * - A Visitor CAN BE the same person as an Author, but they're different roles
 *
 * Usage:
 * ```typescript
 * import { Root, Note, Visitor, Author } from '../garden';
 *
 * // Create root context
 * const root = await Root.enter(context); // Assuming root is still created for the example's later parts
 * const visitor = await Visitor.fromUrl(context);
 * const garden = await Garden.fromUrl(context, root);
 * // root.db, root.env, root.visitor, root.author, root.mycelium
 *
 * // Check who's viewing
 * if (root.visitor.raw.isAnonymous) {
 *   console.log("Welcome, stranger");
 * }
 *
 * // Check who owns the content
 * if (root.author) {
 *   console.log(`This is ${root.author.raw.username}'s content`);
 * }
 *
 * // Work with notes - use Note.load()
 * const note = await Note.load(root, slug);
 * const author = await note.author(); // The Author who created this note
 *
 * // Check permissions (Visitor can view Author's content?)
 * if (root.visitor.canView(note).allowed) {
 *   // Show the note
 * }
 * ```
 */

// The Root Context (contains everything)
export { default as Root } from "./Root";
export type { RootServices } from "./Root";

// Core domain models
export { default as Visitor, ANONYMOUS_CONSTANTS } from "./Visitor";
export { default as Author } from "./Author";
export { Note } from "./Note";
export { default as Garden, GARDEN_CONSTANTS } from "./Garden";

// Re-export types for convenience
export type { VisitorData, PermissionResult, Permission } from "./Visitor";
export type { AuthorData } from "./Author";
export type { NoteData } from "./Note";
