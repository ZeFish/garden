# Using View Transitions, Server Islands, and Content Layer

This guide shows developers how to use the new persistence features in Standard Garden.

## View Transitions

### Basic Usage

Add transition directives to any Astro component:

```astro
<div transition:animate="fade">
  This element fades in/out during navigation
</div>
```

### Named Transitions (Morphing)

Create morphing animations between pages:

```astro
<!-- In list page (NoteCard.astro) -->
<h3 transition:name={`note-title-${note.id}`}>
  {note.title}
</h3>

<!-- In detail page ([slug].astro) -->
<h1 style="view-transition-name: note-title-${note.id}">
  {note.title}
</h1>
```

The title will smoothly morph from the list into the detail page.

### Persistent Components

Keep components alive across navigation:

```astro
<div id="my-component" transition:persist="my-component">
  <MyComponent client:load />
</div>
```

The component state is preserved - no re-initialization.

### Available Animations

- `fade` - Opacity transition
- `slide` - Slide in/out
- `initial` - No animation (instant)
- `none` - Disable transitions

### Custom Animations

Define custom CSS animations:

```css
@keyframes my-animation {
  from { transform: scale(0.95); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}

::view-transition-new(my-element) {
  animation: 300ms ease-out my-animation;
}
```

### Accessibility

Always respect reduced motion:

```css
@media (prefers-reduced-motion: reduce) {
  ::view-transition-new(*),
  ::view-transition-old(*) {
    animation: none !important;
  }
}
```

---

## Server Islands

### Creating a Server Island

1. Create an Astro component:

```astro
---
// MyIsland.astro
export interface Props {
  data: string;
}

const { data } = Astro.props;

// This code runs on the server AFTER the page renders
const result = await expensiveCalculation(data);
---

<div class="my-island">
  <p>{result}</p>
</div>
```

2. Use with `server:defer`:

```astro
---
import MyIsland from '../components/MyIsland.astro';
---

<!-- Static content loads first -->
<article>
  <h1>My Article</h1>
  <p>This content is instant from CDN</p>
</article>

<!-- Dynamic content streams in later -->
<MyIsland data="something" server:defer>
  <div slot="fallback">
    Loading...
  </div>
</MyIsland>
```

### Fallback Slots

Always provide a fallback for better UX:

```astro
<ServerIsland server:defer>
  <div slot="fallback" class="skeleton">
    <!-- Loading state -->
  </div>
</ServerIsland>
```

### When to Use Server Islands

**Good Use Cases:**
- Personalized content (user-specific data)
- Real-time data (live counts, status)
- Expensive calculations (heavy queries)
- Third-party API calls

**Bad Use Cases:**
- Static content (use regular components)
- Critical above-fold content (users wait)
- Simple data (just inline it)

### Performance Tips

1. **Keep islands small** - Only defer what's necessary
2. **Use loading states** - Show skeletons, not blank space
3. **Cache when possible** - Even islands can cache
4. **Consider edge cases** - What if the island fails?

---

## Content Layer API

### Current Setup

Content collections are configured in `src/content/config.ts`:

```typescript
import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const docs = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './content' }),
  schema: z.object({
    title: z.string(),
    theme: z.enum(['garden', 'technical', 'humanist', 'editorial']).optional(),
  }),
});

export const collections = { docs };
```

### Using Collections

```astro
---
import { getCollection, getEntry } from 'astro:content';

// Get all entries
const allDocs = await getCollection('docs');

// Get a specific entry
const manual = await getEntry('docs', 'manual');
---

{allDocs.map(doc => (
  <article>
    <h2>{doc.data.title}</h2>
    <div set:html={doc.body} />
  </article>
))}
```

### Future: R2 Loader

When the R2 loader is implemented:

```typescript
import { r2Loader } from './lib/loaders/r2';

const notes = defineCollection({
  loader: r2Loader({ 
    bucket: 'standard-garden-notes',
    prefix: 'public/'
  }),
  schema: z.object({
    title: z.string(),
    content: z.string(),
  }),
});
```

Then use exactly the same API:

```astro
---
const allNotes = await getCollection('notes');
---
```

The code doesn't care if content comes from local files, R2, or a database.

### Benefits

1. **Type Safety** - Zod schemas catch errors at build time
2. **Unified API** - Same code for all sources
3. **Optimization** - Astro can optimize queries
4. **Flexibility** - Easy to change sources

---

## Real-World Examples

### Example 1: Smooth Navigation

```astro
---
// Base.astro
---
<html>
  <head>
    <ClientRouter />
  </head>
  <body transition:animate="fade">
    <nav transition:persist="navigation">
      <!-- Nav stays alive -->
    </nav>
    <main transition:animate="slide">
      <slot />
    </main>
  </body>
</html>
```

### Example 2: Progressive Loading

```astro
---
// NotePage.astro
import NoteMetadata from '../components/NoteMetadata.astro';
---

<!-- Instant: Cached static content -->
<article set:html={content} />

<!-- Later: Dynamic metadata -->
<NoteMetadata 
  noteId={id}
  server:defer
>
  <div slot="fallback">
    <div class="skeleton-line"></div>
  </div>
</NoteMetadata>
```

### Example 3: Morphing List to Detail

```astro
---
// NoteCard.astro
---
<article>
  <h3 transition:name={`title-${note.id}`}>
    <a href={`/notes/${note.slug}`}>
      {note.title}
    </a>
  </h3>
</article>
```

```astro
---
// [slug].astro
---
<article>
  <h1 style="view-transition-name: title-{note.id}">
    {note.title}
  </h1>
  <div set:html={note.content} />
</article>
```

When you click the card, the title smoothly morphs from h3 to h1.

---

## Debugging

### View Transitions Not Working?

1. Check ClientRouter is in `<head>`
2. Verify transition names match exactly
3. Check browser console for errors
4. Test in a modern browser (Chrome 111+)

### Server Islands Not Loading?

1. Check `server:defer` is spelled correctly
2. Verify component has no client directives
3. Check network tab - should see streaming response
4. Ensure fallback slot is provided

### Content Collections Not Found?

1. Run `npm run build` to generate types
2. Check `src/content/config.ts` exists
3. Verify collection name matches
4. Restart dev server

---

## Browser Support

### View Transitions
- Chrome 111+
- Edge 111+
- Safari 18+ (iOS 18+)
- Firefox: In development

Falls back to instant navigation in older browsers.

### Server Islands
- Works in all browsers
- Requires JavaScript enabled
- Degrades to inline rendering if needed

### Content Layer API
- Build-time feature (universal support)
- No browser requirements

---

## Performance Checklist

- [ ] Use `transition:persist` for heavy components
- [ ] Add transition names for important elements
- [ ] Provide loading states for Server Islands
- [ ] Keep islands small and focused
- [ ] Test on slow connections
- [ ] Check Lighthouse scores
- [ ] Measure Core Web Vitals

---

## Common Patterns

### Pattern: Persistent Command Palette

```astro
<div id="command-palette" transition:persist="command-palette">
  <CommandPalette client:load />
</div>
```

### Pattern: Contextual Metadata

```astro
<article>{staticContent}</article>
<MetadataBar server:defer>
  <Skeleton slot="fallback" />
</MetadataBar>
```

### Pattern: Smooth Theme Transitions

```astro
<body 
  data-theme={theme}
  transition:animate="fade"
>
  <slot />
</body>
```

---

## Further Reading

- [Astro View Transitions Docs](https://docs.astro.build/en/guides/view-transitions/)
- [Server Islands RFC](https://github.com/withastro/roadmap/discussions/757)
- [Content Layer API Docs](https://docs.astro.build/en/reference/content-loader-reference/)

---

*Last updated: 2025-01-20*
