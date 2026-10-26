import { test } from "vitest";
import assert from "node:assert/strict";

import { COMMAND_EVENT, STATE_EVENT, COMMANDS, sendCommand, currentState, onState } from "./protocol.js";

test("sendCommand dispatches workshop:command with the command in detail", () => {
  let seen;
  window.addEventListener(COMMAND_EVENT, (e) => (seen = e.detail));
  sendCommand(COMMANDS.toggle);
  assert.deepEqual(seen, { command: "toggle" });
});

test("currentState reads <html data-workshop-state>, dormant by default", () => {
  assert.equal(currentState(), "dormant");
  document.documentElement.dataset.workshopState = "open";
  assert.equal(currentState(), "open");
});

test("onState subscribes to workshop:state and returns an unsubscribe", () => {
  const states = [];
  const off = onState((detail) => states.push(detail.state));
  window.dispatchEvent(new CustomEvent(STATE_EVENT, { detail: { state: "open" } }));
  off();
  window.dispatchEvent(new CustomEvent(STATE_EVENT, { detail: { state: "dormant" } }));
  assert.deepEqual(states, ["open"]);
});

test("every command is unique and kebab-case", () => {
  const values = Object.values(COMMANDS);
  assert.equal(new Set(values).size, values.length);
  assert.ok(values.every((v) => /^[a-z]+(-[a-z]+)*$/.test(v)));
});
