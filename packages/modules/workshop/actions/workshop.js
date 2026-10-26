import { sendCommand, COMMANDS } from "@stnd/workshop/protocol";

/**
 * Design Workshop launcher action
 *
 * Exposes `::workshop` in the command palette: open the Workshop and keep it pinned.
 */
export default [
  {
    trigger: "::workshop",
    meta: {
      title: "Design Workshop",
      desc: "Design inspector, CSS tokens, and themes",
      icon: "workshop",
    },
    action: () => {
      sendCommand(COMMANDS.open);
      sendCommand(COMMANDS.pin);
    },
  },
];
