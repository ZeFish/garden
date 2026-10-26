import css from "../workshop.css?inline";

const ID = "stnd-workshop-styles";

/** Add the Workshop's stylesheet to <head> (once). The panel does this when it mounts. */
export function injectStyles() {
  if (typeof document === "undefined" || document.getElementById(ID)) return;
  const style = document.createElement("style");
  style.id = ID;
  style.textContent = css;
  document.head.append(style);
}

export function removeStyles() {
  if (typeof document !== "undefined") document.getElementById(ID)?.remove();
}
