/**
 * MODELS: Domain Model Index
 *
 * Central export point for all domain models.
 *
 * Architecture (Root Context Pattern):
 * - Root = The CONTEXT (contains everything for a request)
 * - User = The ACTOR viewing (who is looking/interacting now)
 * - Author = The ACTOR owning (who created/owns content)
 * - Garden = The SPACE (commons or author-specific context)
 * - Note = The THING (one item)
 *
 * The Three Pillars:
 * 1. Root - The central context containing db, env, services, user, author
 * 2. User - The subject viewing (session-scoped, can be anonymous)
 * 3. Author - The content owner (persistent identity)
 *
 * Key Distinction:
 * - User = WHO IS VIEWING (request context, session-based)
 * - Author = WHO OWNS CONTENT (persistent identity)
 * - A User CAN BE the same person as an Author, but they're different roles
 *
 * Usage:
 * ```typescript
 * import { Root, Note, User, Author } from '../garden';
 *
 * // Create root context
 * const root = await Root.enter(context); // Assuming root is still created for the example's later parts
 * const user = await User.fromUrl(context);
 * const garden = await Garden.fromUrl(context, root);
 * // root.db, root.env, root.user, root.author, root.mycelium
 *
 * // Check who's viewing
 * if (root.user.raw.isAnonymous) {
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
 * // Check permissions (User can view Author's content?)
 * if (root.user.canView(note).allowed) {
 *   // Show the note
 * }
 * ```
 */

// The Root Context (contains everything)
export { default as Root } from "./Root";

// Core domain models
export { default as User, ANONYMOUS_CONSTANTS } from "./User";
export { default as Author } from "./Author";
export { Note } from "./Note";
export { default as Garden, GARDEN_CONSTANTS } from "./Garden";

// Re-export types for convenience
export type { UserData, PermissionResult, Permission } from "./User";
export type { AuthorData } from "./Author";
export type { NoteData } from "./Note";
