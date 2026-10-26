import { afterEach } from "vitest";

// Node 25+ defines its own `localStorage` global (empty unless started with a storage file),
// which shadows happy-dom's. Use a plain in-memory Storage for both.
class MemoryStorage {
  #data = new Map();
  get length() {
    return this.#data.size;
  }
  key(i) {
    return [...this.#data.keys()][i] ?? null;
  }
  getItem(k) {
    return this.#data.has(k) ? this.#data.get(k) : null;
  }
  setItem(k, v) {
    this.#data.set(String(k), String(v));
  }
  removeItem(k) {
    this.#data.delete(k);
  }
  clear() {
    this.#data.clear();
  }
}
for (const name of ["localStorage", "sessionStorage"]) {
  Object.defineProperty(globalThis, name, { value: new MemoryStorage(), configurable: true, writable: true });
}

// happy-dom has no layout, no media queries and no canvas: stub what the panel asks for.
window.matchMedia ??= (query) => ({
  matches: false,
  media: query,
  addEventListener() {},
  removeEventListener() {},
});
HTMLCanvasElement.prototype.getContext = () => null;

// Svelte transitions drive the Web Animations API, which happy-dom lacks: a stand-in that
// "finishes" immediately, so outros complete and elements leave the DOM.
Element.prototype.animate = function animate() {
  let onfinish = null;
  return {
    currentTime: 0,
    finished: Promise.resolve(),
    cancel() {},
    finish() {},
    pause() {},
    play() {},
    reverse() {},
    get onfinish() {
      return onfinish;
    },
    set onfinish(fn) {
      onfinish = fn;
      queueMicrotask(() => fn?.());
    },
  };
};
window.toast = () => {};

afterEach(() => {
  document.documentElement.removeAttribute("style");
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("data-workshop-state");
  document.documentElement.removeAttribute("data-workshop-scheme");
  document.documentElement.className = "";
  document.body.innerHTML = "";
  sessionStorage.clear();
  localStorage.clear();
  delete window.__stndWorkshopClaimed;
});
