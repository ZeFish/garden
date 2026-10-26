/**
 * The Workshop's public protocol — how anything talks to it without importing it.
 *
 * The Workshop is a heavy, lazily loaded panel, so callers never hold a reference to it:
 * they send a COMMAND event and listen for STATE events. The launcher (launcher.js) loads
 * the panel on the first command; the panel (Workshop.svelte) executes commands and
 * announces its state. The current state is also readable at any time from
 * `<html data-workshop-state="open|dormant">`.
 */

export const COMMAND_EVENT = "workshop:command";
export const STATE_EVENT = "workshop:state";

/** Every command the panel understands. */
export const COMMANDS = Object.freeze({
  open: "open", // slide the panel out
  close: "close", // collapse it
  toggle: "toggle", // open (pinned) or close
  pin: "pin", // keep it open
  unpin: "unpin", // back to hover-peek
  cycle: "cycle", // the `]` key: open+pin -> pin -> close
  toggleDebug: "toggle-debug", // the layout debug overlay
  compareStart: "compare-start", // show the page as it was, without the Workshop's changes
  compareEnd: "compare-end", // back to the edited page
});

/** Ask the Workshop to do something (loading it first if needed). */
export function sendCommand(command) {
  window.dispatchEvent(new CustomEvent(COMMAND_EVENT, { detail: { command } }));
}

/** The panel's current state, "open" or "dormant". */
export function currentState() {
  return document.documentElement.dataset.workshopState ?? "dormant";
}

/** Subscribe to state changes; returns the unsubscribe function. */
export function onState(handler) {
  const listener = (event) => handler(event.detail);
  window.addEventListener(STATE_EVENT, listener);
  return () => window.removeEventListener(STATE_EVENT, listener);
}
