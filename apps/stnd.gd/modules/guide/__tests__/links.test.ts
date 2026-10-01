import { describe, it, expect } from "vitest";
import { Press } from "@stnd/press";
import { getGuidePages } from "../pages";

// Every `/guide/...` link and every `#anchor` in the guide must resolve to a
// real page and a real heading/anchor id. Run against Press's own output, so a
// renamed page or heading fails here instead of becoming a dead link online.
describe("Guide links", () => {
  it("every internal link and anchor resolves", async () => {
    const pages = getGuidePages();
    const ids = new Map<string, Set<string>>();
    for (const page of pages) {
      const press = new Press(page.content);
      await press.parse();
      ids.set(page.slug, new Set([...press.html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
    }

    const problems: string[] = [];
    for (const page of pages) {
      const body = page.content.replace(/```[\s\S]*?```/g, "");
      for (const m of body.matchAll(/\]\((\/guide\/[^)\s]+|#[^)\s]+)\)/g)) {
        const url = m[1];
        let target = page.slug;
        let anchor = "";
        if (url.startsWith("#")) anchor = url.slice(1);
        else [target, anchor = ""] = url.slice("/guide/".length).split("#");

        if (!ids.has(target)) problems.push(`${page.slug}: no such page ${url}`);
        else if (anchor && !ids.get(target)!.has(anchor)) problems.push(`${page.slug}: no such anchor ${url}`);
      }
    }
    expect(problems).toEqual([]);
  });

  it("gives every page a unique permalink and an explicit order", () => {
    const pages = getGuidePages();
    expect(new Set(pages.map((p) => p.slug)).size).toBe(pages.length);
    for (const page of pages) {
      expect(Number.isFinite(Number(page.frontmatter?.order)), `${page.slug} needs order:`).toBe(true);
    }
  });
});
