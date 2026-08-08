# Standard Garden — Note Writing Guide

Everything you can do with a note. One file, complete reference.

---

## Table of Contents

1. [Frontmatter](#frontmatter)
2. [Visibility](#visibility)
3. [Fonts & Typography](#fonts--typography)
4. [Colors & Theming](#colors--theming)
5. [Layout](#layout)
6. [Obsidian Compatibility](#obsidian-compatibility)
7. [Callouts](#callouts)
8. [Syntax Patterns (`::`)](#syntax-patterns-)
9. [Custom Profile Page](#custom-profile-page)
10. [Custom CSS (Global)](#custom-css-global)
11. [Short Links](#short-links)
12. [Anonymous Notes](#anonymous-notes)
13. [Auto-computed Fields](#auto-computed-fields)

---

## Frontmatter

Frontmatter is a YAML block at the very top of your note, between `---` markers. All fields are optional.

```yaml
---
title: My Note
slug: my-note
visibility: public
date: 2025-12-27
lang: en
theme: garden
---

Your note content starts here.
```

### All supported keys

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `title` | string | Auto from first `# H1` | Overrides auto-extracted title |
| `slug` | string | Slugified title | Custom URL path segment |
| `visibility` | `public` \| `unlisted` \| `private` | `public` | Who can see the note |
| `date` | ISO date string | `created_at` | Publication date |
| `lang` | string | `en` | Language for typography rules (`fr`, `de`, etc.) |
| `theme` | string | Garden default | Theme applied to this note |
| `accent` | CSS color | — | Accent color for this note |
| `foreground` | CSS color | — | Text/ink color |
| `background` | CSS color | — | Background/paper color |
| `font-header` | font-family string | — | Header font stack |
| `font-text` | font-family string | — | Body text font stack |
| `optical-ratio` | number | — | Modular type scale ratio |
| `font-density` | number | — | Line height multiplier |
| `line-width` | CSS length | — | Reading line width |
| `color-light-background` | CSS color | — | Light mode background |
| `color-light-foreground` | CSS color | — | Light mode text color |
| `color-dark-background` | CSS color | — | Dark mode background |
| `color-dark-foreground` | CSS color | — | Dark mode text color |
| `garden-brand` | boolean or string | `true` | `false` hides header+footer; a string keeps them and replaces the Standard logo with your own image URL or wordmark (paid users only) |
| `garden-favicon` | image URL | — | A single image used as the site icon, replacing the default set (profile note only) |
| `garden-url` | URL string | — | Stamped automatically on successful publish |
| `garden-domain` | domain string | — | Custom domain for the garden (root/profile note only) |
| `scripts` | array of URLs | `[]` | Scripts injected in `<head>` |
| `styles` | array of URLs | `[]` | Stylesheets injected in `<head>` |

---

## Visibility

Three levels control who can access a note.

| Level | Listed in feed | Accessible by URL | Searchable |
|-------|---------------|-------------------|------------|
| `public` | ✅ Yes | ✅ Everyone | ✅ Yes |
| `unlisted` | ❌ No | ✅ Anyone with the link | ❌ No |
| `private` | ❌ No | 🔒 Owner only | ❌ No |

Set it in frontmatter:

```yaml
---
visibility: unlisted
---
```

> **Note:** Anonymous (guest) notes cannot be set to `private` — they are automatically downgraded to `unlisted`.

---

## Fonts & Typography

### System fonts

Any valid CSS font stack works as a value:

```yaml
---
font-header: "Georgia, serif"
font-text: "Georgia, serif"
---
```

### Google Fonts

Load Google Fonts via the `styles` or `scripts` frontmatter key, then reference the font name in `font-header` / `font-text`:

```yaml
---
styles:
  - "https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;1,400&display=swap"
font-text: "Lora, serif"
font-header: "Lora, serif"
---
```

### Global fonts (all your notes)

Put font loading in your `profile.standard` note's CSS block (see [Custom CSS](#custom-css-global)) and it will apply to all your notes automatically:

```css
@import url('https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;1,400&display=swap');

:root {
  --font-text: "Lora", serif;
  --font-header: "Lora", serif;
}
```

### Automatic typography

The following transformations are applied automatically to all notes — no configuration needed:

| Input | Output | Rule |
|-------|--------|------|
| `--` | — | Em dash |
| `...` | … | Ellipsis |
| `"quoted"` | "quoted" | Smart double quotes |
| `'quoted'` | 'quoted' | Smart single quotes |
| `1/2`, `3/4` | ½, ¾ | Fractions |
| `->`, `<-` | →, ← | Arrows |
| `:smile:` `:heart:` | 😊 ❤️ | Emoji shortcodes |
| Lone word at end of line | non-breaking space | Orphan prevention |

---

## Colors & Theming

Override any color per note with CSS color values (hex, oklch, rgb, named colors):

```yaml
---
accent: "#e85d04"
foreground: "#1a1a1a"
background: "#fffdf7"
---
```

Or use the explicit design system keys:

```yaml
---
foreground: "oklch(15% 0.02 250)"
background: "oklch(97% 0.01 80)"
---
```

These get injected as CSS custom properties on the note's root element. Set them globally for all your notes via [Custom CSS](#custom-css-global).

---

## Layout

### Hiding the header and footer

```yaml
---
garden-brand: false
---
```

Or keep the header and wear your own mark instead of ours — an image URL renders as a logo, any other text renders as a wordmark:

```yaml
---
garden-brand: /cdn/my-logo.svg
garden-favicon: /cdn/my-logo.svg
---
```

> Available to paid gardeners only.

### Injecting custom scripts and styles per note

```yaml
---
scripts:
  - "https://cdn.example.com/chart.js"
styles:
  - "https://cdn.example.com/chart.css"
---
```

URLs are injected directly into `<head>` when the note loads.

---

## Obsidian Compatibility

Standard Garden understands Obsidian-native syntax out of the box.

### Comments

Obsidian-style comments are stripped before publishing — they never appear in the rendered note:

```markdown
%%This is a private comment, never shown to readers.%%

%%
Multi-line comments work too.
Draft ideas, reminders, anything private.
%%
```

### Wikilinks

Link to other notes using double brackets:

```markdown
[[note-slug]]                   → link to a note by its slug
[[note-slug|Display Text]]      → custom link label
[[@username/note-slug]]         → link to another gardener's note
[[a/abc123]]                    → link to an anonymous note by nano_id
```

Broken wikilinks (note not found) render as `<span class="broken-link">` instead of crashing.

### Callouts (Obsidian blockquote style)

Standard Obsidian callout syntax works natively — see [Callouts](#callouts) below.

---

## Callouts

Two equivalent syntaxes, both fully supported.

### Obsidian blockquote style

```markdown
> [!NOTE]
> This is a note.

> [!TIP] Custom title
> A tip with a custom title.

> [!+ WARNING]
> Collapsible callout, starts open.

> [!- DANGER]
> Collapsible callout, starts closed.
```

### `::callout` block style

```markdown
::callout note
Content here. Full **markdown** supported.
::end

::callout + tip
Collapsible, starts open.
::end

::callout - warning
Collapsible, starts closed.
::end
```

### Available callout types

| Type | Icon | Type | Icon |
|------|------|------|------|
| `note` | 📝 | `question` | ❓ |
| `tip` | 💡 | `quote` | 💬 |
| `info` | ℹ️ | `abstract` | 📋 |
| `warning` | ⚠️ | `bug` | 🐛 |
| `danger` | ⚡ | `example` | 📄 |
| `success` | ✅ | `failure` | ❌ |
| `todo` | ☑️ | | |

---

## Syntax Patterns (`::`)

The `::` system adds rich layout and components to plain markdown. All patterns start at the beginning of a line.

### Inline patterns — single line, no closing tag

```markdown
::note This is a side note.
::alert Something to be aware of.
::warning Careful with this.
::error This is broken.
::success It worked!
::muted Some less important text.
::subtle Even more recessed.
::space medium
```

### Smart paragraph patterns — affects the next paragraph only

```markdown
::hero

This paragraph renders with hero-sized text (extra large).

::feature

This paragraph renders with feature-sized text (large).
```

### Block patterns — multi-line, closed with `::end`

#### Callouts

```markdown
::callout tip
A helpful tip with **markdown** support.
::end
```

#### Layout containers

```markdown
::hero center

# Big Headline

Centered hero section content.

::end

::small
Narrow reading container. Good for footnotes or sidebars.
::end

::accent
Highlighted content area with accent background.
::end

::center
Centered content block.
::end

::feature-block
Feature-width content.
::end
```

#### Columns and grids

```markdown
::columns 2
Left column content.

---

Right column content.
::end

::columns 3
First.

---

Second.

---

Third.
::end

::split 8/4
Main content area (wider).

---

Sidebar (narrower).
::end

::grid
Item one.

---

Item two.

---

Item three.
::end
```

#### Cards

```markdown
::cards

## Card Title One

Description for the first card.

---

## Card Title Two

Description for the second card.

---

## Card Title Three

Description for the third card.

::end
```

#### Media

```markdown
::image wide
/path/to/image.jpg
Caption text displayed below the image.
::end

::gallery
/images/photo1.jpg

---

/images/photo2.jpg

---

/images/photo3.jpg
::end
```

#### Interactive

```markdown
::button primary
[Click Here](/destination)
::end

::form contact
Name
Email
Message
::end
```

Form fields auto-detect type: `Email` → `type="email"`, `Message` → `<textarea>`, others → `type="text"`.

---

## Custom Profile Page

`profile.standard` is a special note slug that defines **your garden's defaults**. When anyone views one of your notes, the system reads your `profile.standard` note and applies its frontmatter as base defaults — your individual notes can override anything.

### How to create it

Create a note with the slug `profile.standard`. Its content controls:

1. **Default frontmatter** for all your notes (colors, fonts, theme)
2. **Custom CSS** — extracted from the first ` ```css ``` ` block
3. **Custom profile page** — the rendered content shown at `/@yourusername`

### Example `profile.standard`

````markdown
---
visibility: public
foreground: "#1a1a1a"
background: "#fffdf7"
font-header: "Georgia, serif"
font-text: "Georgia, serif"
accent: "#e85d04"
---

# My Garden

Welcome to my little corner of the internet.

```css
@import url('https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;1,400&display=swap');

:root {
  --font-text: "Lora", serif;
  --font-header: "Lora", serif;
  --color-accent: #e85d04;
}
```
````

### What it controls

| Feature | How |
|---------|-----|
| Default colors for all notes | Frontmatter color keys |
| Default fonts for all notes | `font-header` / `font-text` frontmatter |
| Global custom CSS | First ` ```css ``` ` code block |
| Google Fonts (global) | `@import` inside the CSS block |
| Your public profile page at `/@username` | The rendered note content |

> **Note:** Individual note frontmatter always wins over `profile.standard` defaults.

---

## Custom CSS (Global)

The CSS block inside your `profile.standard` note is extracted, cached, and injected on every one of your note pages.

```css
/* Anything valid CSS works */
@import url('https://fonts.googleapis.com/css2?family=Merriweather&display=swap');

:root {
  --color-accent: #2563eb;
  --color-foreground: #111;
  --color-background: #fafaf9;
  --font-text: "Merriweather", serif;
  --font-header: "Merriweather", serif;
}

/* You can also target specific elements */
h1, h2, h3 {
  letter-spacing: -0.02em;
}

blockquote {
  border-left: 3px solid var(--color-accent);
}
```

**Limits:** 50 KB maximum. The CSS is served from `/api/users/{id}/custom.css` with ETags for caching.

---

## Short Links

Every note automatically gets a short URL using its `nano_id`:

```
https://stnd.gd/{nano_id}
```

This redirects to the canonical URL:

```
https://standard.garden/@{username}/{slug}
```

Short links are permanent — they survive slug changes. Share the short link when you want a stable URL.

---

## Anonymous Notes

Notes created without an account get a special URL:

```
https://standard.garden/a/{nano_id}
```

**Limitations of anonymous notes:**

- **Expire automatically after 7 days**
- Cannot be set to `private` (forced to `unlisted`)
- No custom slug — URL is always the `nano_id`
- Not listed in any feed
- Cannot have a `profile.standard`

---

## Auto-computed Fields

These are calculated automatically — you don't need to set them, but they're available in the note's metadata:

| Field | Description | Example |
|-------|-------------|---------|
| `readingTime` | Estimated reading time | `"5 mins"` |
| `wordCount` | Total word count | `847` |
| `excerpt` | First ~100 words, markdown stripped | Auto-generated preview |
| `nano_id` | Short permanent ID | `abc123def` |

### Controlling the excerpt

By default, the excerpt is auto-extracted from the first paragraph. To control exactly where it ends, add a `::excerpt` directive:

```markdown
This is the part that appears in previews and feed cards.

::excerpt

The rest of this note is not included in the preview.
```

---

## Quick Reference Card

```yaml
---
# Identity
title: Note Title
slug: custom-url-slug
visibility: public           # public | unlisted | private

# Appearance
accent: "#e85d04"
foreground: "#1a1a1a"
background: "#fffdf7"
font-header: "Georgia, serif"
font-text: "Georgia, serif"

# Layout
lang: en
theme: garden
garden-brand: false         # paid only — hides header/footer

# Inject resources
styles:
  - "https://fonts.googleapis.com/css2?family=Lora&display=swap"
scripts:
  - "https://cdn.example.com/something.js"
---
```

```markdown
# Syntax cheatsheet

%%Private comment — never rendered%%

[[wikilink]]
[[slug|Custom label]]

> [!TIP] Callout title
> Callout content.

::note Inline note.
::warning Inline warning.

::callout info
Block callout with **markdown**.
::end

::columns 2
Left side.
---
Right side.
::end

::cards
## Card One
First card content.
---
## Card Two
Second card content.
::end
```
