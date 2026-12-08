/**
 * `stnd:agents:register` — tells AI agents about the garden's pages: a link
 * each in /llms.txt, and each readable as Markdown over /api/mcp.
 */
import { getPages } from "./pages.js";

export default function pagesForAgents() {
  return {
    section: "Pages",
    resources: getPages().map(({ slug, page }) => ({
      title: page.frontmatter?.title || slug || "Home",
      url: `/${slug || ""}`,
      description: page.frontmatter?.description || "",
      mimeType: "text/markdown",
      read: () => (typeof page.rawContent === "function" ? page.rawContent() : ""),
    })),
  };
}
