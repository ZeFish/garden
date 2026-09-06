/**
 * "Ask the Garden's AI" fallback item for the launcher — registered via
 * the `askPrompt` store key (see @stnd/launcher's `computeMatches`).
 * Garden-specific copy and behavior live here, not in the shared package.
 */
import { launcherView } from "@stnd/launcher/launcher";

export function buildAskPrompt(query) {
  return {
    title: "Demander à l'IA du Jardin",
    desc: `Obtenir une réponse basée sur vos notes pour : "${query}"`,
    icon: "ph:sparkle",
    type: "view",
    trigger: "::ask",
    action: () => launcherView("::ask", { question: query }),
  };
}
