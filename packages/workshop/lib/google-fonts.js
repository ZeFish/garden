/**
 * Try any Google Font, live.
 *
 * The Workshop is a design tool: typing a family it does not ship ("Lora") should just
 * show it. This is the one place the panel talks to a third party, and only when YOU ask:
 * choosing or hovering a family that is neither a system font nor an installed
 * `@stnd/fonts` family adds one Google Fonts stylesheet to the page. Nothing loads
 * otherwise. It previews; a published page that wants the font declares it itself (a
 * note's `styles:` frontmatter, or the family in `@stnd/fonts`).
 */

const SYSTEM = new Set([
  "system-ui",
  "sans-serif",
  "serif",
  "monospace",
  "cursive",
  "ui-monospace",
  "ui-sans-serif",
  "ui-serif",
  "ui-rounded",
  "Georgia",
  "Times New Roman",
  "Arial",
]);

/** The stylesheet URL for a family, or null when it needs none. */
export function googleFontUrl(family, installed = []) {
  const clean = String(family ?? "").trim().replace(/^"|"$/g, "");
  if (!clean || SYSTEM.has(clean) || installed.includes(clean)) return null;
  return `https://fonts.googleapis.com/css2?family=${encodeURIComponent(clean)}:wght@100..900&display=swap`;
}

/** Add the stylesheet once per family. Returns the URL it added, or null. */
export function loadGoogleFont(family, installed = []) {
  const href = googleFontUrl(family, installed);
  if (!href || typeof document === "undefined") return null;
  if ([...document.head.querySelectorAll("link[data-workshop-font]")].some((l) => l.href === href)) return null;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  link.setAttribute("data-workshop-font", "");
  document.head.append(link);
  return href;
}
