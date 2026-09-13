/** Shared menu navigation; no application shortcuts belong in a menu. */
export function menuItems(element) {
  return Array.from(element.querySelectorAll('[role^="menuitem"]')).filter(
    (item) => !item.disabled && item.getAttribute("aria-disabled") !== "true",
  );
}

export function navigateMenu(event, element, close) {
  event.stopPropagation();
  const items = menuItems(element);
  const current = items.indexOf(element.ownerDocument.activeElement);
  let index;
  if (event.key === "ArrowDown") index = (current + 1) % items.length;
  else if (event.key === "ArrowUp") index = (current - 1 + items.length) % items.length;
  else if (event.key === "Home") index = 0;
  else if (event.key === "End") index = items.length - 1;
  else if (event.key === "Escape" || event.key === "Tab") {
    if (event.key === "Escape") event.preventDefault();
    close();
    return;
  }
  if (index !== undefined) {
    event.preventDefault();
    items[index]?.focus();
  }
}

export function clampMenuPosition(x, y, width, height, viewportWidth, viewportHeight) {
  return {
    x: Math.max(8, Math.min(x, viewportWidth - width - 8)),
    y: Math.max(8, Math.min(y, viewportHeight - height - 8)),
  };
}
