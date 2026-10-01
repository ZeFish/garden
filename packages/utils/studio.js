/**
 * The studio and its branches — one list, so every site can say who its
 * neighbours are without anyone copying addresses around.
 *
 * Labels are deliberately plain. What each branch has to say about the others
 * is written by hand, where it is said; this only knows where things are.
 * `line` is each branch's own sentence, the one utopie.studio already uses.
 */

export const STUDIO = {
  name: "Utopie",
  url: "https://utopie.studio",
  branches: [
    {
      id: "reveal",
      name: "Reveal",
      url: "https://reveal.photos",
      line: "Where color remembers what light felt like.",
    },
    {
      id: "garden",
      name: "Garden",
      url: "https://standard.garden",
      line: "A quiet place to think in public.",
    },
    {
      id: "standard",
      name: "Standard",
      url: "https://stnd.build",
      line: "The discipline behind beautiful things.",
    },
  ],
};

/** `https://reveal.photos/manual/` → `reveal.photos`; anything unparseable → "". */
function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/**
 * The branches other than the site you are on. With no current address (or one
 * that matches none of them), all of them.
 * @param {string} [currentUrl]
 */
export function siblings(currentUrl = "") {
  const here = hostOf(currentUrl);
  return STUDIO.branches.filter((b) => !here || hostOf(b.url) !== here);
}

/** Whether `currentUrl` is the studio's own site. */
export function isStudio(currentUrl = "") {
  return !!currentUrl && hostOf(currentUrl) === hostOf(STUDIO.url);
}
