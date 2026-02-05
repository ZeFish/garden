# @stnd/press

The **Press Engine** is a powerful, extensible markdown rendering system designed for the Standard Garden ecosystem. It powers the content processing for Standard apps, providing a bridge between raw markdown files and rich, interactive HTML.

## Philosophy

@stnd/press is built on top of `markdown-it` but significantly enhanced with a plugin architecture that interprets "Standard Traits" (Plugins) and applies them to content. It treats content not just as text, but as a structured model with frontmatter, metadata, and capabilities.

## Features

- **Standard Markdown**: Full CommonMark support via `markdown-it`.
- **Frontmatter Handling**: Built-in YAML frontmatter parsing and enrichment.
- **Syntax Highlighting**: Integrated PrismJS support with custom components.
- **Raw HTML Support**: Option to render specific HTML blocks as raw content.
- **Sanitization**: Secure HTML sanitization using DOMPurify (strips dangerous scripts/iframe).
- **Plugins**: Extensive hook system to inject custom logic, components, or styles based on content traits.
- **Typography**: Smart quotes and typographic enhancements.
- **Metadata**: Automatic extraction of reading time, word count, and title.

## Usage

```javascript
import { Press } from "@stnd/press";

const content = `---
title: Hello World
---
# Welcome

This is a **Standard** post.
`;

const press = new Press(content, {
  renderHtmlAsRaw: false, // Set to true to bypass code block wrapping for html
});

// Process content
await press.parse();

console.log(press.html);        // Rendered HTML
console.log(press.frontmatter); // Parsed and enriched frontmatter
console.log(press.readingTime); // Estimated reading time
```

## Architecture

The core of the package is the `Press` class, which wraps the content and state.

- **`parse()`**: The main method that orchestrates the rendering pipeline:
    1.  **Pre-processing**: Modifies raw markdown before parsing.
    2.  **Plugin Application**: Executes matching plugins to inject content or modify processing.
    3.  **Rendering**: Converts markdown to HTML.
    4.  **Post-processing**: Applies final transformations to the HTML.
    5.  **Sanitization**: Cleans the output.

## Exports

- `.`: Main entry point (exports `Press` class).
- `./utils`: Utility functions (`extractTitle`, `getReadingTime`, etc.).
- `./typography/index.js`: Typography plugins.
