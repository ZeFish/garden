# ShortLink Support

Standard Garden now supports shortlinks via `stdn.gd` domain!

## What is ShortLink?

ShortLink provides a shorter, memorable URL format for sharing notes:

- **Long URL**: `https://standard.garden/@francis/my-first-note`
- **Short URL**: `https://stdn.gd/abc1234`

## How It Works

### 1. URL Structure

Every note now has two URL formats:

```javascript
{
  url: {
    slug: "https://standard.garden/@francis/my-first-note",  // Full, descriptive URL
    nano: "https://stdn.gd/abc1234"                          // Short, shareable URL
  }
}
```

### 2. Automatic Redirects

When you access a note via its nano_id (e.g., `/abc1234`), the system automatically redirects to the proper long URL format (`/@username/slug`).

This ensures:
- **SEO benefits**: Search engines see the descriptive slug
- **User experience**: Readers get readable URLs in their browser
- **Shareability**: Short links are easy to share via social media or messaging

### 3. Anonymous Notes

Anonymous notes (owner_id = 1) use the `/a/` prefix:
- **Long URL**: `https://standard.garden/a/xyz5678`
- **Short URL**: `https://stdn.gd/xyz5678`

No redirect happens for anonymous notes since they don't have a username/slug format.

## Implementation Details

### Modified Files

1. **`apps/web/src/lib/shared/urls.js`**
   - Enhanced `enhanceNoteWithUrl()` to return `url.slug` and `url.nano`
   - Maintains backward compatibility with `constructNoteUrl()`

2. **`apps/web/src/repositories/NoteRepository.ts`** (migrated from `core/notes/data.js`)
   - Updated `getNoteBySlug()` to fetch username via JOIN
   - Required for redirect logic to construct proper URLs

3. **`apps/web/src/pages/[...slug].astro`**
   - Added redirect logic: bare nano_id → `/@username/slug`
   - Uses 301 (Permanent) redirect for SEO

4. **`apps/web/src/components/NoteCard.astro`**
   - Updated to use `note.url?.slug` instead of `note.url`

5. **`apps/web/src/pages/mycelium.astro`**
   - Updated to use `note.url?.slug` instead of `note.url`

6. **`apps/web/src/lib/api.js`** (deprecated)
   - Updated for backward compatibility

### Redirect Logic

The redirect only happens when:
1. URL is a single segment (e.g., `/abc1234`)
2. Note has a username and slug (not anonymous)
3. The identifier matches the nano_id

```javascript
if (segments.length === 1 && apiData.username && apiData.slug && apiData.nano_id === identifier) {
  const properUrl = `/@${apiData.username}/${apiData.slug}`;
  return Astro.redirect(properUrl, 301);
}
```

## Usage Examples

### In Code

```javascript
// Fetching a note returns both URLs
const note = await getNoteBySlug(db, "abc1234", userId);

console.log(note.url.slug);  // https://standard.garden/@francis/welcome
console.log(note.url.nano);  // https://stdn.gd/abc1234
```

### In Templates

```astro
<!-- Long URL for display -->
<a href={note.url.slug}>{note.title}</a>

<!-- Short URL for sharing -->
<button onclick="copyToClipboard('{note.url.nano}')">Share</button>
```

## Benefits

1. **Cleaner sharing**: Short URLs fit better in tweets, messages
2. **SEO friendly**: Long URLs contain descriptive slugs
3. **User choice**: Share either format based on context
4. **Backward compatible**: Old code still works

## Testing

All URL structure tests pass:
- ✅ User notes with username/slug
- ✅ Anonymous notes
- ✅ Users without usernames
- ✅ Helper functions (getShortUrl, getLongUrl)
- ✅ Backward compatibility

## Future Enhancements

Potential improvements:
- Custom short domains per user (e.g., `francis.link/abc`)
- QR code generation for short URLs
- Analytics tracking for short link usage
- Expiring short links for temporary sharing
