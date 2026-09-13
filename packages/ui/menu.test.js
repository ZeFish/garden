import test from "node:test";
import assert from "node:assert/strict";
import { clampMenuPosition, menuItems, navigateMenu } from "./menu.js";

test("context menus fit the viewport, including oversized content", () => {
  assert.deepEqual(clampMenuPosition(980, 740, 220, 500, 1000, 768), { x: 772, y: 260 });
  assert.deepEqual(clampMenuPosition(-10, -5, 1200, 900, 1000, 768), { x: 8, y: 8 });
  assert.deepEqual(clampMenuPosition(30, 40, 100, 100, 1000, 768), { x: 30, y: 40 });
});

test("keyboard navigation skips disabled items, wraps, and consumes Escape", () => {
  const doc = { activeElement: null };
  const item = (disabled = false) => ({
    disabled, getAttribute: () => null, focus() { doc.activeElement = this; },
  });
  const first = item(), disabled = item(true), last = item();
  const element = { ownerDocument: doc, querySelectorAll: () => [first, disabled, last] };
  assert.deepEqual(menuItems(element), [first, last]);
  let closed = 0;
  function press(key) {
    const event = { key, stopped: false, prevented: false,
      stopPropagation() { this.stopped = true; }, preventDefault() { this.prevented = true; } };
    navigateMenu(event, element, () => closed++);
    assert.equal(event.stopped, true);
    return event;
  }
  press("ArrowDown");
  assert.equal(doc.activeElement, first);
  press("ArrowUp");
  assert.equal(doc.activeElement, last);
  press("Home");
  assert.equal(doc.activeElement, first);
  press("End");
  assert.equal(doc.activeElement, last);
  assert.equal(press("Escape").prevented, true);
  assert.equal(closed, 1);
  assert.equal(press("Tab").prevented, false);
  assert.equal(closed, 2);
});

test("empty menus still dismiss safely", () => {
  const element = { ownerDocument: { activeElement: null }, querySelectorAll: () => [] };
  assert.doesNotThrow(() => navigateMenu({ key: "ArrowDown", preventDefault() {}, stopPropagation() {} }, element, () => {}));
});
