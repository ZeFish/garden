"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { markdownToSpeechParagraphs } = require("./parser.js");

describe("markdownToSpeechParagraphs", () => {
  it("strips YAML frontmatter, code blocks, and formatting marks", () => {
    const input = `---
title: Ma note
publish: false
---
# Mon titre

Voici un ==passage important== avec un [[Lien|alias lisible]] et [[Autre Note]].

\`\`\`js
console.log("ignore me");
\`\`\`

> [!quote] Le fil rouge
> C'est une citation avec [un lien](https://example.com) dedans.
`;

    const paragraphs = markdownToSpeechParagraphs(input);
    assert.deepEqual(paragraphs, [
      "Mon titre.",
      "Voici un passage important avec un alias lisible et Autre Note.",
      "Le fil rouge. C'est une citation avec un lien dedans.",
    ]);
  });

  it("removes Obsidian comments, images, and horizontal rules", () => {
    const input = `Paragraphe un.

%% note cachée %%
![alt](image.png)
---

- Premier élément
- [x] Tâche faite`;

    const paragraphs = markdownToSpeechParagraphs(input);
    assert.deepEqual(paragraphs, [
      "Paragraphe un.",
      "Premier élément Tâche faite",
    ]);
  });
});
