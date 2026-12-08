import { test } from "node:test";
import assert from "node:assert/strict";
import { createDispatcher, mergeProviders } from "./protocol.js";

const notes = {
  resources: [{ uri: "site://notes", name: "Notes", read: () => [{ title: "Hello" }] }],
  tools: [
    {
      name: "search",
      description: "Search notes",
      inputSchema: { type: "object", properties: { q: { type: "string" } } },
      call: ({ q }) => `found ${q}`,
    },
    { name: "boom", description: "Throws", call: () => { throw new Error("nope"); } },
  ],
};

const dispatcher = createDispatcher({ providers: [[notes]], serverInfo: { name: "my-site", version: "1.0.0" } });
const call = (method, params, id = 1) => dispatcher.handle({ jsonrpc: "2.0", id, method, params });

test("initialize reports the site's identity, not the framework's", async () => {
  const res = await call("initialize");
  assert.deepEqual(res.result.serverInfo, { name: "my-site", version: "1.0.0" });
});

test("lists and reads resources from registered providers", async () => {
  const list = await call("resources/list");
  assert.deepEqual(list.result.resources, [
    { uri: "site://notes", name: "Notes", description: undefined, mimeType: "application/json" },
  ]);
  const read = await call("resources/read", { uri: "site://notes" });
  assert.deepEqual(JSON.parse(read.result.contents[0].text), [{ title: "Hello" }]);
  const missing = await call("resources/read", { uri: "site://nope" });
  assert.equal(missing.error.code, -32602);
});

test("lists and calls tools; a string result is sent as-is", async () => {
  const list = await call("tools/list");
  assert.deepEqual(list.result.tools.map((t) => t.name), ["search", "boom"]);
  assert.deepEqual(list.result.tools[1].inputSchema, { type: "object", properties: {} });
  const res = await call("tools/call", { name: "search", arguments: { q: "cats" } });
  assert.equal(res.result.content[0].text, "found cats");
});

test("a throwing tool returns isError, an unknown tool or method an error", async () => {
  const boom = await call("tools/call", { name: "boom" });
  assert.equal(boom.result.isError, true);
  assert.equal(boom.result.content[0].text, "nope");
  assert.equal((await call("tools/call", { name: "ghost" })).error.code, -32601);
  assert.equal((await call("does/not/exist")).error.code, -32601);
});

test("batches are answered in order", async () => {
  const res = await dispatcher.handle([
    { jsonrpc: "2.0", id: 1, method: "ping" },
    { jsonrpc: "2.0", id: 2, method: "tools/list" },
  ]);
  assert.deepEqual(res.map((r) => r.id), [1, 2]);
});

test("two providers claiming the same tool fail loud", () => {
  assert.throws(() => mergeProviders([notes, notes]), /registered twice/);
});
