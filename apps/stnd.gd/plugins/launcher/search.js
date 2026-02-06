/**
 * Search logic for Standard Garden Launcher
 */
import Log from "@stnd/log";

const log = Log({ scope: "Search" });

export async function searchNotes(query) {
    if (!query || query.length < 2) return [];

    try {
        const { actions } = await import("astro:actions");
        const result = await actions.searchNotes({ q: query });

        if (result.error) {
            log.error("Search failed", result.error);
            return [];
        }

        const data = result.data;
        if (data && data.success) {
            return (data.data).map((note) => ({
                title: note.title || note.slug,
                username: note.username,
                owner_id: note.owner_id,
                icon: "note",
                type: "search-result",
                url: note.slug.startsWith('/') ? note.slug : `/${note.slug}`,
            }));
        }
        return [];
    } catch (e) {
        log.error("Search failed", e);
        return [];
    }
}
