import type { Note, NoteData } from "./Note";
import Log from "@stnd/log";
import {
    parseProfileStandardDefaults,
    mergeAuthorDefaults,
} from "./author-defaults.js";
import type Garden from "./Garden";

const log = Log({ scope: "ThemeResolver" }) as any;

const PROFILE_CACHE_TTL = 1000 * 60 * 5; // 5 minutes
export const PROFILE_CACHE_MAX_SIZE = 100;
const PROFILE_CACHE = new Map<string, { data: NoteData; timestamp: number }>();

/**
 * Clear the profile cache (test-only helper)
 * @internal
 */
export function clearProfileCache(): void {
    PROFILE_CACHE.clear();
}

/**
 * Service to handle Theme Inheritance from Author Profiles
 *
 * When viewing a note from an author, we check if they have a 'profile.standard' note.
 * If yes, we inherit CSS and Frontmatter defaults from it.
 */
export default class ThemeResolver {
    /**
     * Apply author defaults to a note if available
     */
    static async applyDefaults(garden: Garden, note: Note): Promise<void> {
        const authorId = note.raw.owner_id;
        const authorUsername = note.raw.username;
        const isProfileNote = note.raw.slug === "profile.standard";

        // Skip if:
        // 1. Note has no author
        // 2. Note IS the profile note (avoid infinite recursion)
        if (!authorId || !authorUsername || isProfileNote) {
            return;
        }

        const profileSlug = `@${authorUsername}/profile.standard`;

        try {
            let profileNote: Note | null = null;
            const now = Date.now();
            const cached = PROFILE_CACHE.get(profileSlug);

            const { Note: NoteModel } = await import("./Note");
            // 1. Try Cache
            if (cached && now - cached.timestamp < PROFILE_CACHE_TTL) {
                // Refresh LRU position
                PROFILE_CACHE.delete(profileSlug);
                PROFILE_CACHE.set(profileSlug, cached);
                profileNote = new NoteModel(garden.root, cached.data);
            } else {
                // 2. Fetch from Repo (using Garden context)
                profileNote = await NoteModel.load(garden.root, profileSlug, {
                    incrementViews: false,
                    applyThemeDefaults: false, // Avoid infinite recursion
                });

                if (profileNote) {
                    // Update Cache with LRU eviction
                    if (PROFILE_CACHE.has(profileSlug)) {
                        PROFILE_CACHE.delete(profileSlug);
                    } else if (PROFILE_CACHE.size >= PROFILE_CACHE_MAX_SIZE) {
                        const firstKey = PROFILE_CACHE.keys().next().value as string;
                        PROFILE_CACHE.delete(firstKey);
                    }
                    PROFILE_CACHE.set(profileSlug, {
                        data: profileNote.raw,
                        timestamp: now,
                    });
                }
            }

            // 3. Permission Check
            // Visitor must be allowed to view the profile note to inherit its theme
            const canViewProfile =
                profileNote && garden.root.visitor.canView(profileNote).allowed;

            if (canViewProfile && profileNote?.raw?.content) {
                // 4. Parse & Merge
                const defaults = parseProfileStandardDefaults(profileNote.raw.content);

                const mergedFrontmatter = mergeAuthorDefaults(
                    note.raw.frontmatter || {},
                    defaults.frontmatter,
                );

                // Apply changes to the note instance (in-memory only)
                note.raw.frontmatter = mergedFrontmatter;
                note.raw.authorDefaults = {
                    frontmatter: defaults.frontmatter,
                    css: defaults.css,
                };
            }
        } catch (err) {
            log.warn("Failed to load profile.standard defaults", {
                identifier: note.raw.slug,
                error: String(err),
            });
        }
    }
}
