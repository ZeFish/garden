# Meta Layout Consolidation

**Date**: 2026-01-15
**Issue**: [Put some love into the MetaLayout found in the plugin](https://github.com/ZeFish/Standard-Garden/issues/XX)

## Summary

Successfully consolidated the meta implementations from `apps/web/src/landscape/Sky.astro` and `apps/standard/astro/layouts/Meta.astro` into a single, universal Meta layout component.

## What Changed

### Before
- **`apps/standard/astro/layouts/Meta.astro`**: Generic meta layout for Standard framework projects
- **`apps/web/src/landscape/Sky.astro`**: Garden-specific meta implementation with additional features

### After
- **`apps/standard/astro/layouts/Meta.astro`**: Universal meta layout supporting both generic and Garden-specific usage
- **`apps/web/src/landscape/Sky.astro`**: ❌ Removed (no longer needed)

## Features

The enhanced `Meta.astro` now supports:

### Generic Props (Backward Compatible)
- `frontmatter` - Page frontmatter data
- `site` - Site configuration
- `page` - Page data
- `title` - Page title
- `description` - Meta description
- `image` - Open Graph image
- `created` - Creation date
- `modified` - Modification date
- `tags` - Content tags
- `securityHeaders` - Security header configuration

### Garden-Specific Props (New)
- `note` - Note object with `toViewModel()` method
- `rssFeedUrl` - Custom RSS feed URL
- `rssFeedTitle` - Custom RSS feed title
- `enableClientRouter` - Enable Astro view transitions (default: false)
- `injectVisitorState` - Inject visitor state for Garden (default: false)

### Auto-Detection

The component automatically detects Garden context via `Astro.locals.garden` and applies Garden-specific features:

- **Garden-specific favicons** (`/assets/favicon/*` instead of `/favicons/*`)
- **Adobe Fonts integration** (Typekit)
- **Visitor preferences** (theme, colorMode, uiLanguage)
- **iOS PWA support** with safe-area-inset
- **Note metadata** from `note.toViewModel()`
- **Visitor state injection** for instant hydration

## Usage

### Generic Usage (Standard Framework)
```astro
---
import Meta from "@zefish/standard/astro/layouts/Meta";
---
<head>
  <Meta
    title="My Page"
    description="A beautiful page"
    site={site}
  />
</head>
```

### Garden Usage (Standard Garden)
```astro
---
import Meta from "@zefish/standard/astro/layouts/Meta";
---
<head>
  <Meta
    note={note}
    title={title}
    rssFeedUrl={rssFeedUrl}
    rssFeedTitle={rssFeedTitle}
    enableClientRouter={true}
    injectVisitorState={true}
  />
</head>
```

## Migration

### apps/web
- ✅ Updated `Earth.astro` to import from `@zefish/standard/astro/layouts/Meta`
- ✅ Removed `Sky.astro` (no longer needed)
- ✅ Enabled Garden features via props (`enableClientRouter`, `injectVisitorState`)

### apps/standard
- ✅ Enhanced `Meta.astro` with Garden support
- ✅ Maintained backward compatibility
- ✅ `Base.astro` continues to work without changes

## Testing

- ✅ Build completes successfully
- ✅ No TypeScript errors
- ✅ All routes compile properly
- ✅ Backward compatibility verified

## Benefits

1. **Single source of truth**: One meta implementation to maintain
2. **Reduced duplication**: No more parallel implementations
3. **Easier maintenance**: Changes in one place benefit all projects
4. **Backward compatible**: Existing Standard framework projects unaffected
5. **Auto-detection**: Garden features activate automatically when Garden context is available
6. **Flexible**: Can be used generically or with full Garden integration

## Files Changed

- `apps/standard/astro/layouts/Meta.astro` - Enhanced with Garden support
- `apps/web/src/landscape/Earth.astro` - Updated import and added Garden props
- `apps/web/src/landscape/Sky.astro` - Removed (consolidated into Meta.astro)
