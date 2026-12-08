import { describe, it, expect } from "vitest";
import {
  THEME_META_KEYS,
  splitFrontmatter,
  parseSimpleYaml,
  extractThemeTokens,
  extractCssFences,
  formatTokenCssValue,
  parseThemeMarkdown,
  compileThemeNoteToObsidianCss,
} from "../theme-markdown.js";
import { mapWebSelectorsToObsidian } from "../selector-map.js";

describe("theme-markdown", () => {
  it("parses flat frontmatter tokens, metadata, lists, block scalars, and numeric IDs", () => {
    const md = `---
type: theme
theme: 2064
title: "2064"
description: Future noir typography.
fonts:
  - "@private/fonts/monolisa"
  - "@stnd/fonts/fraunces"
selector: |-
  :root[data-theme="2064"],
  [data-theme="2064"]
scss-imports: ["./macos-dynamic"]
tags: [design, noir]
created: 2026-07-01 10:00
color-light-background: "#fefdf9"
color-dark-background: "oklch(19.28% 0.0101 70.89)"
color-light-accent: var(--color-red)
ratio: 1.2
font-text: "\\"Source Serif 4\\", Georgia, serif"
font-header: EB Garamond
---

# 2064

Future noir typography.

\`\`\`css
p {
  text-align: justify;
}
\`\`\`
`;

    const parsed = parseThemeMarkdown(md);
    expect(parsed.id).toBe("2064");
    expect(parsed.label).toBe("2064");
    expect(parsed.description).toBe("Future noir typography.");
    expect(parsed.fonts).toEqual(["@private/fonts/monolisa", "@stnd/fonts/fraunces"]);
    expect(parsed.selector).toBe(':root[data-theme="2064"],\n[data-theme="2064"]');
    expect(parsed.scssImports).toEqual(["./macos-dynamic"]);
    expect(parsed.tokens).toEqual({
      "color-light-background": "#fefdf9",
      "color-dark-background": "oklch(19.28% 0.0101 70.89)",
      "color-light-accent": "var(--color-red)",
      ratio: "1.2",
      "font-text": '"Source Serif 4", Georgia, serif',
      "font-header": "EB Garamond",
    });

    for (const key of Object.keys(parsed.tokens)) {
      expect(THEME_META_KEYS.has(key)).toBe(false);
    }
  });

  it("handles parseSimpleYaml comments, quotes, nulls, and booleans without corrupting hex colors", () => {
    const yaml = `
type: theme # theme note
theme: book
publish: false
empty_key:
color-light-background: #fefdf9
single: 'it''s quoted'
double: "line\\none"
`;
    const fm = parseSimpleYaml(yaml);
    expect(fm).toEqual({
      type: "theme",
      theme: "book",
      publish: false,
      empty_key: null,
      "color-light-background": "#fefdf9",
      single: "it's quoted",
      double: "line\none",
    });
  });

  it("splits frontmatter safely with BOM, CRLF, and empty frontmatter", () => {
    expect(splitFrontmatter("\uFEFF---\r\ntype: theme\r\n---\r\nBody")).toEqual({
      rawFrontmatter: "type: theme",
      body: "Body",
    });
    expect(splitFrontmatter("---\n---\nBody")).toEqual({
      rawFrontmatter: "",
      body: "Body",
    });
  });

  it("separates css and css global fences, hoists @font-face, and strips // comments safely", () => {
    const body = `
\`\`\`css
// comment line
@font-face {
  font-family: "Test";
  src: url("https://example.com/a.woff2"), url("data:font/woff2;base64,AAA");
}

p {
  color: var(--color-foreground);
}
\`\`\`

\`\`\`css global
@media screen and (update: slow) {
  :root { --shadow: none !important; }
}
\`\`\`
`;
    const { scopedBlocks, globalBlocks } = extractCssFences(body);
    expect(scopedBlocks).toEqual(["p {\n  color: var(--color-foreground);\n}"]);
    expect(globalBlocks).toHaveLength(2);
    expect(globalBlocks[0]).toContain('@font-face');
    expect(globalBlocks[0]).toContain('https://example.com/a.woff2');
    expect(globalBlocks[0]).toContain('data:font/woff2;base64,AAA');
    expect(globalBlocks[1]).toContain('@media screen and (update: slow)');
  });

  it("formats quoted font tokens cleanly while preserving stacks and var()", () => {
    expect(formatTokenCssValue("font-header", "EB Garamond")).toBe('"EB Garamond"');
    expect(formatTokenCssValue("font-text", '"Source Serif 4", Georgia, serif')).toBe(
      '"Source Serif 4", Georgia, serif',
    );
    expect(formatTokenCssValue("font-text", "var(--font-serif)")).toBe("var(--font-serif)");
    expect(formatTokenCssValue("ratio", "1.2")).toBe("1.2");
  });

  it("compiles canonical theme notes to Obsidian CSS with selector mapping and hoisted @font-face", () => {
    const md = `---
type: theme
theme: forest
color-light-background: "#f7f3ee"
font-header: EB Garamond
---

\`\`\`css
@font-face {
  font-family: "Embellish";
  src: url("data:font/woff2;base64,XYZ");
}

h1 {
  letter-spacing: 0.1em;
}

blockquote {
  border-left: 2px solid var(--color-accent);
}
\`\`\`
`;

    const css = compileThemeNoteToObsidianCss(md, {
      mapSelectors: mapWebSelectorsToObsidian,
    });

    expect(css).toContain('body.stnd-adapter[data-stnd-theme="forest"] {');
    expect(css).toContain("  --color-light-background: #f7f3ee;");
    expect(css).toContain('  --font-header: "EB Garamond";');
    expect(css).toContain(":is(.markdown-reading-view h1, .HyperMD-header-1");
    expect(css).toContain(":is(.markdown-reading-view blockquote, .markdown-rendered blockquote, .HyperMD-quote");
    // @font-face must sit at top level, not inside body.stnd-adapter
    const fontFaceIdx = css.indexOf("@font-face");
    expect(fontFaceIdx).toBeGreaterThan(css.indexOf("blockquote"));
  });

  it("handles legacy vault theme notes already wrapped in body.stnd-adapter or [data-theme]", () => {
    const legacyNote = `---
type: theme
theme: custom
---

\`\`\`css
body.stnd-adapter[data-stnd-theme="custom"] {
  --color-light-accent: #d6202c;
  h2 { color: var(--color-accent); }
}
\`\`\`
`;
    const css = compileThemeNoteToObsidianCss(legacyNote, {
      mapSelectors: mapWebSelectorsToObsidian,
    });
    expect(css).toContain('body.stnd-adapter[data-stnd-theme="custom"] {');
    expect(css).toContain(":is(.markdown-reading-view h2, .HyperMD-header-2");
    expect(css.match(/body\.stnd-adapter\[data-stnd-theme="custom"\]/g)).toHaveLength(1);
  });

  it("excludes unknown non-token objects/booleans from extracted tokens", () => {
    const tokens = extractThemeTokens({
      type: "theme",
      theme: "demo",
      title: "Demo",
      "color-light-background": "#ffffff",
      "custom-flag": true,
      "nested-obj": { a: 1 },
      "bad_key": "nope",
      ratio: 1.25,
    });
    expect(tokens).toEqual({
      "color-light-background": "#ffffff",
      ratio: "1.25",
    });
  });
});
