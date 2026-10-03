/**
 * The `::excerpt` marker used to be silently erased by the generic
 * `::directive` stripper that runs right after it — `excerpt` has the exact
 * same shape as `hero`, `feature`, etc. Detection ran on already-stripped
 * text, always found nothing, and fell back to first-paragraph-only.
 */

import { describe, it, expect } from "vitest";
import { createExcerpt } from "../excerpt.js";

describe("createExcerpt", () => {
  it("joins every paragraph before an explicit ::excerpt marker", () => {
    const body = `First paragraph.

Second paragraph.

Third paragraph.

::excerpt

Text after the marker, never included.`;
    expect(createExcerpt(body)).toBe(
      "First paragraph. Second paragraph. Third paragraph.",
    );
  });

  it("still strips a ::directive block that appears before the marker", () => {
    const body = `::hero
Featured title
::end

First paragraph.

Second paragraph.

::excerpt

Ignored.`;
    expect(createExcerpt(body)).toBe("First paragraph. Second paragraph.");
  });

  it("falls back to the first paragraph when there is no marker", () => {
    const body = `Only this paragraph counts.

This one does not.`;
    expect(createExcerpt(body)).toBe("Only this paragraph counts.");
  });

  it("accepts the marker inside a blockquote and with trailing text", () => {
    expect(createExcerpt("Kept.\n\n> ::excerpt\n\nDropped.")).toBe("Kept.");
    expect(createExcerpt("Kept.\n\n::excerpt ignored trailer\n\nDropped.")).toBe(
      "Kept.",
    );
  });
});

describe("createExcerpt: frontmatter with --- inside a value", () => {
  it("does not stop at a --- in the middle of a line (cover: 230110---name.jpg)", () => {
    const note = [
      "---",
      "title: Empire Body Art",
      "cover: 230110---Empire-Body-Art7959.jpg",
      "publish: true",
      "---",
      "",
      "Une vraie phrase.",
    ].join("\n");
    expect(createExcerpt(note)).toBe("Une vraie phrase.");
  });
  it("still strips a frontmatter that starts after a BOM and uses CRLF", () => {
    const note = "\uFEFF---\r\ntitle: A\r\n---\r\n\r\nBody text.";
    expect(createExcerpt(note)).toBe("Body text.");
  });
});

