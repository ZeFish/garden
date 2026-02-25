import { writable } from "svelte/store";
import { provide } from "@stnd/store";

/**
 * @typedef {Object} DialogOptions
 * @property {string} [title]
 * @property {string} [description]
 * @property {string} [confirmLabel]
 * @property {string} [cancelLabel]
 * @property {'neutral' | 'danger'} [intent]
 */

export const dialogState = writable({
  open: false,
  title: "",
  description: "",
  confirmLabel: "Continue",
  cancelLabel: "Cancel",
  intent: "danger",
  onconfirm: null,
  oncancel: null,
});

/**
 * Open a confirmation dialog
 * @param {DialogOptions} options
 * @returns {Promise<boolean>} Resolves true if confirmed, false if canceled
 */
export function confirm(options) {
  return new Promise((resolve) => {
    dialogState.set({
      open: true,
      title: options.title || "Are you sure?",
      description: options.description || "",
      confirmLabel: options.confirmLabel || "Continue",
      cancelLabel: options.cancelLabel || "Cancel",
      intent: options.intent || "neutral",
      onconfirm: () => {
        resolve(true);
        dialogState.update((s) => ({ ...s, open: false }));
      },
      oncancel: () => {
        resolve(false);
        dialogState.update((s) => ({ ...s, open: false }));
      },
    });
  });
}

// Register the confirm function and dialogState in the runtime store so any
// module can trigger a dialog via inject("dialog").confirm(...) or
// subscribe to inject("dialog").state.
provide("dialog", { confirm, state: dialogState });
