/**
 * Astro Content Collections Configuration
 * 
 * This file defines custom loaders for Standard Garden's content sources:
 * 1. Local markdown files (for docs, manual, etc.)
 * 2. R2 bucket (for user-generated notes) - FUTURE ENHANCEMENT
 * 3. D1 database (current primary storage)
 * 
 * Note: Full R2 integration is a future enhancement. For now, we define
 * the structure to make future migration easier.
 */

import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

/**
 * Local Documentation Collection
 * Static markdown files in /content directory
 */
const docs = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './content' }),
  schema: z.object({
    title: z.string().optional(),
    theme: z.preprocess(
      (value) => {
        // Normalize empty/whitespace strings to undefined (consistent with garden schema)
        if (typeof value === 'string' && value.trim().length === 0) {
          return undefined;
        }
        return value;
      },
      z.string().min(1).optional(),
    ),
    visibility: z.enum(['public', 'private', 'unlisted']).optional(),
    // CSS custom properties (stdn-* variables)
    'stdn-note-class': z.string().optional(),
    'data-theme': z.string().optional(),
  }),
});

/**
 * Notes Collection (Database + Future R2)
 * 
 * Currently: Notes are stored in D1 database and accessed via API
 * Future: Will use custom R2 loader to treat R2 as content source
 * 
 * This collection structure is defined for future use but not yet
 * actively loaded. The [slug].astro page still uses API calls.
 */
const notes = defineCollection({
  // Future: Replace with custom R2 loader
  // loader: r2Loader({ bucket: 'standard-garden-notes' }),
  loader: glob({ pattern: '**/*.md', base: './content' }), // Temporary placeholder
  schema: z.object({
    title: z.string(),
    content: z.string().optional(),
    theme: z.preprocess(
      (value) => {
        // Normalize empty/whitespace strings to undefined (consistent with garden schema)
        if (typeof value === 'string' && value.trim().length === 0) {
          return undefined;
        }
        return value;
      },
      z.string().min(1).optional(),
    ),
    visibility: z.enum(['public', 'private', 'unlisted']).default('public'),
    owner_id: z.number().optional(),
    username: z.string().optional(),
    nano_id: z.string().optional(),
    slug: z.string().optional(),
    created_at: z.coerce.date().optional(),
    updated_at: z.coerce.date().optional(),
    expires_at: z.coerce.date().optional().nullable(),
  }),
});

export const collections = {
  // docs,
  // notes,
};
