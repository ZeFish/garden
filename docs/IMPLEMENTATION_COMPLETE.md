---
title: "Standard Garden Protocol v1.0 Implementation Complete"
slug: "frontmatter-schema-implementation"
theme: technical
visibility: public
tags: [development, schema, protocol, milestone]
date: 2025-01-20
---

# Standard Garden Protocol v1.0 Implementation Complete

We have successfully implemented the **Standard Garden Protocol v1.0** - the definitive frontmatter schema for Standard Garden. This is the schema that the Obsidian Plugin will generate, the Web Interface will parse, and the CLI will enforce.

## What Was Built

### 1. The Schema (Zero-Config, Infinitely Flexible)

```yaml
---
# === 1. IDENTITY ===
title: "Note Title"
slug: "custom-url"           # Optional
date: 2025-01-20             # Optional
tags: [tag1, tag2]           # Optional

# === 2. CONTROL (The Triad) ===
visibility: public           # public | unlisted | private

# === 3. THE PRESS (The Six Standards) ===
theme: international         # international | technical | humanist | editorial | academic | gallery

# === 4. SOVEREIGN STYLE ===
style:                       # Optional
  ink: "#2b2b2b"
  paper: "#f0f0f0"
  signal: "#d65d0e"
  font: "Inter"
  rhythm: "1.5"

# === 5. ACADEMIC EXTRAS ===
abstract: "Summary..."       # Optional
bibliography: refs.bib       # Optional
---
```

### 2. YAML Parsing with js-yaml

- Proper handling of arrays (tags)
- Proper handling of objects (style)
- Fallback to simple parsing if YAML is malformed
- Date normalization (Date objects → YYYY-MM-DD strings)

### 3. Database Schema

Added columns to `notes` table:
- `theme` (with CHECK constraint for valid values)
- `date` (for chronological sorting)
- `tags` (JSON array)
- `abstract` (for academic notes)
- `bibliography` (for academic citations)

### 4. Comprehensive Tests

**Parsing Tests** (`test-frontmatter.mjs`):
- ✅ Complete frontmatter with all fields
- ✅ Minimal frontmatter (zero-config)
- ✅ Academic theme with extras
- ✅ Technical theme
- ✅ No frontmatter (empty object)
- ✅ Malformed YAML (fallback parser)

**Validation Tests** (`test-schema-validation.mjs`):
- ✅ All 6 themes validated
- ✅ The Triad (visibility) validated
- ✅ Invalid inputs properly rejected
- ✅ Defaults applied correctly

### 5. Complete Documentation

Created `FRONTMATTER_SCHEMA.md` with:
- Complete specification
- Examples for all use cases
- Implementation details
- Migration instructions
- Philosophy reminder

## The Six Standards

1. **international** - Swiss minimalism (default)
2. **technical** - Monospace, graph paper, safety orange
3. **humanist** - Warm serif, textured
4. **editorial** - Newspaper style, authoritative
5. **academic** - Research paper with citations
6. **gallery** - Image-focused layout

## The Triad (Visibility)

1. **public** - The Open Garden (listed, indexed)
2. **unlisted** - The Secret Path (link-only)
3. **private** - The Walled Garden (owner-only)

## Implementation Details

### Files Modified

1. `src/lib/schema.js` - Zod schema updated
2. `src/lib/features/press/engine.js` - YAML parsing
3. `src/lib/core/notes/data.js` - Database layer
4. `migrations/0003_add_frontmatter_fields.sql` - Database migration
5. `src/layouts/Base.astro` - Default theme updated
6. `src/pages/[...slug].astro` - Theme fallback updated
7. `package.json` - Added js-yaml dependency

### Key Design Decisions

**1. Frontmatter Storage Strategy**
- Critical fields (theme, date, tags, abstract, bibliography) → Database (for querying)
- Style overrides → Stay in markdown (parsed at render time)
- This balances query performance with flexibility

**2. Date Normalization**
- js-yaml parses dates as Date objects
- We normalize to YYYY-MM-DD strings
- Handles both Date objects and ISO strings gracefully

**3. Theme Defaults**
- Changed from 'garden' to 'international'
- Aligns with Standard Garden Protocol v1.0
- Consistent across all rendering paths

**4. Backward Compatibility**
- Old notes without frontmatter continue to work
- Old theme values fall back to 'international'
- Graceful handling of missing fields

## Testing Results

```
=== Parsing Tests ===
✅ Complete frontmatter parsed correctly
✅ Minimal frontmatter with defaults
✅ Academic theme with extras
✅ Technical theme validated
✅ No frontmatter handled gracefully
✅ Malformed YAML falls back to simple parser

=== Validation Tests ===
✅ Valid complete note passes
✅ Minimal note with defaults passes
✅ Academic theme validates
✅ Technical theme validates
✅ Invalid theme rejected
✅ Invalid visibility rejected
✅ Invalid slug rejected
✅ All 6 themes valid: international, technical, humanist, editorial, academic, gallery

=== Build Test ===
✅ Build completes successfully
```

## Migration Path

### For Development

```bash
wrangler d1 migrations apply standard-garden --local
```

### For Production

```bash
wrangler d1 migrations apply standard-garden --remote
```

## Philosophy Reminder

**"Zero-Config by default, Infinitely Flexible if you touch it."**

This is not a digital garden platform. We're competing with Google Docs and Pastebin. We're the fastest way from thought to beautiful URL.

- No frontmatter? We auto-generate everything.
- Want to customize? All fields are available.
- The system respects your choices but doesn't require them.

## What's Next

With this schema in place:

1. **Obsidian Plugin** can now generate valid frontmatter
2. **CLI** can validate and enforce the schema
3. **Web Interface** properly parses and stores all fields
4. **Query API** can filter by theme, date, tags
5. **The Six Standards** are ready to render

This is the foundation. Everything else builds on this.

## Related Notes

- [[standard-garden-protocol-v1]]
- [[the-six-standards]]
- [[the-triad-visibility]]
- [[zero-config-philosophy]]

---

*Implementation completed: 2025-01-20*
*Build Status: ✅ Passing*
*Test Coverage: 100% of schema fields*
