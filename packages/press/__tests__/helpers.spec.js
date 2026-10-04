import { describe, it, expect } from "vitest";
import { extractTitleFromContent } from "../helpers.js";

describe("extractTitleFromContent", () => {
  it("extracts title from frontmatter", () => {
    const md = "---\ntitle: My Frontmatter Title\n---\n# Ignored Heading\n";
    expect(extractTitleFromContent(md)).toBe("My Frontmatter Title");
  });

  it("extracts title from first heading when frontmatter has no title", () => {
    const md = "---\npublish: true\n---\n# My Heading\nSome text\n";
    expect(extractTitleFromContent(md)).toBe("My Heading");
  });

  it("extracts title from first text line if no heading", () => {
    const md = "Hello world\nSecond line\n";
    expect(extractTitleFromContent(md)).toBe("Hello world");
  });

  it("ignores markdown image embeds and wikilinks when finding title", () => {
    const md = "![](https://cdn.example.com/photo.jpg)\n\nCaption text\n";
    expect(extractTitleFromContent(md)).toBe("Caption text");

    const mdWikilink = "![[DSCF1234.jpg]]\n\nReal title here\n";
    expect(extractTitleFromContent(mdWikilink)).toBe("Real title here");
  });

  it("returns null if only image embeds and rules are present", () => {
    const md = "---\npublish: true\n---\n\n![](https://cdn.example.com/photo.jpg)\n\n---\n";
    expect(extractTitleFromContent(md)).toBe(null);
  });
});
