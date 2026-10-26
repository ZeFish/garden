---
publish: false
---
# Typography Plugins

The Typography system transforms raw markdown text into professionally typeset content using classical publishing rules.

## 🎯 Philosophy

**Beauty by Default**: Every typography rule is a vote for respect. We apply 500 years of typographic refinement automatically—no configuration required.

## 🔧 Plugin Architecture

Typography plugins are **text transformation rules** that run on content before or after markdown-it processing.

### Plugin Types:

1. **Pre-processing** (`stage: 'pre'`): Runs on raw markdown before parsing
   - Used for: Stripping comments, protecting content

2. **Post-processing** (`stage: 'post'`): Runs on rendered HTML
   - Used for: Typography rules, emoji replacement

3. **Markdown-it Rules** (`stage: 'markdown'`): Integrates with markdown-it parser
   - Used for: Custom syntax (wikilinks, tags)

## 📦 Plugin Structure

Each typography plugin must export:

```javascript
/**
 * Detector: Determines if plugin should run
 * @returns {boolean} - true to run, false to skip
 */
export const detect = (frontmatter, content) => {
  // Return true if plugin should be active
  return true; // Most typography rules are always active
};

/**
 * Transform function for text processing
 * @param {string} text - Input text
 * @param {Object} context - Rendering context
 * @returns {string} - Transformed text
 */
export const transform = (text, context = {}) => {
  const { locale = "en", rules = {} } = context;
  // Apply transformation
  return text;
};

/**
 * Plugin metadata
 */
export const metadata = {
  name: "Typography Rule Name",
  id: "typography-rule-id",
  description: "What this rule does",
  version: "1.0.0",
  stage: "post", // 'pre', 'post', or 'markdown'
  priority: 50, // Lower = runs first (0-100)
  locale: "all", // 'all', 'en', 'fr', etc.
};
```

## 🚀 Creating a Simple Plugin

**Example: Strip Obsidian Comments**

```javascript
// typography/obsidian-comments.js

export const detect = () => true;

export const transform = (text) => {
  // Remove %%comments%% from content
  return text.replace(/%%[\s\S]*?%%/g, "");
};

export const metadata = {
  name: "Obsidian Comments",
  id: "typography-obsidian-comments",
  description: "Removes Obsidian-style %% comments from content",
  version: "1.0.0",
  stage: "pre", // Run before markdown parsing
  priority: 5, // Run early
};
```

That's it! Drop this file in the typography folder and register it.

## 📐 Typography Rules Reference

### Core Rules (Always Active)

| Plugin      | Stage | Priority | What It Does                               |
| ----------- | ----- | -------- | ------------------------------------------ |
| punctuation | post  | 10       | -- → —, ... → …, smart dashes              |
| quotes      | post  | 15       | "text" → "text", 'text' → 'text'           |
| fractions   | post  | 20       | 1/2 → ½, 3/4 → ¾                           |
| arrows      | post  | 25       | -> → →, <- → ←                             |
| spacing     | post  | 30       | Binds punctuation to its word (nbsp before :;!?) |
| orphans     | post  | 40       | Prevent single words (non-breaking spaces) |
| widows      | post  | 45       | Prevent last-line single words             |
| emojis      | post  | 90       | Replace text emojis with SVG icons         |

### Syntax Rules (markdown-it integration)

| Plugin            | Stage    | What It Does                    |
| ----------------- | -------- | ------------------------------- |
| **syntax**        | **pre**  | **::pattern layout directives** |
| wikilinks         | markdown | [[Link]] → `<a href>`           |
| tags              | markdown | #tag → `<span class="tag">`     |
| obsidian-comments | pre      | Strip %% comments               |

### The Syntax Plugin (::syntax)

**Location:** `syntax.js` (engine) + `patterns/` (built-ins) **Stage:** `pre` (runs before markdown parsing) **Priority:** `10` (runs very early)

The syntax plugin brings **layout primitives** to markdown through the `::pattern` notation. It supports three pattern types:

#### 1. Smart Paragraph Patterns

```markdown
::hero

This paragraph will be rendered with hero styling.
```

#### 2. Inline Patterns

```markdown
::note This is an important reminder.
```

#### 3. Block Patterns

```markdown
::callout tip
This is a helpful tip.
Can span multiple lines with **markdown** support.
::end
```

**Available Patterns:**

- Layout: `::columns`, `::split`, `::grid`, `::cards`
- Containers: `::hero-block`, `::small`, `::feature-block`
- Callouts: `::callout [+-]? type` (Obsidian-style with 13+ types)
- Media: `::image`, `::gallery`
- Interactive: `::button`, `::form`
- Utilities: `::space`, inline alerts

**Documentation:** See `SYNTAX_GUIDE.md` for complete pattern reference.

**Why Pre-stage?** Processing patterns before markdown-it allows markdown inside patterns to work naturally.

## 🌍 Locale Support

Typography rules respect the `locale` metadata field:

```javascript
export const metadata = {
  // ...
  locale: "fr", // Only run for French content
};
```

**Available locales**: `en`, `fr`, `de`, `es`, `it`, or `all`

## 🎯 Priority System

Plugins run in priority order (0-100):

- **0-20**: Critical preprocessing (comments, protection)
- **20-50**: Core typography (punctuation, quotes)
- **50-80**: Enhancement (fractions, arrows)
- **80-100**: Final polish (emojis, spacing)

## 🔍 Debugging

Enable debug logs in environment:

```bash
DEBUG=User,Typography npm run dev
```

## 📚 Best Practices

1. **Keep plugins simple**: One rule, one file
2. **Use descriptive IDs**: `typography-french-spacing` not `spacing-fix`
3. **Document the "why"**: Explain the typographic reasoning
4. **Respect the context**: Check locale before applying rules
5. **Be performant**: Avoid complex regex, cache when possible

## 🌟 Examples of Future Plugins

Ideas to explore:

- `typography-caps-small`: Small caps for acronyms (HTML, CSS → <span>HTML</span>)
- `typography-numbers-old-style`: Use old-style numerals for running text
- `typography-drop-caps`: First letter drop cap styling
- `typography-ligatures`: Manual ligature insertion (fi, fl)
- `typography-math-symbols`: × for multiply, ± for plus/minus

---

**Remember**: A well-made typography system doesn't apologize for beauty. It simply serves it with quiet dignity.
