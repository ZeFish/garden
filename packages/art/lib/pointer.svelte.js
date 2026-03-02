/**
 * Standard Art — Shared Pointer Store
 *
 * Reactive global pointer position.
 * All GenerativeArt instances read from this.
 * Coordinates are normalized 0→1 relative to viewport.
 */

let pointer = $state({ x: 0.5, y: 0.5 });
let listening = false;

export function getPointer() {
  if (!listening && typeof window !== "undefined") {
    listening = true;
    window.addEventListener("pointermove", (e) => {
      pointer.x = e.clientX / window.innerWidth;
      pointer.y = e.clientY / window.innerHeight;
    });
  }
  return pointer;
}
