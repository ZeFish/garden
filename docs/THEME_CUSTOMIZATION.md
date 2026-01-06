# Theme Customization Guide

Welcome to Standard Garden's theme system. This guide shows you how to customize your garden's appearance.

## The Philosophy

Standard Garden believes **beauty should be default**. You shouldn't have to choose 10 colors, pick fonts, or configure layouts. Just pick **one color**, and we handle the rest.

This is "Apple" design philosophy: constrained but perfect.

## Quick Start

### Option 1: Use a Standard (Recommended)

Apply one of our six pre-designed standards to your note via frontmatter:

```markdown
---
title: My Note
theme: humanist
---

Your content here...
```

**Available Standards**:
- `international` - Swiss minimalism (Helvetica, grid-based, sharp)
- `technical` - Blueprint precision (Monospace, graph paper, safety orange)
- `humanist` - Warm elegance (Serifs, cream paper, soft corners)
- `editorial` - Newspaper authority (High contrast, drop caps)
- `academic` - Journal style (Aged paper, sidenotes, annotations)
- `gallery` - Museum invisibility (Receded UI, content-first)

### Option 2: Pick Your Signal Color

Define your accent color, and the system generates a harmonious palette:

```markdown
---
title: My Note
theme_signal: "#7a5a2e"  # Clay brown
---
```

The system will automatically create:
- **Red** for errors (same lightness/vibrancy, different hue)
- **Yellow** for warnings
- **Green** for success
- **Blue** for links
- **Purple** for special actions

All mathematically derived from your one choice.

## Advanced Customization

### Custom Theme Properties

For power users who want fine control, use flat `theme_*` properties:

```markdown
---
title: My Note
theme_paper: "#fdfcf3"       # Cream background
theme_ink: "#2b2b2b"         # Soft black text
theme_signal: "#d65d0e"      # Safety orange accent
theme_font_header: "Inter"   # Custom heading font
theme_font_text: "Georgia"   # Custom body font
---
```

### Available Theme Properties

**Colors (The Soul)**:
- `theme_paper` - Background surface
- `theme_ink` - Text color
- `theme_signal` - Accent color (links, buttons)
- `theme_wash` - Muted/secondary text
- `theme_rule` - Borders and dividers

**Typography (The Voice)**:
- `theme_font_header` - Title font
- `theme_font_text` - Main text font
- `theme_font_machine` - Code/UI font

**Spacing (The Rhythm)**:
- `theme_rhythm` - Vertical spacing unit
- `theme_measure` - Reading width
- `theme_corner` - Border radius

**Note:** You can also use CSS custom properties directly (e.g., `theme_optical-ratio`, `theme_line-width`) for more advanced control.

## Color Science: OKLCH Explained

Standard Garden uses **OKLCH color space**, which works like the human eye (unlike HSL which is broken).

**What happens when you pick a color:**
1. We extract its **Lightness** (how bright)
2. We extract its **Chroma** (how vibrant)
3. We extract its **Hue** (what color)

Then we **keep Lightness and Chroma constant**, but **rotate the Hue** to generate semantic colors.

**Example**:
- You pick: Pastel Pink (`oklch(0.8 0.15 350)`)
- Error color: Pastel Red (`oklch(0.8 0.15 25)`) - same lightness, same vibrancy
- Success: Pastel Green (`oklch(0.8 0.15 145)`)

Your **vibe is preserved mathematically**. No ugly combinations possible.

## Dark Mode

Standard Garden's dark mode is intelligent. It doesn't just invert colors - it **preserves temperature**.

**Example**:
- Light mode: Warm cream (`oklch(0.95 0.02 70)`)
- Dark mode: Warm charcoal (`oklch(0.2 0.02 70)`)

Notice: Same hue (70°), different lightness. This makes dark mode feel like "night-time in your specific place" rather than generic computer dark mode.

**Dark mode is automatic** based on system preference. You don't need to configure anything.

## User Preferences

Override system defaults with data attributes:

**Force Dark Mode**:
```html
<html data-preference="inverse">
```

**Force Light Mode**:
```html
<html data-preference="light">
```

**High Contrast Mode**:
```html
<html data-preference="contrast">
```
- Makes muted text fully black/white
- Thickens borders
- Removes rounded corners

**Accessibility Mode**:
```html
<html data-preference="accessible">
```
- Maximum contrast ratios
- Enhanced semantic colors
- WCAG AAA compliant

## Examples

### Example 1: Warm Humanist Note

```markdown
---
title: A Cozy Recipe
theme: humanist
theme_signal: "#7a5a2e"  # Clay brown
---

Grandma's Pie Crust

This recipe has been in our family for three generations...
```

Result: Cream background, serif typography, warm brown accent, soft corners.

---

### Example 2: Technical Documentation

```markdown
---
title: API Reference
theme: technical
theme_signal: "#ff9500"  # Safety orange
---

## Authentication

Use Bearer tokens in the Authorization header...
```

Result: Blueprint blue background, monospace fonts, graph paper aesthetic, orange highlights.

---

### Example 3: Minimalist Essay

```markdown
---
title: On Simplicity
theme: international
theme_signal: "#ff3b30"  # International orange
---

In 1957, the Swiss designer...
```

Result: Pure white, Helvetica, grid-based, sharp edges, Swiss precision.

---

## Tips

1. **Start with a Standard** - They're carefully designed. Try them before customizing.
2. **Pick One Color** - Let the system generate the rest. Trust the math.
3. **Test Dark Mode** - Your color choice affects how dark mode looks.
4. **Use Semantic Colors** - `--pigment-green` for success, not arbitrary greens.
5. **Respect the Rhythm** - Use multiples of `--rhythm` for spacing.

## Philosophy

> "A garden grows best when you plant one seed at a time, not when you throw a bag of mixed seeds and hope for beauty."

Standard Garden's theme system follows this principle. One choice, infinite harmony.

## Need Help?

- View live examples: Visit `/theme-demo`
- Read the code: `apps/web/src/styles/standard-garden.css`
- Join the community: GitHub Discussions

---

**The Standard Garden Protocol v1.0**  
*The Constitution of Style. It protects the vibe.*
