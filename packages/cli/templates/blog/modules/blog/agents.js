/**
 * `stnd:agents:register` — tells AI agents about the posts: a link each in
 * /llms.txt, and each readable as Markdown over /api/mcp.
 */
import { getAllPosts } from "./helpers.js";

const rawPosts = import.meta.glob("./content/posts/*.md", { eager: true });

export default function postsForAgents() {
  return {
    section: "Posts",
    resources: getAllPosts(rawPosts).map((post) => ({
      title: post.title,
      url: `/posts/${post.slug}`,
      description: post.description,
      mimeType: "text/markdown",
      read: () => post.body,
    })),
  };
}
