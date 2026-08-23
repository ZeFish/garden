import { describe, it, expect } from "vitest";
import { Press } from "../../press.js";

describe("Wikilinks in callouts", () => {
  it("should resolve wikilinks inside obsidian callouts", async () => {
    const text = `> [!important] Ce contenu est vivant.
> J'écris [[À propos de ce jardin#mon éthique de publication|avec soin]] pour chercher.`;

    const press = new Press(text, {
      validLinks: new Map([
        ["a-propos-de-ce-jardin", "/a-propos-de-ce-jardin"],
        ["a-propos-de-ce-jardin-mon-ethique-de-publication", "/a-propos-de-ce-jardin"],
      ]),
    });
    await press.parse();
    console.log("RENDERED HTML:", press.html);
  });
});
