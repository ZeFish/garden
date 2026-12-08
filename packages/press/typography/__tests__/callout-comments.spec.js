import { describe, it, expect } from "vitest";
import { Press } from "../../press.js";

describe("Callout comments & AI context stripping", () => {
  it("strips [!comment] and [!context]- callouts before rendering", async () => {
    const md = [
      "Public intro.",
      "",
      "> [!comment] Note éditoriale",
      "> À retravailler plus tard.",
      "",
      "> [!context]- Notes et logs d’époque",
      "> - [[Logs/261202|261202]]",
      ">",
      "> Repère git privé.",
      "",
      "Public outro.",
    ].join("\n");

    const press = new Press(md);
    await press.parse();

    expect(press.html).toContain("Public intro.");
    expect(press.html).toContain("Public outro.");
    expect(press.html).not.toContain("Note éditoriale");
    expect(press.html).not.toContain("À retravailler plus tard.");
    expect(press.html).not.toContain("Notes et logs d’époque");
    expect(press.html).not.toContain("Repère git privé.");
  });
});
