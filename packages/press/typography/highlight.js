/**
 * Plugin de typographie : Surbrillance (Highlight)
 *
 * Support natif de la balise de surbrillance Obsidian ==texte== qui se convertit en <mark>texte</mark>.
 *
 * @plugin typography-highlight
 * @stage markdown
 */

/**
 * Fonction du plugin Markdown-it
 * Intègre la règle inline pour parser la syntaxe ==surbrillance==
 */
export function markdownPlugin(md) {
  function tokenize(state, silent) {
    const max = state.posMax;
    const start = state.pos;

    // Doit commencer par '=='
    if (
      state.src.charCodeAt(start) !== 0x3d || /* = */
      start + 1 >= max ||
      state.src.charCodeAt(start + 1) !== 0x3d
    ) {
      return false;
    }

    if (silent) return false;

    // Recherche le '==' fermant
    let pos = start + 2;
    let found = false;

    while (pos < max) {
      if (
        state.src.charCodeAt(pos) === 0x3d &&
        pos + 1 < max &&
        state.src.charCodeAt(pos + 1) === 0x3d
      ) {
        found = true;
        break;
      }
      pos++;
    }

    if (!found) {
      return false;
    }

    // Pousse le token d'ouverture
    const token_o = state.push("mark_open", "mark", 1);
    token_o.markup = "==";

    // Analyse le contenu interne
    const oldMax = state.posMax;
    state.pos = start + 2;
    state.posMax = pos;
    state.md.inline.tokenize(state);

    // Pousse le token de fermeture
    const token_c = state.push("mark_close", "mark", -1);
    token_c.markup = "==";

    // Restaure la position de l'analyseur
    state.pos = pos + 2;
    state.posMax = oldMax;
    return true;
  }

  // Enregistre la règle avant emphasis pour éviter tout conflit
  md.inline.ruler.before("emphasis", "mark", tokenize);
}

export const detect = () => true;

export const metadata = {
  name: "Highlight",
  id: "typography-highlight",
  description: "Support natif de la balise Obsidian ==surbrillance== (balise <mark>)",
  version: "1.0.0",
  stage: "markdown",
  priority: 16,
  locale: "all",
};
