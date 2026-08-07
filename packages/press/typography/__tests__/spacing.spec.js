/**
 * Unit tests for the spacing typography plugin.
 *
 * The rule that matters most: a space the author typed before `?`, `:`, `!`
 * must never be the place where the line turns. That is the bug that left
 * `? La vue` stranded at the start of a line on standard.garden.
 */

import { describe, it, expect } from "vitest";
import { transform } from "../spacing.js";
import { transform as orphans } from "../orphans.js";

const NBSP = " ";

describe("Spacing Plugin", () => {
  describe("Hardening — runs whatever the locale", () => {
    const en = { locale: "en" };

    it("makes the space before a question mark non-breaking", () => {
      const html = "<p>des célèbres cascades de la Sainte-Marguerite ?</p>";
      expect(transform(html, en)).toContain(`Sainte-Marguerite${NBSP}?`);
    });

    it("makes the space before a colon non-breaking", () => {
      const html = "<p>les autres voies semblent moins invitantes : La Souris</p>";
      expect(transform(html, en)).toContain(`invitantes${NBSP}:`);
    });

    it("handles ! and ; the same way", () => {
      const result = transform("<p>plus beau ! et donc ; voilà</p>", en);
      expect(result).toContain(`beau${NBSP}!`);
      expect(result).toContain(`donc${NBSP};`);
    });

    it("collapses a run of spaces into a single nbsp", () => {
      expect(transform("<p>oui   ?</p>", en)).toContain(`oui${NBSP}?`);
    });

    it("upgrades a breaking thin space to a non-breaking one", () => {
      expect(transform("<p>oui ?</p>", en)).toContain(`oui${NBSP}?`);
    });

    it("binds guillemets to their content", () => {
      const result = transform("<p>il a dit « bonjour » hier</p>", en);
      expect(result).toContain(`«${NBSP}bonjour${NBSP}»`);
    });

    it("binds an em dash to the word before it, not after", () => {
      const result = transform("<p>le froid — vraiment — mordait</p>", en);
      expect(result).toContain(`froid${NBSP}— vraiment${NBSP}— mordait`);
    });

    it("hardens the space before a percent sign", () => {
      expect(transform("<p>déjà 50 %</p>", en)).toContain(`50${NBSP}%`);
    });
  });

  describe("Hardening — what it must not touch", () => {
    const en = { locale: "en" };

    it("leaves ordinary English punctuation alone", () => {
      const html = "<p>Here it is: nothing changed; really!</p>";
      expect(transform(html, en)).toBe(html);
    });

    it("leaves times and URLs alone", () => {
      const html = '<p>at 12:30 see <a href="https://x.dev">https://x.dev</a></p>';
      expect(transform(html, en)).toBe(html);
    });

    it("never reaches inside code", () => {
      const html = "<pre><code>if (a) { b ? c : d }</code></pre>";
      expect(transform(html, en)).toBe(html);
    });

    it("never touches HTML attributes", () => {
      const html = '<p><a href="/x" title="a b">go</a> ?</p>';
      const result = transform(html, en);
      expect(result).toContain('<a href="/x" title="a b">');
      expect(result).toContain(`go</a>${NBSP}?`);
    });
  });

  describe("Insertion — French only", () => {
    const fr = { locale: "fr" };

    it("adds the missing space before a question mark", () => {
      expect(transform("<p>qui a grimpé ça?</p>", fr)).toContain(`ça${NBSP}?`);
    });

    it("keeps a run of marks together", () => {
      expect(transform("<p>quoi?!</p>", fr)).toContain(`quoi${NBSP}?!`);
    });

    it("adds a space before a colon that ends a segment", () => {
      expect(transform("<p>deux cordées: nous</p>", fr)).toContain(
        `cordées${NBSP}:`,
      );
    });

    it("does not break 12:30, https:// or key:value", () => {
      const html = "<p>départ 12:30 via https://x.dev avec key:value</p>";
      expect(transform(html, fr)).toBe(html);
    });

    it("does not insert anything in English", () => {
      const html = "<p>who did that?</p>";
      expect(transform(html, { locale: "en" })).toBe(html);
    });
  });

  describe("Spacing + orphans, the real pipeline order", () => {
    it("keeps the punctuation with the word before, breakable after", () => {
      const html = "<p>de la Sainte-Marguerite ? La vue de L’Escalier</p>";
      const result = orphans(transform(html, { locale: "en" }), {
        locale: "en",
      });

      // The mark rides with the word it closes…
      expect(result).toContain(`Sainte-Marguerite${NBSP}?`);
      // …and the line is still allowed to turn right after it.
      expect(result).toContain("? La");
      expect(result).not.toContain(`?${NBSP}La`);
    });

    it("still binds real short words forward", () => {
      const result = orphans(transform("<p>This is a test</p>", { locale: "en" }), {
        locale: "en",
      });
      expect(result).toContain(`a${NBSP}test`);
    });
  });
});
