import { describe, it, expect } from "vitest";
import { Press } from "../../press.js";

const render = async (md, options) => {
  const press = new Press(md, options);
  await press.parse();
  return press.html;
};

const stamp = {
  type: "inline",
  priority: 40,
  handler: (match) =>
    match.context.preserve(`<div class="stamp" data-text="${match.value}"></div>`, true),
};

describe("app-declared ::patterns", () => {
  it("renders a pattern passed through the `patterns` option", async () => {
    const html = await render("::stamp hello", { patterns: { stamp } });
    expect(html).toContain('class="stamp"');
    expect(html).toContain('data-text="hello"');
  });

  it("leaves the pattern alone when none is declared", async () => {
    const html = await render("::stamp hello");
    expect(html).not.toContain('class="stamp"');
  });

  it("does not leak a pattern from one Press instance to the next", async () => {
    await render("::stamp one", { patterns: { stamp } });
    const html = await render("::stamp two");
    expect(html).not.toContain('class="stamp"');
  });

  it("lets an app override a built-in of the same name", async () => {
    const html = await render("::note hi", {
      patterns: {
        note: { type: "inline", handler: () => "<aside>custom</aside>" },
      },
    });
    expect(html).toContain("<aside>custom</aside>");
  });

  it("ignores a declaration with no handler", async () => {
    const html = await render("::stamp hello", { patterns: { stamp: { type: "inline" } } });
    expect(html).not.toContain('class="stamp"');
  });
});
