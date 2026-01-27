import { z } from 'zod';

/**
 * Standard Data Schemas
 * These schemas define the strict "shape" of data allowed in the system.
 * Used by both Frontend (Forms) and Backend (API Validation).
 */

// --- PRIMITIVES ---

// A valid slug (URL-safe string)
// "my-cool-note" is valid. "My Note!" is invalid.
const Slug = z.string()
  .min(3, "Slug must be at least 3 characters")
  .max(100, "Slug is too long")
  .regex(/^[a-z0-9-]+$/, "Slug must be lowercase, numbers, and dashes only");

// --- NOTES (The Core Atom) ---

/**
 * Standard Garden Protocol v1.0 - Frontmatter Schema
 * The definitive schema for note frontmatter.
 * Zero-Config by default, Infinitely Flexible if you touch it.
 */
export const NoteSchema = z.object({
  // === 1. IDENTITY (The Basics) ===
  // If missing, we auto-generate from the filename or first line.
  title: z.string().min(1, "Title is required").max(150, "Title is too long"),
  slug: Slug.optional(), // Optional: Overrides default URL
  date: z.string().optional(), // Optional: Sorting date (Defaults to 'now')
  tags: z.array(z.string()).optional(), // Optional: Hints for the AI Librarian

  // === 2. CONTROL (The Gate) ===
  // The only three states of matter.
  // If missing, it stays local (Draft).
  visibility: z.enum(['public', 'unlisted', 'private']).default('public'),

  // === 3. THE PRESS (The Vibe) ===
  // Which theme renders this note?
  // Standard Garden provides 6 defaults: international, technical, humanist, editorial, academic, gallery
  // But users can specify any custom theme name (e.g., 'forest', 'ocean', 'midnight')
  // If missing, we guess based on content (e.g. lots of math = academic). Unknown/unsupported themes fall back to 'international' for rendering.
  theme: z.preprocess(
    (value) => {
      // Frontmatter and forms often send "" for "no value"; normalize that to undefined
      if (typeof value === 'string' && value.trim().length === 0) {
        return undefined;
      }
      return value;
    },
    z.string().min(1).optional(),
  ),

  // === 4. SOVEREIGN STYLE (The Override) ===
  // Optional: Brand your note.
  // We use the new "Soul" naming convention.
  style: z.object({
    ink: z.string().optional(),      // Text Color
    paper: z.string().optional(),    // Background Color
    signal: z.string().optional(),   // Accent/Action Color (Spectrum generated from this)
    font: z.string().optional(),     // Body Font Override
    rhythm: z.string().optional(),   // Line Height / Spacing Scale
  }).optional(),

  // === 5. ACADEMIC EXTRAS (The Scholar) ===
  // Only needed if theme is 'academic'
  abstract: z.string().optional(),   // A brief summary
  bibliography: z.string().optional(), // Optional: Link to a file

  // === 6. CONTENT LANGUAGE (The Typography) ===
  // The language of the NOTE CONTENT itself (affects quotes, spacing, punctuation)
  // This is separate from the UI language (menus, buttons)
  // For example: French user (UI: fr) writes an English note (content lang: en)
  lang: z.enum(['en', 'fr', 'de', 'it', 'es']).optional().default('en'),
  
  // === LEGACY / INTERNAL ===
  content: z.string().default(""), // Empty content is allowed (drafts)
});

// For updating, we make everything optional except the content might be partial
export const UpdateNoteSchema = NoteSchema.partial();

// --- AUTHENTICATION ---

export const AuthRequestSchema = z.object({
  email: z.string().email("Invalid email address").transform(e => e.toLowerCase()),
});

export const AuthVerifySchema = z.object({
  email: z.string().email(),
  code: z.string().length(6, "Code must be 6 digits").regex(/^\d+$/, "Code must be numbers only"),
});

// --- API RESPONSES ---
// Use these to type-check your API responses if using TypeScript later

export const ErrorResponse = z.object({
  success: z.literal(false),
  error: z.string(),
  details: z.any().optional(),
});

export const SuccessResponse = z.object({
  success: z.literal(true),
  data: z.any(),
});
