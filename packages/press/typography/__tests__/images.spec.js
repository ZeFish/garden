import { describe, it, expect } from "vitest";
import { Press } from "../../press.js";

describe("Obsidian Images Plugin", () => {
  it("should convert image embeds to img tags", async () => {
    const press = new Press("![[photo.jpg]]");
    await press.parse();
    expect(press.html).toContain('<img src="photo.jpg" alt="photo.jpg">');
  });

  it("should support image alt text with pipe syntax", async () => {
    const press = new Press("![[photo.png|A sunset over mountains]]");
    await press.parse();
    expect(press.html).toContain('<img src="photo.png" alt="A sunset over mountains">');
  });

  it("should NOT convert non-image note embeds to img tags", async () => {
    const press = new Press("![[Avertissement]]");
    await press.parse();
    expect(press.html).not.toContain("<img");
  });

  it("should NOT convert note embeds with sections to img tags", async () => {
    const press = new Press("![[Avertissement#Ethics]]");
    await press.parse();
    expect(press.html).not.toContain("<img");
  });
});
