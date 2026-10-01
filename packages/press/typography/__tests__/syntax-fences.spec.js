import { describe, it, expect } from "vitest";
import { Press } from "../../press.js";
import { findUnprocessedPatterns } from "../syntax.js";

const render = async (md) => {
  const press = new Press(md);
  await press.parse();
  return press.html;
};

describe("::syntax inside fenced code", () => {
  it("shows the source verbatim instead of turning it into a block", async () => {
    const html = await render("```markdown\n::callout Tip\nBe kind\n::end\n```");
    expect(html).toContain("::callout Tip");
    expect(html).toContain("::end");
    expect(html).not.toContain('class="callout"');
    expect(html).not.toContain("callout-title");
  });

  it("still processes the same syntax outside a fence", async () => {
    const html = await render("```markdown\n::callout Tip\nx\n::end\n```\n\n::callout Real\nLive\n::end");
    expect(html).toContain('data-callout="real"');
    expect(html).not.toContain('data-callout="tip"');
  });

  it("handles ~~~ fences and longer backtick fences", async () => {
    const html = await render("~~~\n::hero\n~~~\n\n````md\n::hero\n````");
    expect(html.match(/::hero/g)).toHaveLength(2);
    expect(html).not.toContain('class="hero"');
  });

  it("does not warn about ::patterns that only appear in a fence", () => {
    expect(findUnprocessedPatterns("```md\n::callout x\n::end\n```")).toEqual([]);
    expect(findUnprocessedPatterns("::nonsense\n")).toEqual(["nonsense"]);
  });
});

describe("```example fences: source + live result", () => {
  const md = "Some intro.\n\n```example\n::callout Heads up\nLook at this.\n::end\n```\n\nAfter.";

  it("shows the source as written, then a Live result", async () => {
    const html = await render(md);
    const source = html.indexOf("::callout Heads up");
    const live = html.indexOf("<strong>Live</strong>");
    const result = html.indexOf('data-callout="heads up"');
    expect(source).toBeGreaterThan(-1);
    expect(live).toBeGreaterThan(source);
    expect(result).toBeGreaterThan(live);
    expect(html).toContain('<div class="stnd-doc-live">');
  });

  it("keeps surrounding prose in order", async () => {
    const html = await render(md);
    expect(html.indexOf("Some intro.")).toBeLessThan(html.indexOf("::callout Heads up"));
    expect(html.indexOf("After.")).toBeGreaterThan(html.indexOf("Look at this."));
  });

  it("copes with several blocks and nested ::end inside one example", async () => {
    const html = await render(
      "```example\n::callout One\na\n::end\n\n::callout Two\nb\n::end\n```",
    );
    expect(html.match(/data-callout="one"/g)).toHaveLength(1);
    expect(html.match(/data-callout="two"/g)).toHaveLength(1);
    expect(html.match(/::callout (One|Two)/g)).toHaveLength(2);
  });

  it("works on a page whose example uses no ::pattern at all", async () => {
    const html = await render("Intro\n\n```example\n**Bold** and _italic_\n\n- one\n- two\n```");
    expect(html).toContain("<strong>Live</strong>");
    expect(html).toContain('<div class="stnd-doc-live">');
    expect(html).toContain("<strong>Bold</strong>");
    expect(html).toContain("<li>one</li>");
  });

  it("leaves ordinary fences alone", async () => {
    const html = await render("```js\nconst a = 1;\n```");
    expect(html).not.toContain("stnd-doc-live");
    expect(html).toContain("language-js");
  });
});

describe("stripLiveExamples", () => {
  it("drops the live stage, including nested divs, and keeps the rest", async () => {
    const { stripLiveExamples } = await import("../../helpers.js");
    const html = await render(
      "## Real\n\n```example\n::callout Tip\n## Demo heading\n::end\n```\n\n## After",
    );
    const stripped = stripLiveExamples(html);
    const demoHeading = /<h2[^>]*>Demo heading/;
    expect(html).toMatch(demoHeading);
    expect(stripped).not.toMatch(demoHeading);
    expect(stripped).not.toContain("stnd-doc-live");
    expect(stripped).toContain("Real");
    expect(stripped).toContain("After");
    expect(stripLiveExamples("<p>plain</p>")).toBe("<p>plain</p>");
  });
});
