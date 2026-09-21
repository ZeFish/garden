import { describe, it, expect } from "vitest";
import { Press } from "../../press.js";

describe("Typography Connections Plugin", () => {
  it("should inject mycelial connection links targeting phrases", async () => {
    const text = "Le jardin cultive la pensée et la sérénité.";
    const connections = [
      {
        phrase: "la pensée",
        target_slug: "pensee",
        target_title: "La Pensée",
        target_username: "francis",
      },
    ];

    const press = new Press(text, { connections });
    await press.parse();

    expect(press.html).toContain('class="mycelial-link mycelial-graft"');
    expect(press.html).toContain('title="Connected note: \'La Pensée\'"');
    expect(press.html).toContain('href="https://standard.garden/@francis/pensee"');
    expect(press.html.replace(/\u00A0/g, " ")).toContain("la pensée");
  });

  it("should pick the last occurrence when a phrase appears multiple times", async () => {
    const text = "La boucle de rétroaction est essentielle. Une autre boucle est présente.";
    const connections = [
      {
        phrase: "boucle",
        target_slug: "boucle",
        target_title: "Boucle",
      },
    ];

    const press = new Press(text, { connections });
    await press.parse();

    // First "boucle" should remain plain text, second "boucle" should be linked
    const matches = [...press.html.matchAll(/<a[^>]*class="mycelial-link[^>]*>boucle<\/a>/g)];
    expect(matches.length).toBe(1);
    expect(press.html.replace(/\u00A0/g, " ")).toContain("La boucle de rétroaction");
  });

  it("should support legacy options.grafts transparently", async () => {
    const text = "Un lien organique vers une note.";
    const grafts = [
      {
        phrase: "lien organique",
        target_slug: "lien-organique",
        target_title: "Lien Organique",
      },
    ];

    const press = new Press(text, { grafts });
    await press.parse();

    expect(press.html).toContain('class="mycelial-link mycelial-graft"');
    expect(press.html).toContain('title="Connected note: \'Lien Organique\'"');
    expect(press.html).toContain("lien organique</a>");
  });
});
