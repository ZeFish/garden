---
title: "CSS & Rendering Hooks"
aliases: []
created: 2026-07-04 12:16
modified: 2026-12-07 18:41
mode: read
permalink: "style/css-hooks"
audience: "power"
publish: true
tags: []
theme: 
type: note
visibility: public
order: 40
---

# CSS & Rendering Hooks

The Standard Garden Obsidian plugin continuously reflects the active editor mode, document metadata, and design layer state as HTML data attributes and CSS classes onto `html body` and the leaf container.

This allows custom CSS snippets and bespoke themes to target specific views, publication states, or note layouts with precision.

---

## 1. Active View State Hooks

These classes are updated in real time whenever the user focuses, switches, or opens files:

| Class / Selector | Active When |
|---|---|
| `body.stnd` | Standard Garden plugin is loaded and initialized. |
| `body.stnd-note` | A standard Markdown note is open and focused. |
| `body.stnd-reading` | The active note is currently in **Reading View** (rendered HTML preview). |
| `body.stnd-editing` | The active note is in **Editing View** (Live Preview or Source mode). |
| `body.stnd-source` | The active note is specifically in raw **Source Mode** (without Live Preview). |
| `body.stnd-canvas` | An Obsidian `.canvas` board is currently open and focused. |
| `body.stnd-base` | A database or Base file is active. |
| `body.stnd-webviewer` | The integrated web viewer panel is active. |
| `body.stnd-empty` | No file or tab is open in the workspace. |

---

## 2. Document & Publication Hooks

These hooks reflect the frontmatter of the currently active document:

| Selector | Meaning & Origin |
|---|---|
| `body.stnd-adapter[data-stnd-theme="{name}"]` | Reflected from frontmatter `theme: {name}` (or the default theme in settings). Enables scoping styles to a specific theme. |
| `body.cssclass-{name}` | Injected for each item listed in the `cssclasses:` array in frontmatter. |
| `body.stnd-note-published` | The active note is marked for publication (`publish: true`). |
| `body.stnd-note-public` | The published note has `visibility: public`. |
| `body.stnd-note-unlisted` | The published note has `visibility: unlisted`. |
| `body.stnd-note-private` | The published note has `visibility: private`. |

---

## 2b. Published Web Page Hooks (`standard.garden` & Custom Domains)

When a note or garden index is rendered on the web, `Base.astro` reflects both the system route kind and the note's frontmatter onto `<body>`:

| Selector | Meaning & Origin |
|---|---|
| `body.page-index` | Rendered as a garden root / home page (`/` on a custom domain or `/@username`). |
| `body.page-note` | Rendered as an individual note page (`/{slug}`). |
| `body[data-layout="{name}"]` | Reflected from frontmatter `layout: {name}` (e.g. `layout: index`, `layout: essay`, `layout: gallery`). |
| `body.cssclass-{name}` | Reflected from each item in frontmatter `cssclasses:` — matches the Obsidian plugin hook so CSS works identically in Obsidian and on the web. |

---

## 3. Design Layer Hooks

When **Standard Design System** is enabled in **Settings → Standard Garden → Appearance**:

| Class | Active Layer |
|---|---|
| `body.stnd-adapter` | Root class activating the Standard Garden Obsidian workspace adapter. |
| `body.stnd-callouts` | Minimal callout styling with custom icons is enabled. |
| `body.stnd-better-highlights` | Textured, gentle highlighters are enabled. |
| `body.stnd-code-tweaks` | Refined code block framing and syntax highlighting. |
| `body.stnd-subdued-links` | Quiet wikilinks without aggressive underlines are enabled. |
| `body.stnd-clean-frontmatter` | Streamlined frontmatter display in reading mode. |
| `body.stnd-text-trim` | Optical margin and leading trim adjustments. |
| `body.stnd-base-tweaks` | Clean table and Obsidian Base view styling. |
| `body.stnd-clean-transclusions` | Seamless block embeds without borders or clutter. |

---

## 4. CSS Injection Order & Precedence

The plugin injects three managed `<style>` elements in `<head>` in a strict cascade hierarchy:

```text
#stnd-fonts        ← Bundled curated fonts + offloaded vault font notes (type: font)
#stnd-theme        ← Active curated theme tokens + vault theme note CSS (type: theme)
#stnd-frontmatter  ← Live CSS variables from active frontmatter token keys (!important)
```

Because `#stnd-frontmatter` is placed immediately after `#stnd-theme` with `!important` flags, **per-note frontmatter tokens always win** over vault defaults and theme stylesheets.

---

## 5. Practical Snippet Examples

Here are common ways to craft custom Obsidian snippets that take advantage of Standard hooks:

### Widening Measure in Reading View

```css
/* Increase reading measure only when in reading mode */
body.stnd-reading .markdown-preview-view {
  --prose-width: 44rlh;
}
```

### Special Styling for Public Notes

```css
/* Add a discreet visual cue for notes that are published to the web */
body.stnd-note-published .workspace-leaf-content {
  border-bottom: 2px solid var(--color-green, #10b981);
}
```

### Scoping Styles to a Specific Theme

```css
/* Custom tweak when reading a note formatted with the humanist theme */
body.stnd-adapter[data-stnd-theme="humanist"] blockquote {
  border-left-color: #059669;
  background: rgba(16, 185, 129, 0.05);
}
```

### Full-Bleed Image Gallery Class

```css
/* When a note specifies cssclasses: [img-max] */
body.cssclass-img-max .markdown-rendered img {
  max-width: 100vw;
  border-radius: 0;
}
```

---

## See Also

- [The Obsidian Atelier](/guide/publish/obsidian) — installation, sync, and publication workflow
- [Obsidian Design Tokens & Themes](/guide/style/themes) — complete typography, color, and layout token mapping
- [Styling the Soil](/guide/style/frontmatter) — full frontmatter metadata reference
