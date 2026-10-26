/**
 * The Workshop's launcher — the only part that is always loaded (~1 KB).
 *
 * It owns the global entry points (the `]` key, Shift+Cmd/Ctrl+D, any
 * `[data-workshop-toggle]` button, the hold-to-compare key `[`, and the workshop:command event) and loads the
 * panel itself — Svelte, the component, its styles — the first time one of them fires.
 * A panel left open on the previous page is restored straight away.
 */
import { COMMAND_EVENT, COMMANDS, sendCommand } from "./protocol.js";
import { wasPanelOpen } from "./lib/store.js";

let loading = null;
const waiting = []; // commands received while the panel was loading, replayed in order

function load() {
  loading ??= Promise.all([import("svelte"), import("./Workshop.svelte")]).then(
    ([{ mount }, { default: Workshop }]) => {
      const host = document.createElement("div");
      host.id = "stnd-workshop-host";
      document.body.append(host);
      mount(Workshop, { target: host });
      // Let the panel register its command listener, then hand over what was asked.
      requestAnimationFrame(() => waiting.splice(0).forEach(sendCommand));
    },
  );
  return loading;
}

function typing() {
  const el = document.activeElement;
  return !!el && (["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName) || el.isContentEditable);
}

if (typeof window !== "undefined" && !window.__stndWorkshopLauncher) {
  window.__stndWorkshopLauncher = true;

  // A command arrives before the panel exists: load it, then replay.
  window.addEventListener(COMMAND_EVENT, (event) => {
    if (loading) return;
    waiting.push(event.detail.command);
    load();
  });

  document.addEventListener("keydown", (event) => {
    const mod = navigator.platform.includes("Mac") ? event.metaKey : event.ctrlKey;
    if (!typing() && !event.metaKey && !event.ctrlKey && !event.altKey && event.key === "]") {
      event.preventDefault();
      sendCommand(COMMANDS.cycle);
    } else if (mod && event.shiftKey && event.key.toLowerCase() === "d") {
      event.preventDefault();
      sendCommand(COMMANDS.toggleDebug);
    }
  });

  // Hold [ to see the page without your changes; let go to get them back.
  let comparing = false; // only end what this key started: a stray keyup must not load the panel
  document.addEventListener("keydown", (event) => {
    if (event.key === "[" && !event.repeat && !event.metaKey && !event.ctrlKey && !event.altKey && !typing()) {
      comparing = true;
      sendCommand(COMMANDS.compareStart);
    }
  });
  document.addEventListener("keyup", (event) => {
    if (event.key === "[" && comparing) {
      comparing = false;
      sendCommand(COMMANDS.compareEnd);
    }
  });

  document.addEventListener("click", (event) => {
    if (event.target.closest?.("[data-workshop-toggle]")) {
      event.preventDefault();
      sendCommand(COMMANDS.toggle);
    }
  });

  // Restore a panel left open on the previous page.
  if (wasPanelOpen()) load();
}
