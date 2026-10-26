/**
 * What the loaded modules offer the Workshop: themes and font families.
 * Fonts come only from installed `@stnd/fonts` modules — nothing is fetched from a CDN.
 */

export function listThemes(modules) {
  return [
    { value: "", label: "None" },
    { value: "default", label: "Default" },
    ...modules
      .filter((m) => m.meta?.type === "theme")
      .map((m) => ({ value: m.meta.themeId, label: m.meta.label }))
      .sort((a, b) => a.label.localeCompare(b.label)),
  ];
}

export function listFonts(modules) {
  return [
    ...new Set(
      modules.filter((m) => m.meta?.type === "font").flatMap((m) => m.meta.families || m.meta.label || []),
    ),
  ].sort((a, b) => a.localeCompare(b));
}

/** A family name as a CSS value: trimmed, unquoted, re-quoted only if it has a space. */
export function fontValue(name) {
  const clean = String(name ?? "").trim().replace(/^"|"$/g, "");
  return clean.includes(" ") ? `"${clean}"` : clean;
}
