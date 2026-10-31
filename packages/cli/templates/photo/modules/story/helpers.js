/**
 * Helpers for discovering and formatting photo stories.
 */
export function getAllStories(rawStories) {
  return Object.entries(rawStories)
    .map(([filepath, story]) => {
      const frontmatter = story.frontmatter || {};
      const slug = filepath
        .replace(/^.*stories\//, "")
        .replace(/\/index\.md$/, "")
        .replace(/\.md$/, "");

      return {
        slug,
        title: frontmatter.title || "Untitled Story",
        date: frontmatter.date || new Date().toISOString().split("T")[0],
        location: frontmatter.location || "",
        description: frontmatter.description || "",
        cover: frontmatter.cover || "https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=1200&auto=format&fit=crop&q=80",
        tags: frontmatter.tags || [],
        theme: frontmatter.theme || "technical",
        raw: story,
      };
    })
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}
