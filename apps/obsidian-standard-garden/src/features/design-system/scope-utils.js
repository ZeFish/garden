const STYLE_ELEMENT_IDS = [
  "stnd-styles",
  "stnd-theme",
  "stnd-fonts",
  "stnd-frontmatter",
];

/**
 * Scope `data-stnd-theme` per `.workspace-leaf-content` so side-by-side notes
 * each render their own frontmatter theme instead of sharing `document.body`.
 */
function applyLeafThemes(workspace, metadataCache, resolveTheme, enableDesignSystem) {
  if (!workspace || typeof workspace.iterateAllLeaves !== "function") return;
  workspace.iterateAllLeaves((leaf) => {
    const containerEl = leaf?.view?.containerEl;
    if (!containerEl || typeof containerEl.setAttribute !== "function") return;
    if (!enableDesignSystem) {
      containerEl.removeAttribute("data-stnd-theme");
      return;
    }
    const file = leaf?.view?.file;
    const fm = file && metadataCache ? metadataCache.getFileCache(file)?.frontmatter : null;
    const theme = resolveTheme(fm || null, file || null);
    if (theme) {
      containerEl.setAttribute("data-stnd-theme", theme);
    } else {
      containerEl.removeAttribute("data-stnd-theme");
    }
  });
}

/**
 * Mirror Standard Garden style elements and body classes/attributes into a
 * pop-out Obsidian window document.
 */
function syncPopoutWindow(popoutDoc, mainDoc, enableDesignSystem, structuralClasses = []) {
  if (!popoutDoc || !mainDoc || !popoutDoc.head || !popoutDoc.body) return;

  if (enableDesignSystem) {
    popoutDoc.body.classList.add("stnd-adapter");
    for (const cls of structuralClasses) {
      if (cls) popoutDoc.body.classList.add(cls);
    }
    const activeTheme = mainDoc.body?.getAttribute("data-stnd-theme");
    if (activeTheme) {
      popoutDoc.body.setAttribute("data-stnd-theme", activeTheme);
    } else {
      popoutDoc.body.removeAttribute("data-stnd-theme");
    }
  } else {
    popoutDoc.body.classList.remove("stnd-adapter");
    for (const cls of structuralClasses) {
      if (cls) popoutDoc.body.classList.remove(cls);
    }
    popoutDoc.body.removeAttribute("data-stnd-theme");
  }

  for (const id of STYLE_ELEMENT_IDS) {
    const src = mainDoc.getElementById(id);
    let dst = popoutDoc.getElementById(id);
    if (!src) {
      if (dst) dst.remove();
      continue;
    }
    if (!dst) {
      dst = popoutDoc.createElement("style");
      dst.id = id;
      popoutDoc.head.appendChild(dst);
    }
    if (dst.textContent !== src.textContent) {
      dst.textContent = src.textContent;
    }
  }
}

module.exports = {
  STYLE_ELEMENT_IDS,
  applyLeafThemes,
  syncPopoutWindow,
};
