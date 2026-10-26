/**
 * @stnd/workshop — public API.
 *
 * To drive the panel from your own code, send commands; there is no instance to hold:
 *
 *   import { sendCommand, COMMANDS } from "@stnd/workshop";
 *   sendCommand(COMMANDS.toggle);
 */
export { COMMAND_EVENT, STATE_EVENT, COMMANDS, sendCommand, currentState, onState } from "./protocol.js";
