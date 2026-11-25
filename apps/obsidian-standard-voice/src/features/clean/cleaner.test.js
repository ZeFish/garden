"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { cleanTranscriptOrChat } = require("./cleaner.js");

describe("cleanTranscriptOrChat", () => {
  it("preserves YAML frontmatter and cleans chat noise", () => {
    const input = `---
title: Test Note
tags: [log]
---
You said:
[12:04]
Salut, peux-tu m'aider avec ce texte
qui est coupé sur deux lignes?
Copy
Gemini said:
Bien sûr!
• Premier point
• Deuxième point
Good response
`;

    const result = cleanTranscriptOrChat(input);
    assert.match(result, /^---\ntitle: Test Note\ntags: \[log\]\n---/);
    assert.ok(result.includes("**You**\n\nSalut, peux-tu m'aider avec ce texte qui est coupé sur deux lignes?"));
    assert.ok(result.includes("---\n\n**Gemini**\n\nBien sûr!\n- Premier point\n- Deuxième point"));
    assert.ok(!result.includes("Copy"));
    assert.ok(!result.includes("Good response"));
    assert.ok(!result.includes("[12:04]"));
  });

  it("joins hard-wrapped transcript lines without merging separate paragraphs", () => {
    const input = `Voici une première phrase qui a été
coupée par Whisper en plein milieu.

Et voici un deuxième paragraphe complet.`;

    const result = cleanTranscriptOrChat(input);
    assert.equal(
      result,
      "Voici une première phrase qui a été coupée par Whisper en plein milieu.\n\nEt voici un deuxième paragraphe complet.\n",
    );
  });

  it("strips filler words when stripFillerWords is enabled", () => {
    const input = "Alors euh, je pense que, ben, c'est une bonne idée.";
    const result = cleanTranscriptOrChat(input, { stripFillerWords: true });
    assert.equal(result, "Alors je pense que, c'est une bonne idée.\n");
  });

  it("keeps fenced code blocks untouched", () => {
    const input = "```js\nconst a = 1;\n  const b = 2;\n```\n";
    const result = cleanTranscriptOrChat(input);
    assert.equal(result, input);
  });
});
