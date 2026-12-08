import { test } from "node:test";
import assert from "node:assert/strict";
import { buildLlmsTxt, sectionsFromProviders } from "./format.js";

test("follows the llms.txt shape: H1, blockquote, details, H2 link lists", () => {
  const txt = buildLlmsTxt({
    title: "My Site",
    summary: "A site\nabout things.",
    details: "Line one.\n\nLine two.",
    sections: [{ title: "Docs", text: "The docs.", links: [{ title: "Intro", url: "https://s.dev/intro", description: "Start" }] }],
  });
  assert.equal(
    txt,
    ["# My Site", "", "> A site about things.", "", "Line one.\n\nLine two.", "", "## Docs", "", "The docs.", "", "- [Intro](https://s.dev/intro): Start", ""].join("\n"),
  );
});

test("a site with nothing declared still answers with its title", () => {
  assert.equal(buildLlmsTxt({ title: "Empty" }), "# Empty\n");
});

test("providers sharing a section merge; empty ones and url-less resources drop", () => {
  const sections = sectionsFromProviders([
    { section: "Docs", resources: [{ title: "A", url: "https://s.dev/a" }] },
    { section: "Hidden", resources: [{ title: "No url", read: () => "x" }] },
    { section: "Docs", text: "late text", resources: [{ title: "B", url: "https://s.dev/b" }] },
    { resources: [{ title: "C", url: "https://s.dev/c" }] },
  ]);
  assert.deepEqual(sections.map((s) => [s.title, s.links.map((l) => l.title)]), [
    ["Docs", ["A", "B"]],
    ["Resources", ["C"]],
  ]);
  assert.equal(sections[0].text, "late text");
});
