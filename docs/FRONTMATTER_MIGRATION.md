# Frontmatter Breaking Change: Only `theme_*` Format Supported

## What Changed?

Standard Garden now **only** supports the flat `theme_*` properties format for frontmatter customization. All backward compatibility has been removed.

### New Format (Only Supported Format)
```yaml
---
title: "My Note"
theme_ink: "#1a1a1a"
theme_paper: "#fffef9"
theme_signal: "#d65d0e"
theme_font: "Georgia"
---
```

### Old Formats (NO LONGER SUPPORTED)
```yaml
# ❌ Nested format - NO LONGER WORKS
---
title: "My Note"
style:
  ink: "#1a1a1a"
  paper: "#fffef9"
---

# ❌ Old flat format - NO LONGER WORKS
---
title: "My Note"
stdn-ink: "#1a1a1a"
sdtn-paper: "#fffef9"
---
```

## Why This Change?

**Problem:** The nested `style:` object format isn't widely supported by YAML parsers. The old `stdn-*` format was inconsistent and confusing.

**Solution:** Clean break to a single, universally-supported flat format with clear naming: `theme_*`

## Migration Required

⚠️ **BREAKING CHANGE** - You must manually update your notes.

### For Each Note with Custom Styling

1. Find notes with `style:` or `stdn-*` / `sdtn-*` properties
2. Convert them to `theme_*` format
3. Remove old properties

**Example migration:**
```yaml
# Before
---
title: "My Recipe"
style:
  ink: "#2b2b2b"
  paper: "#f0f0f0"
  signal: "#d65d0e"
---

# After
---
title: "My Recipe"
theme_ink: "#2b2b2b"
theme_paper: "#f0f0f0"
theme_signal: "#d65d0e"
---
```

## Available Properties

All the same customizations are available, just with the `theme_` prefix:

| Property | Description | Example |
|----------|-------------|---------|
| `theme_ink` | Text color | `"#1a1a1a"` |
| `theme_paper` | Background color | `"#fffef9"` |
| `theme_signal` | Accent color (generates full palette) | `"#d65d0e"` |
| `theme_font` | Body font | `"Georgia"` |
| `theme_font_header` | Heading font | `"Inter"` |
| `theme_font_text` | Body text font | `"Georgia"` |
| `theme_rhythm` | Line height / spacing | `"1.5"` |
| `theme_optical-ratio` | Typography scale | `"1.414"` |
| `theme_line-width` | Reading width | `"60ch"` |

You can also use any CSS custom property directly, e.g., `theme_corner`, `theme_wash`, etc.

## Finding Affected Notes

Search your notes for:
- `style:` (nested format)
- `stdn-` or `sdtn-` (old flat format)

Replace with `theme_*` format.

## Questions?

- **Q: Will my old notes stop working?**
  A: Yes. Notes with `style:` or `stdn-*` properties will not apply custom styling until migrated.

- **Q: Do I have to migrate right away?**
  A: Only if those notes use custom styling. The `theme:` property for choosing a temperament still works.

- **Q: What about the default styling?**
  A: Default styling and the six temperaments (international, technical, humanist, etc.) work exactly the same. Only custom `style:` overrides need migration.

---

**Standard Garden Protocol v2.0**  
*January 2026 - Clean Break*
