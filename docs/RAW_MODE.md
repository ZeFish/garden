# Raw Mode Documentation

## Overview

Raw Mode provides **unified raw export functionality** through spores, not middleware. All raw export logic is in the spore layer, keeping the core clean.

**Supported Formats:**

1. **Route suffixes** (`/raw`, `/md`) - Browser/UI access
2. **File extensions** (`.md`, `.txt`) - API/curl access

Both formats are handled by the same spore logic integrated into the note routing layer.

## Philosophy

> *"Sometimes you just want the text. No CSS. No layout."*

Raw Mode embodies the principle of **data ownership**. Users can:
- Prove they own their data by accessing it in its raw form
- View raw markdown in the browser or download it as a file
- Enable other developers to curl their notes into scripts
- Create automated workflows with simple HTTP requests
- Use Standard Garden as a content backend for other applications

## Usage

### Browser/UI Access (Route Suffixes)

Use `/raw` and `/md` route suffixes for browser access:

```bash
# View raw content in browser (plain text)
https://standard.garden/@username/note-slug/raw
https://standard.garden/a/abc123/raw
https://standard.garden/abc123/raw

# Download as markdown file
https://standard.garden/@username/note-slug/md
https://standard.garden/a/abc123/md
https://standard.garden/abc123/md
```

**Features:**
- `/raw` - Returns `text/plain` for viewing in browser
- `/md` - Returns `text/markdown` with `Content-Disposition: attachment` to trigger download
- Accessible via Compass commands: `::raw`, `::source`, `::download`, `::md`
- Uses note title for download filename when available

### API/Curl Access (File Extensions)

Append `.md` or `.txt` to any note URL for programmatic access:

```bash
# User notes
https://standard.garden/@username/note-slug.md
https://standard.garden/@username/note-slug.txt

# Anonymous notes
https://standard.garden/a/abc123.md
https://standard.garden/a/abc123.txt

# Shortlinks (nano_id)
https://standard.garden/abc123.md
https://standard.garden/abc123.txt
```

### Response Format

- **Content-Type**: `text/plain; charset=utf-8`
- **Cache-Control**: 
  - Public notes: `public, max-age=300` (5 minutes, edge cached)
  - Private notes: `private, max-age=300` (5 minutes, browser-only cache)
- **Status Codes**:
  - `200 OK` - Note found and accessible
  - `404 Not Found` - Note doesn't exist or not accessible
  - `500 Internal Server Error` - Server error fetching content

### Examples

**Curl a note:**
```bash
curl https://standard.garden/@testuser/my-thoughts.md
```

**Download to file:**
```bash
curl https://standard.garden/@testuser/recipe.md > recipe.md
```

**Use in scripts:**
```bash
# Fetch and process markdown
CONTENT=$(curl -s https://standard.garden/@username/note.txt)
echo "$CONTENT" | grep "TODO"
```

**Integrate with other tools:**
```bash
# Convert to HTML with pandoc
curl https://standard.garden/@user/article.md | pandoc -o article.html

# Add to git-based static site
curl https://standard.garden/@user/post.md > content/posts/imported.md
```

## Security

### Permission Checks

Raw Mode respects all visibility permissions:

1. **Public notes**: Accessible to everyone
2. **Unlisted notes**: Accessible with direct link
3. **Private notes**: Only accessible to the owner

The middleware performs authentication **before** handling raw mode requests, ensuring that:
- Anonymous users can only access public/unlisted notes
- Authenticated users can access their own private notes
- Permission checks use the same logic as the web interface

### Content Source

Content is fetched from:
1. **Database** - If `content` field is populated (small notes)
2. **R2 Storage** - If `content` field is `null` or `undefined` (larger notes)

Note: Empty strings (`''`) are valid content and won't trigger R2 fetch.

This ensures consistent behavior regardless of how the note is stored.

## Implementation Details

### Spore Architecture

All raw export functionality is implemented as **spores**, not core middleware:

- **Location**: `apps/web/src/pages/[...slug].astro` (integrated into note routing)
- **Spores**: 
  - `apps/web/src/spores/raw-view.spore.js` - Provides Compass integration and documentation
  - `apps/web/src/spores/download-md.spore.js` - Provides Compass integration and documentation

### How It Works

1. Request arrives at catch-all route: `/@username/note/raw` or `/@username/note.md`
2. Route parser detects raw export format (suffix or extension)
3. Extracts note identifier and fetches via `garden.harvest()`
4. Returns appropriate response:
   - `/raw` or `.md`/`.txt` → Plain text for viewing/curl
   - `/md` → Markdown with download header

### Why Spores, Not Middleware?

Following Standard Garden's architecture principles:
- **Core stays clean**: No business logic in middleware
- **Spores are removable**: Can delete raw export without breaking core
- **Single source of truth**: All raw export logic in one place
- **No legacy shims**: Extension and route handling unified

### Format Comparison

| Feature | Route Suffixes | File Extensions |
|---------|---------------|-----------------|
| Format | `/raw`, `/md` | `.md`, `.txt` |
| View in browser | ✅ `/raw` | ✅ (plain text) |
| Trigger download | ✅ `/md` | ❌ (manual save) |
| Compass integration | ✅ | ❌ |
| Curl-friendly | ✅ | ✅ |
| Implementation | Spore in [...slug].astro | Spore in [...slug].astro |

## Use Cases

### 1. Content Backup
```bash
# Backup all your notes
for note in note1 note2 note3; do
  curl "https://standard.garden/@me/$note.md" > "backup/$note.md"
done
```

### 2. CI/CD Integration
```yaml
# .github/workflows/sync-docs.yml
- name: Fetch latest docs
  run: curl https://standard.garden/@docs/api-reference.md > docs/api.md
```

### 3. Static Site Generation
```javascript
// Fetch content from Standard Garden
const response = await fetch('https://standard.garden/@user/article.md');
const markdown = await response.text();

// Process with your SSG (Astro, Hugo, Jekyll, etc.)
```

### 4. API Integration
```python
import requests

# Fetch note content
response = requests.get('https://standard.garden/@data/metrics.md')
markdown = response.text

# Parse and use in your app
```

### 5. Version Control
```bash
# Track note changes in git
curl https://standard.garden/@me/project-notes.md > notes.md
git add notes.md
git commit -m "Update project notes"
```

## Edge Cases Handled

1. **Multiple slashes**: `/a/something/else.md` → Not handled (returns next())
2. **No extension**: `/note` → Normal Astro routing
3. **Empty content**: Returns empty response with 200 OK
4. **R2 fetch error**: Returns 500 with error message
5. **Authentication required**: Returns 404 for inaccessible notes
6. **Deleted notes**: Returns 404 (same as web interface)

## Performance

- **Single DB query**: `getNoteBySlug()` includes visibility check
- **R2 streaming**: Content fetched on-demand from edge storage (only when database content is null/undefined)
- **Edge caching**: Public notes cached for 5 minutes at edge locations
- **Browser caching**: Private notes cached for 5 minutes in browser only (not at CDN/proxy)
- **No rendering**: Bypasses markdown-to-HTML conversion
- **Empty notes**: Handled efficiently without R2 fetch

## Comparison with API

| Feature | Raw Mode | Traditional API |
|---------|----------|-----------------|
| Endpoint | Same as web URL + `.md` | `/api/notes/{id}` |
| Auth | Automatic (cookies/headers) | Requires API key |
| Format | Raw markdown | JSON response |
| Discoverability | Obvious (just add `.md`) | Requires documentation |
| Overhead | Minimal | Extra parsing layer |
| Use Case | Content access | Full CRUD operations |

## Future Enhancements

Potential improvements (not currently implemented):

- [ ] Support `.json` extension for metadata
- [ ] Add `X-Note-Metadata` headers (title, author, date)
- [ ] Support version history (`.md?version=2`)
- [ ] Add rate limiting for raw mode requests
- [ ] Support content negotiation (`Accept: text/plain`)

## Testing

Run the test script to verify URL parsing logic:

```bash
cd apps/web
node test-raw-mode.mjs
```

Expected output shows correct parsing of:
- User notes: `/@username/slug.md`
- Anonymous notes: `/a/slug.md`
- Shortlinks: `/abc123.txt`

## Related Features

- **The Press**: Renders markdown to beautiful HTML
- **Backlinks**: Raw content includes wikilinks (`[[note]]`)
- **Visibility**: Same permission model as web interface
- **API Keys**: Alternative authentication for scripts

## FAQ

**Q: Why `.txt` in addition to `.md`?**  
A: Some tools and contexts expect `.txt` for plain text. Both return the same raw markdown.

**Q: Does this work with private notes?**  
A: Yes, if you're authenticated. Use cookies or `Authorization` header.

**Q: Can I use this as a headless CMS?**  
A: Absolutely! That's the point. Write in Standard Garden, fetch from anywhere.

**Q: What about frontmatter?**  
A: It's included in the raw response. Parse it with your preferred YAML parser.

**Q: Is there rate limiting?**  
A: Not currently, but Cloudflare's edge caching reduces load significantly.

**Q: What if the note is in R2 storage?**  
A: The middleware automatically fetches from R2 if needed. Transparent to the user.

---

**Last Updated**: 2025-01-14  
**Implemented**: 
- v0.19.0 - Extension-based access (`.md`, `.txt`)
- v0.19.1 - Route-based access (`/raw`, `/md`) as spores  
**Author**: Standard Garden Team
