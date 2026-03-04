# ::Syntax Pattern System

The ::syntax system provides a friendly, readable notation for common layout patterns in markdown content. Inspired by Obsidian's callout syntax and MDX component model, it bridges the gap between plain markdown and complex HTML layouts.

## Philosophy

> "Markup should be readable by humans, not just machines." — Tim Berners-Lee

The ::syntax system follows three principles:

1. **Minimal** — Change as few lines as possible to achieve rich layouts
2. **Readable** — Patterns are self-documenting and intuitive
3. **Composable** — Patterns can be nested and combined naturally

## Pattern Types

### 1. Smart Paragraph Patterns

Single-line directives that affect the **next paragraph** without needing ::end.

```markdown
::hero

This paragraph will be rendered with hero styling (larger text).
```

**Renders as:**

```html
<p class="hero">
  This paragraph will be rendered with hero styling (larger text).
</p>
```

**Available Smart Patterns:**

- `::hero` — Hero-sized paragraph (extra large)
- `::feature` — Feature-sized paragraph (large)

### 2. Inline Patterns

Single-line directives with immediate content.

```markdown
::note This is an important reminder for later.
```

**Renders as:**

```html
<aside class="note">This is an important reminder for later.</aside>
```

**Available Inline Patterns:**

- `::note` — Inline note with aside styling
- `::alert` — General alert box
- `::warning` — Warning alert
- `::error` — Error alert
- `::success` — Success alert
- `::muted` — Muted text paragraph
- `::subtle` — Subtle text paragraph
- `::space small|medium|large|xlarge` — Vertical spacing

### 3. Block Patterns

Multi-line containers with `::end` delimiter. Perfect for complex layouts.

```markdown
::callout tip
This is a helpful tip that can span multiple lines.
You can include **markdown** inside!
::end
```

**Renders as:**

```html
<div class="callout" data-callout="tip">
  <div class="callout-title">
    <span class="callout-icon">💡</span>
    <span class="callout-title-inner">Tip</span>
  </div>
  <div class="callout-content">
    <p>
      This is a helpful tip that can span multiple lines. You can include
      <strong>markdown</strong> inside!
    </p>
  </div>
</div>
```

## Built-in Block Patterns

### Callouts (Obsidian-style)

```markdown
::callout note
Standard callout with note styling
::end

::callout + tip
Collapsible callout that starts open (+ indicator)
::end

::callout - warning
Collapsible callout that starts closed (- indicator)
::end
```

**Callout Types:**

- `note` (📝) — General notes
- `tip` (💡) — Helpful tips
- `info` (ℹ️) — Informational
- `warning` (⚠️) — Warning messages
- `danger` (⚡) — Danger/critical
- `success` (✅) — Success messages
- `question` (❓) — Questions
- `quote` (💬) — Quotations
- `abstract` (📋) — Abstract/summary
- `bug` (🐛) — Bug reports
- `example` (📄) — Examples
- `failure` (❌) — Failures
- `todo` (☑️) — Todo items

### Layout Containers

```markdown
::hero center

# Welcome to Standard Garden

Beautiful typography meets Swiss grid systems.
::end

::small
This content will be contained in a small-width container.
Perfect for focused reading.
::end

::accent
This content will be highlighted with accent styling.
::end

::feature-block
This content will be displayed in a feature-sized container.
::end

::center
This content will be centered on the page.
::end
```

### Grid Layouts

#### Columns (with separator)

```markdown
::columns 2
Left column content with **markdown** support.

---

Right column content with images and links.
::end
```

#### Split (asymmetric columns)

```markdown
::split 8/4
Main content area (8/12 width).

---

Sidebar content (4/12 width).
::end
```

#### Cards Grid

```markdown
::cards

## Card One

## Content for the first card.

## Card Two

## Content for the second card.

## Card Three

Content for the third card.
::end
```

The grid automatically detects the number of cards and distributes them evenly.

#### Generic Grid

```markdown
::grid
Item 1 content

---

## Item 2 content

Item 3 content
::end
```

Auto-detects item count and creates responsive grid.

### Media Patterns

#### Image with Caption

```markdown
::image wide
/path/to/image.jpg
This is the image caption that appears below.
::end
```

#### Gallery

```markdown
::gallery
/images/photo1.jpg

---

## /images/photo2.jpg

/images/photo3.jpg
::end
```

### Interactive Patterns

#### Button

```markdown
::button primary
[Click Me](/destination-url)
::end
```

#### Form

```markdown
::form contact
Name
Email
Message
::end
```

Creates a form with the specified fields. Automatically detects field types:

- Email fields → `type="email"`
- Message fields → `<textarea>`
- Others → `type="text"`

## Usage in Standard Garden

The ::syntax system runs in the **pre-processing** stage, before markdown-it parses the content. This means:

1. ✅ Patterns are transformed to HTML first
2. ✅ Markdown inside patterns is processed normally
3. ✅ Patterns can be nested (with care)
4. ✅ Content remains portable (patterns are just directives)

## Detection Logic

The system only activates when it detects `::` at the start of a line:

```markdown
This won't trigger: ::hero (not at line start)

::hero
This will trigger (at line start)
```

## Pattern Priority

Patterns execute in priority order (lower = first):

1. **Priority 40** — Block patterns (::callout, ::columns, etc.)
2. **Priority 50** — Smart paragraph patterns (::hero, ::feature)
3. **Priority 60** — Inline patterns (::note, ::alert, etc.)

This ensures complex blocks process before simple inline directives.

## Debugging

Unprocessed patterns are logged as warnings:

```
stdn::gd [Syntax] ⚠ Unprocessed pattern: ::unknown
```

Check your pattern name matches a registered pattern.

## Examples

### Blog Post Header

```markdown
::hero center

# The Art of Typography

## A journey through 500 years of printing tradition

::end

::note Published on December 27, 2025

The golden ratio has guided...
```

### Documentation Page

```markdown
::callout + tip
Use the `--ink` CSS variable instead of `--color-foreground` for better semantic clarity.
::end

::split 8/4

## Main Content

Your documentation content here with **markdown**.

---

## Table of Contents

- [Section 1](#section-1)
- [Section 2](#section-2)

::end
```

### Product Showcase

```markdown
::cards

## Fast

Lightning-fast edge rendering with Cloudflare Workers.

---

## Beautiful

Swiss typography applied automatically.

---

## Sustainable

$200/month for 10,000 users.

::end
```

## Migration from 11ty

If you're migrating from the legacy 11ty version, all patterns remain compatible. The only changes:

1. `::hero` **without** `::end` → Smart paragraph pattern (affects next paragraph)
2. `::hero-block` **with** `::end` → Block container (multi-paragraph hero section)

Same applies to `::feature` and `::feature-block`.

## Technical Details

**Location:** `packages/press/typography/syntax.js`  
**Stage:** `pre` (runs before markdown parsing)  
**Priority:** `10` (runs very early)  
**Integration:** Registered in typography plugin system

The processor uses regex-based pattern matching with three handlers:

- `processSmartParagraph()` — Matches `^::name$\n+paragraph`
- `processInline()` — Matches `^::name content$`
- `processBlock()` — Matches `^::name args\ncontent\n^::end`

## Best Practices

1. **Use smart patterns for single paragraphs** — Cleaner syntax
2. **Use block patterns for complex content** — More control
3. **Keep pattern nesting shallow** — Easier to debug
4. **Always close with ::end** — For block patterns
5. **Test patterns in isolation** — Before nesting

## Future Enhancements

Potential additions (not yet implemented):

- `::tabs` — Tabbed content areas
- `::accordion` — Collapsible sections
- `::timeline` — Event timeline visualization
- `::if condition` — Conditional rendering (from frontmatter)
- Custom pattern registration API for user-defined patterns

---

**The ::syntax system is your friend.** Use it to make content beautiful without writing HTML.
