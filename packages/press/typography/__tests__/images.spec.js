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

  it("should support layout modifiers like full-bleed", async () => {
    const press = new Press("![[photo.jpg|full-bleed]]");
    await press.parse();
    expect(press.html).toContain('class="full-bleed"');
    expect(press.html).toContain('src="photo.jpg"');
    expect(press.html).toContain('alt="photo.jpg"');
  });

  it("should support combined alt text and layout modifier", async () => {
    const press = new Press("![[photo.jpg|A mountain peak|full-bleed]]");
    await press.parse();
    expect(press.html).toContain('class="full-bleed"');
    expect(press.html).toContain('alt="A mountain peak"');
  });

  it("should support wide and breakout modifiers", async () => {
    const widePress = new Press("![[photo.jpg|wide]]");
    await widePress.parse();
    expect(widePress.html).toContain('class="wide"');

    const breakoutPress = new Press("![[photo.jpg|breakout]]");
    await breakoutPress.parse();
    expect(breakoutPress.html).toContain('class="breakout"');
  });

  it("should support standard markdown images with layout modifiers", async () => {
    const press = new Press("![Mountain landscape|full-bleed](mountain.jpg)");
    await press.parse();
    expect(press.html).toContain('class="full-bleed"');
    expect(press.html).toContain('alt="Mountain landscape"');
    expect(press.html).toContain('src="mountain.jpg"');
  });
});
