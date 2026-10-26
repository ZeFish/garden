---
title: Press Typography — Syntax Guide
publish: true
visibility: public
created: 2026-07-29T19:39:12.643Z
modified: 2026-08-06T03:02:57.796Z
tags:
  - manual
  - typography
type: reference
permalink: press-typography-syntax-guide
---

---
title: Press Typography — Syntax Guide
publish: true
visibility: public
created: 2026-07-29T19:39:12.643Z
modified: 2026-09-18T20:07:51.372Z
tags:
  - manual
  - typography
type: reference
permalink: press-typography-syntax-guide
---

# Press Typography — Syntax Guide

The `::syntax` system provides simple, readable notation for designing complex layouts directly in your Markdown files. Inspired by Obsidian's callout syntax and MDX component patterns, it bridges plain text and advanced HTML structures.

## Philosophy

> "Markup should be readable by humans, not just machines." — Tim Berners-Lee

The `::syntax` system rests on three principles:

1. **Minimal** — Change as few lines as possible to get rich layouts.
2. **Readable** — Patterns are self-documenting and intuitive.
3. **Composable** — Structures can be nested and combined naturally.

## Pattern Types

### 1. Smart Paragraphs

Single-line directives that automatically apply to the following paragraph (no need for `::end`).

```example
::hero

This paragraph will display with hero-sized typography (very large).
```

**Available:**
- `::hero` — Hero-sized paragraph (very large).
- `::full` — Paragraph spanning full width.
- `::feature` — Feature-sized paragraph (large).
- `::editorial` — Literary or editorial typographic style.
- `::excerpt` — Excerpt or summary paragraph.
- `::card` — Wraps the following element in a card.

### 2. Inline Directives

Short directives applying on a single line with immediate content.

```example
::note This is an important reminder for later.
```

**Available:**
- `::note` — Note in aside.
- `::alert` — General alert.
- `::warning` — Warning alert.
- `::error` — Error alert.
- `::success` — Success alert.
- `::muted` — Muted text paragraph.
- `::subtle` — Subtle text paragraph.
- `::space small|medium|large|xlarge` — Proportional vertical spacing.
- `::screen [full]` — Screen transition separator (space-navigation stop).
- `::download [label]` — Download button for the note.
- `::video [url]` — Adaptive video player for YouTube, Vimeo, or native video.

### 3. Complex Blocks

Multi-line containers delimited by an opening directive and a `::end` line. Ideal for complex layouts.

```example
::callout tip
This is a very useful tip that can span multiple lines.
You can use **Markdown** inside.
::end
```

## Built-in Blocks

### Callouts (Obsidian Style)

```example
::callout note
Standard callout with note styling.
::end

::callout + tip
Expandable callout open by default (+ indicator).
::end

::callout - warning
Expandable callout closed by default (- indicator).
::end
```

**Supported Callout Types:**
- `note` (📝) — General notes
- `tip` (💡) — Helpful tips
- `info` (ℹ️) — Information
- `warning` (⚠️) — Warnings
- `danger` (⚡) — Dangers / criticals
- `success` (✅) — Success messages
- `question` (❓) — Questions
- `quote` (💬) — Quotations
- `abstract` (📋) — Summaries
- `bug` (🐛) — Bug reports
- `example` (📄) — Examples
- `failure` (❌) — Failures
- `todo` (☑️) — Todo lists

### Layout Blocks (Grids and Columns)

Use `---` separators on their own line to divide block content into multiple columns or cells.

#### Equal Columns (`::columns`)
```example
::columns 2
Content of the left column.
---
Content of the right column.
::end
```

#### Card Grid (`::cards`)
```example
::cards
### Card 1
Description of the first card.
---
### Card 2
Description of the second card.
---
### Card 3
Description of the third card.
::end
```

#### Generic Grid (`::grid`)
```example
::grid
First grid element.
---
Second grid element.
---
Third grid element.
::end
```

#### Asymmetric Layout (`::split`)
```example
::split 8/4
Main content (takes 8/12 of the width).
---
Sidebar (takes 4/12 of the width).
::end
```

### Screen Section (`::screen`)

Divide long articles, presentations, or photo essays into distinct screens:

```markdown
::screen
### Section on this screen
Text and visuals.
::end
```

Or full viewport screens:

```markdown
::screen full
# Immersive Opening
Visual photo story content.
::end
```

### Image Gallery

```markdown
::gallery
https://images.unsplash.com/photo-1
---
https://images.unsplash.com/photo-2
::end
```

### Clickable Buttons

```example
::button primary
[Visit the site](https://standard.garden)
::end
```

### Form Preview

```example
::form contact
Full name
Email
Your message
::end
```

## Documenting syntax

To show a pattern in documentation, put it in a code fence — the pattern is **not** processed there, so the source appears exactly as written:

```markdown
::callout Tip
Shown as text, not rendered.
::end
```

To show the source **and** the live result, use an `example` fence. The body appears first as code, then rendered under a **Live** label:

```example
::callout Tip
This one is rendered for real, right below its own source.
::end
```

An `example` body can contain any pattern, including blocks with their own `::end`, because the fence keeps it opaque until Press expands it. Headings inside an example render as real headings but are left out of the page's table of contents (`stripLiveExamples` in `@stnd/press`). Prefer `##` and below, so the page keeps a single `h1`.

## App-declared patterns

Press ships the built-in patterns above. A pattern that only means something to one app — say `::feed`, which only stnd.gd can resolve — is declared by that app, not by Press. Put it in the module's `index.module.js`:

```js
export default {
  id: "my-module",
  press: {
    patterns: {
      stamp: {
        type: "inline", // smart | inline | standalone | block | dual
        priority: 40,
        handler: (match) =>
          match.context.preserve(`<div class="stamp">${match.value}</div>`, true),
      },
    },
  },
};
```

Press collects these from `virtual:stnd/modules` (`instances`, which keeps the functions — `virtual:stnd/config` is JSON and would drop them) and merges them over the built-ins; same name, the app wins. A single `Press` can also take them directly: `new Press(md, { patterns })`.

A pattern still emits only HTML. If it must become a real component, the app resolves its placeholder afterwards (as stnd.gd does for `::feed`).

## Technical Integration

- **Location**: engine in `packages/press/typography/syntax.js`, built-in patterns in `packages/press/typography/patterns/`
- **Stage**: `pre` (runs before markdown parsing)
- **Obsidian Rendering**: `apps/stnd-obsidian/src/features/syntax-preview/index.js`
