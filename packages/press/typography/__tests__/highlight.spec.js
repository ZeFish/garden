import { describe, it, expect } from "vitest";
import { Press } from "../../press.js";

describe("Obsidian Highlight Syntax Plugin", () => {
  it("should wrap ==text== in <mark> tags", async () => {
    const press = new Press("This is ==highlighted== text");
    await press.parse();
    expect(press.html.trim()).toBe("<p>This is\u00A0<mark>highlighted</mark> text</p>");
  });

  it("should support multiple highlights on a single line", async () => {
    const press = new Press("==one== and ==two== or ==three==");
    await press.parse();
    expect(press.html.trim()).toBe(
      "<p><mark>one</mark> and\u00A0<mark>two</mark> or\u00A0<mark>three</mark></p>"
    );
  });

  it("should support highlights spanning multiple words", async () => {
    const press = new Press("This is ==a long highlighted segment== here");
    await press.parse();
    expect(press.html.trim()).toBe(
      "<p>This is\u00A0<mark>a\u00A0long highlighted segment</mark> here</p>"
    );
  });

  it("should support nested formatting inside highlights", async () => {
    const press = new Press("This is ==**bold** highlight== text");
    await press.parse();
    expect(press.html.trim()).toBe(
      "<p>This is\u00A0<mark><strong>bold</strong> highlight</mark> text</p>"
    );
  });

  it("should support highlights inside other formatting", async () => {
    const press = new Press("This is **==bold highlight==** text");
    await press.parse();
    expect(press.html.trim()).toBe(
      "<p>This is\u00A0<strong><mark>bold highlight</mark></strong> text</p>"
    );
  });

  it("should NOT parse ==highlight== inside code spans", async () => {
    const press = new Press("This is `==not highlighted==` code");
    await press.parse();
    expect(press.html.trim()).toContain("<code>==not highlighted==</code>");
  });

  it("should ignore unbalanced or empty highlights", async () => {
    const press = new Press("This is ==unbalanced highlight");
    await press.parse();
    expect(press.html.trim()).toBe("<p>This is\u00A0==unbalanced highlight</p>");
  });
});
