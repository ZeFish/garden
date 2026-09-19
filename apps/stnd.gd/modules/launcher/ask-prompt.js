/**
 * "Ask the Garden's AI" fallback item for the launcher — registered via
 * the `askPrompt` store key (see @stnd/launcher's `computeMatches`).
 * Garden-specific copy and behavior live here, not in the shared package.
 */
import { launcherView } from "@stnd/launcher/launcher";

export function buildAskPrompt(query) {
  return {
    title: "Ask Hyphe",
    desc: `Ask Hyphe for an answer based on your notes for: "${query}"`,
    icon: "ph:sparkle",
    type: "view",
    trigger: "::ask",
    action: () => launcherView("::ask", { question: query }),
  };
}
