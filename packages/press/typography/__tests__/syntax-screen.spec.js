import { describe, it, expect } from "vitest";
import { Press } from "../../press.js";

describe("Screen Separation and Transition Directives (T54)", () => {
  it("should transform standalone ::screen into a screen-break element", async () => {
    const text = `Premier paragraphe de la note.

::screen

Second paragraphe après la rupture.`;

    const press = new Press(text);
    await press.parse();

    expect(press.html).toContain('<hr class="stnd-screen-break" data-screen-break data-media-stop />');
    expect(press.html).toContain("Premier paragraphe");
    expect(press.html).toContain("Second paragraphe");
  });

  it("should transform standalone ::screen with a variant (e.g. full)", async () => {
    const text = `Avant rupture.

::screen full

Après rupture.`;

    const press = new Press(text);
    await press.parse();

    expect(press.html).toContain('<hr class="stnd-screen-break screen-full" data-screen-break data-media-stop />');
  });

  it("should transform block ::screen ... ::end into a screen section container", async () => {
    const text = `Introduction générale.

::screen
## Écran 1 : La Montagne

Voici le contenu de cet écran avec **gras** et un paragraphe.
::end

Suite du document.`;

    const press = new Press(text);
    await press.parse();

    expect(press.html).toContain('<section class="stnd-screen-section" data-screen-section data-media-stop>');
    expect(press.html).toContain('id="ecran-1-la-montagne"');
    expect(press.html).toContain("<strong>gras</strong>");
    expect(press.html).toContain("</section>");
  });

  it("should transform block ::screen full ... ::end with variant", async () => {
    const text = `::screen full
# Plein Écran
Texte centré
::end`;

    const press = new Press(text);
    await press.parse();

    expect(press.html).toContain('<section class="stnd-screen-section screen-full" data-screen-section data-media-stop>');
    expect(press.html).toContain('id="plein-ecran"');
    expect(press.html).toContain("Texte centré");
  });

  it("should support alias ::screen-break", async () => {
    const text = `Section 1

::screen-break

Section 2`;

    const press = new Press(text);
    await press.parse();

    expect(press.html).toContain('<hr class="stnd-screen-break" data-screen-break data-media-stop />');
  });
});
