# Standard Markdown Plugins

This directory contains all remark (Markdown AST) and rehype (HTML AST) plugins for the Standard Framework.

## Structure

```
plugins/markdown/
├── index.js          # Barrel export for all plugins
├── remark/           # Markdown AST transformation plugins
│   ├── backlinks.js       # Wiki-style [[linking]] with bidirectional tracking
│   ├── escape-code.js     # Protect code blocks from other transformations
│   ├── fix-dates.js       # Normalize date fields in frontmatter
│   ├── frontmatter-defaults.js  # Apply default frontmatter values
│   ├── obsidian-links.js  # Convert Obsidian-style links
│   ├── standard.js        # Core Standard features (highlights, comments)
│   ├── syntax.js          # Enhanced code block processing
│   └── tags.js            # Tag extraction and processing
└── rehype/           # HTML AST transformation plugins
    ├── standard.js        # HTML enhancements (table wrapping, link processing)
    └── typography.js      # Classical typography rules (smart quotes, etc.)
```

## Usage

### Direct Import

```javascript
import { remarkStandard, rehypeTypography } from '@stnd/astro/plugins/markdown';
```

### Using Helper Functions

```javascript
import { getDefaultRemarkPlugins, getDefaultRehypePlugins } from '@stnd/astro/plugins/markdown';

const remarkPlugins = getDefaultRemarkPlugins(config);
const rehypePlugins = getDefaultRehypePlugins(config);
```

### Individual Plugin Import

```javascript
import remarkBacklinks from '@stnd/astro/plugins/markdown/remark/backlinks';
import rehypeTypography from '@stnd/astro/plugins/markdown/rehype/typography';
```

## Plugin Descriptions

### Remark Plugins (Process Markdown)

- **remarkTags**: Extracts and processes tags from markdown content
- **remarkStandard**: Core Standard features including:
  - Highlights: `==text==` → `<mark>text</mark>`
  - Comments: `%% text %%` → removed from output
  - Comment callouts: `> [!comment]` → removed from output
- **remarkEscapeCode**: Protects code blocks from being transformed by other plugins
- **remarkFixDates**: Normalizes date fields in frontmatter (published, updated, etc.)
- **remarkObsidianLinks**: Converts Obsidian-style `[[links]]` to standard markdown links
- **remarkBacklinks**: Implements bidirectional wiki-style linking with graph generation
- **remarkSyntax**: Enhanced code block processing with language detection and metadata
- **remarkFrontmatterDefaults**: Applies default frontmatter values based on configuration

### Rehype Plugins (Process HTML)

- **rehypeStandard**: HTML enhancements including:
  - Wrapping tables in scrollable containers
  - Adding security attributes to external links (`target="_blank"`, `rel="noopener noreferrer"`)
  - HTMX preloading for internal links
  - Disabling HTMX for external links
- **rehypeTypography**: Classical typography rules:
  - Smart quotes (locale-aware for EN, FR, DE, ES, IT)
  - En-dash and em-dash conversion
  - Proper punctuation spacing
  - Orphan and widow prevention
  - French typography rules (thin spaces before punctuation)

## Philosophy

These plugins embody the Standard Framework's core principles:

1. **Beauty by Default**: Typography and formatting are applied automatically
2. **Classical Precision**: 500 years of typographic tradition in code
3. **Zero Configuration**: Sensible defaults that work out of the box
4. **Progressive Enhancement**: Features degrade gracefully
5. **Clean Architecture**: Each plugin has a single, clear responsibility

## Development

When adding new plugins:

1. Place remark plugins in `remark/` directory
2. Place rehype plugins in `rehype/` directory
3. Export from `index.js` for discoverability
4. Update this README with plugin description
5. Add to helper functions if it should be in the default set

## Migration from Old Structure

This directory was created by consolidating plugins that were previously scattered in:
- `astro/remark/` → `plugins/markdown/remark/`
- `astro/rehype/` → `plugins/markdown/rehype/`

This improves:
- **Discoverability**: All markdown plugins in one place
- **Reusability**: Not tied to Astro-specific paths
- **Clarity**: Clear separation from framework integration code
- **Maintainability**: Easier to understand and modify

All import paths have been updated throughout the codebase.
