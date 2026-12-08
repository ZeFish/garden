import { test } from "node:test";
import assert from "node:assert/strict";
import { collectProviders, absoluteUrl } from "./contract.js";
import { createDispatcher } from "../mcp/protocol.js";
import { buildLlmsTxt, sectionsFromProviders } from "../llms/format.js";

// One declaration, as a module would register it on stnd:agents:register.
const declared = [
  {
    section: "Docs",
    resources: [
      { title: "Intro", url: "/intro", description: "Start here", read: () => "# Intro" },
      { title: "Remote", url: "https://other.dev/x" },
    ],
    tools: [{ name: "search", description: "Search the docs", call: ({ q }) => `hits for ${q}` }],
  },
  [{ section: "AI access", order: -10, resources: [{ title: "MCP endpoint", url: "/api/mcp" }] }, null],
];

const providers = collectProviders(declared, "https://site.dev");

test("collectProviders flattens, orders, and makes urls and uris absolute", () => {
  assert.deepEqual(providers.map((p) => p.section), ["AI access", "Docs"]);
  const intro = providers[1].resources[0];
  assert.equal(intro.url, "https://site.dev/intro");
  assert.equal(intro.uri, "https://site.dev/intro");
  assert.equal(providers[1].resources[1].url, "https://other.dev/x");
});

test("the same declaration feeds MCP: readable resources and tools only", async () => {
  const mcp = createDispatcher({ providers, serverInfo: { name: "site", version: "1" } });
  assert.equal(mcp.resourceCount, 1); // only Intro has `read`
  assert.equal(mcp.toolCount, 1);
  const read = await mcp.handle({ id: 1, method: "resources/read", params: { uri: "https://site.dev/intro" } });
  assert.equal(read.result.contents[0].text, "# Intro");
  const list = await mcp.handle({ id: 2, method: "resources/list" });
  assert.equal(list.result.resources[0].name, "Intro");
});

test("the same declaration feeds llms.txt: links, then named tools", () => {
  const txt = buildLlmsTxt({ title: "Site", sections: sectionsFromProviders(providers) });
  assert.equal(
    txt,
    [
      "# Site",
      "",
      "## AI access",
      "",
      "- [MCP endpoint](https://site.dev/api/mcp)",
      "",
      "## Docs",
      "",
      "- [Intro](https://site.dev/intro): Start here",
      "- [Remote](https://other.dev/x)",
      "",
      "MCP tools:",
      "",
      "- `search`: Search the docs",
      "",
    ].join("\n"),
  );
});

test("absoluteUrl keeps absolute urls and empty values", () => {
  assert.equal(absoluteUrl("/a", "https://s.dev"), "https://s.dev/a");
  assert.equal(absoluteUrl("https://o.dev/b", "https://s.dev"), "https://o.dev/b");
  assert.equal(absoluteUrl(undefined, "https://s.dev"), undefined);
  assert.equal(absoluteUrl("/a", undefined), "/a");
});
