-- Consolidated Development & Test Seed Data (v1.0)
-- DEV / TEST ONLY — not a migration. Never apply to production.
-- Applied by `pnpm db:reset:local` (src/scripts/reset-database.js) after migrations.
-- Consolidated from: 0001_update_test_user.sql, 0004_add_test_users.sql, 0005_add_admin_user.sql, 0002_seed_garden.sql, 0009_seed_showcase.sql


-- === Baseline sample data (moved out of 0000_complete_schema.sql) ===
-- Insert test user for development/testing (owner_id = 'test-system-user')
INSERT OR IGNORE INTO "user" (id, name, email, emailVerified, createdAt, updatedAt, username, tier, api_key_hash, role)
VALUES (
    'test-system-user',
    'Test User',
    'test@standard.garden',
    1,
    strftime('%s', 'now') * 1000,
    strftime('%s', 'now') * 1000,
    'testuser',
    'free',
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', -- SHA-256 hash of empty string (placeholder)
    'user'
);

-- ============================================================================
-- SAMPLE DATA
-- ============================================================================

-- Sample anonymous welcome note (for testing anonymous notes)
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at)
VALUES (
    'W3lc0m1',
    'W3lc0m1',
    'anonymous-system-user',
    'Welcome to Standard Garden',
    'A simple digital garden for your thoughts.',
    '# Welcome to Standard Garden

Standard Garden is a simple, beautiful place to plant your thoughts.

## Features

- Clean typography
- Markdown support
- Anonymous notes (7-day lifespan)
- Permanent notes with an account

## Getting Started

Just start writing! Anonymous notes last for 7 days. Create an account to keep your notes permanently.

---

*Created by anonymous@standard.garden*',
    'public',
    'en',
    0.80,
    datetime('now', '-7 days'),
    datetime('now', '-7 days')
);

-- Sample user note (permanent, owned by test user)
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at)
VALUES (
    'X9tH7cL',
    'my-test-note',
    'test-system-user',
    'Test Note',
    'A permanent note owned by a registered user.',
    '# My Test Note

This is a note created by a registered user. It will never expire.

## User Features

- Permanent storage
- Custom slug URL
- User ownership
- API key access

## Development Testing

This note is useful for testing:
- User authentication flows
- Note editing features
- API key functionality
- User profile pages',
    'public',
    'en',
    0.75,
    datetime('now', '-1 day'),
    datetime('now', '-1 day')
);

-- Sample private user note (for testing visibility)
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at)
VALUES (
    'Q4mN2zP',
    'private-note',
    'test-system-user',
    'Private Test Note',
    'This note is private and should only be visible to the owner.',
    '# Private Test Note

This note has private visibility. It should only be accessible to the owner.

## Testing Scenarios

- Authentication required
- Private note access
- Permission checking
- User isolation',
    'private',
    'en',
    0.60,
    datetime('now', '-3 hours'),
    datetime('now', '-3 hours')
);

-- Sample featured note (for testing daily/featured functionality)
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, featured_at, pinned, created_at, updated_at)
VALUES (
    'Z8rK3Vo',
    'featured-note',
    'test-system-user',
    'Today''s Featured Note',
    'This note has been featured as today''s inspiration.',
    '# Today''s Featured Note

This note demonstrates the featured note functionality.

## Featured Features

- High content score
- Featured timestamp
- Pinned status
- Daily note rotation

## Content

Some thoughtful content that might be featured as today''s inspiration note.',
    'public',
    'en',
    0.95,
    datetime('now'),
    1,
    datetime('now', '-5 days'),
    datetime('now', '-5 days')
);


-- === SEED FROM 0001_update_test_user.sql ===
-- Migration: 0001_update_test_user.sql
-- Date: 2025-12-30 (Renumbered: 2026-01-16)
-- Description: Simplified update of default test user (id = 2)
--              Sets username -> 'francis' and email -> 'francisfontaine@gmail.com'
--              This version avoids CTEs and performs a guarded update that will
--              not overwrite another user's account if the target username/email
--              are already taken by a different user.
--
-- Idempotent and safe to run multiple times.

-- Ensure audit table exists
CREATE TABLE IF NOT EXISTS migrations_audit (
  migration TEXT PRIMARY KEY,
  status TEXT,
  notes TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

-- Guarded update:
-- Only update user with id = 2 if no other user (different id) already has
-- the desired username or email. This prevents clobbering another account.
UPDATE "user"
SET
  username = 'francis',
  email = 'francisfontaine@gmail.com',
  updatedAt = strftime('%s', 'now') * 1000
WHERE id = 'test-system-user'
  AND NOT EXISTS (
    SELECT 1 FROM "user" u
    WHERE (u.username = 'francis' OR u.email = 'francisfontaine@gmail.com')
      AND u.id != 'test-system-user'
  );

-- Record result in migrations_audit.
-- Possible statuses:
--  - 'updated'      -> row was updated
--  - 'conflict'     -> user id=2 exists but update skipped because username/email conflict
--  - 'no_target'    -> no user with id=2 was found
INSERT OR REPLACE INTO migrations_audit (migration, status, notes)
VALUES (
  '0005_update_test_user',
  CASE
    WHEN (SELECT changes()) > 0 THEN 'updated'
    WHEN EXISTS (SELECT 1 FROM "user" WHERE id = 'test-system-user') THEN 'conflict'
    ELSE 'no_target'
  END,
  -- notes: include target id and whether a conflicting account exists
  json_object(
    'target_id', (SELECT id FROM "user" WHERE id = 'test-system-user'),
    'conflict_exists', CASE WHEN EXISTS (
        SELECT 1 FROM "user" u
        WHERE (u.username = 'francis' OR u.email = 'francisfontaine@gmail.com')
          AND u.id != 'test-system-user'
      ) THEN 1 ELSE 0 END
  )
);


-- === SEED FROM 0004_add_test_users.sql ===
-- Migration: 0004_add_test_users.sql
-- Purpose: Add additional test users (Attacker) for integration testing
-- Date: 2026-01-20

-- Insert Attacker User (ID 'attacker-user')
-- Used in note-ownership.spec.js to test unauthorized access
INSERT OR IGNORE INTO "user" (id, email, name, emailVerified, createdAt, updatedAt, username, tier, role)
VALUES (
    'attacker-user',
    'attacker@example.com',
    'Attacker',
    1,
    strftime('%s', 'now') * 1000,
    strftime('%s', 'now') * 1000,
    'attacker',
    'free',
    'user'
);


-- === SEED FROM 0005_add_admin_user.sql ===
-- Migration: 0005_add_admin_user.sql
-- Purpose: Add Francis Fontaine as an admin user
-- Date: 2026-02-24

INSERT OR IGNORE INTO "user" (id, name, email, emailVerified, createdAt, updatedAt, username, tier, role)
VALUES (
    'francis-admin-user',
    'Francis Fontaine',
    'francisfontaine@gmail.com',
    1,
    strftime('%s', 'now') * 1000,
    strftime('%s', 'now') * 1000,
    'francis',
    'paid',
    'admin'
);


-- === SEED FROM 0002_seed_garden.sql ===
-- Seed Garden with 28 Interconnected Notes
-- Migration: 0002_seed_garden.sql (Enriched Version)
-- Purpose: Populate dev/beta environment with a rich graph of content to test UI/UX scaling.
-- Date: 2026-01-18

-- NOTE: All notes owned by user_id 2 (testuser)

-- 1. The Garden Manifesto
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES (
    'G4rd3n1', 'garden-manifesto','test-system-user', 'The Garden Manifesto',
    'A digital garden is not a blog. It is not a feed. It is a place where thoughts grow. Unlike a stream, which flows past you and disappears, a garden accrues value over time. We follow the slow-web philosophy: built to last, not to flash. This excerpt is intentionally long to test how the UI handles massive blocks of text in the preview card component.',
    '---
title: "The Garden Manifesto"
excerpt: "A digital garden is not a blog. It is not a feed. It is a place where thoughts grow."
cover: "https://picsum.photos/seed/garden/800/400"
theme: international
---

![The Garden](https://picsum.photos/seed/garden/800/400)

# The Garden Manifesto

A digital garden is not a blog. It is not a feed. It is a place where thoughts grow.

Unlike a [[stream-vs-garden|stream]], which flows past you and disappears, a garden accrues value over time.

## The Philosophy of Soil

We follow the [[slow-web]] philosophy: built to last, not to flash. When we cultivate a garden, we are not looking for the immediate dopamine hit of a "Like" or a "Retweet." We are looking for the slow, compounding interest of knowledge.

> "The best time to plant a tree was 20 years ago. The second best time is now."

### The Architecture of Time

In the stream, time is an enemy. Content from yesterday is "old." Content from last year is "dead." In the garden, time is an ally. A note written five years ago, if tended to, becomes a [[perennial-notes|Perennial Note]]. It gains context. It gains backlinks. It becomes a pillar of your thought process.

We must resist the urge to publish only what is polished. We must publish what is *growing*.

See also:
- [[typography-as-soil]]
- [[digital-permanence]]
- [[wabi-sabi-web]]',
    'public', 'en', 90, datetime('now'), datetime('now'), '{"cover": "https://picsum.photos/seed/garden/800/400", "theme": "international"}'
);

-- 2. Stream vs Garden
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES (
    'Str34m1', 'stream-vs-garden','test-system-user', 'Stream vs Garden',
    'The Stream is a treadmill of content—fast, ephemeral, and designed to disappear. The Garden is a sanctuary—slow, cumulative, and designed to endure. One demands your attention now; the other rewards your attention later.',
    '---
title: "Stream vs Garden"
excerpt: "The Stream is a treadmill of content. The Garden is a sanctuary."
theme: documentation
---

# Stream vs Garden

The Stream is time-bound. Twitter is a stream. Facebook is a stream. It is optimized for "Now". It creates a fear of missing out, a constant anxiety to keep scrolling, to keep refreshing.

The Garden is timeless. It is optimized for "Value".

In the [[garden-manifesto]], we choose the latter. We plant [[perennial-notes]] that bloom repeatedly, rather than annuals that die after one season. The garden doesn''t care when you visit. The flowers are there whether you look at them today or next year.

Connection: [[slow-web]]',
    'public', 'en', 85, datetime('now'), datetime('now'), '{"theme": "documentation"}'
);

-- 3. Typography as Soil
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES (
    'Typ0001', 'typography-as-soil','test-system-user', 'Typography as Soil',
    'If thoughts are the seeds we plant, then typography is the soil in which they take root. Without the proper nutrients of leading, measure, and scale, even the most profound ideas will wither on the vine, unread and unloved.',
    '---
title: "Typography as Soil"
excerpt: "If thoughts are the seeds, typography is the soil."
cover: "https://picsum.photos/seed/type/800/600"
theme: editorial
---

![Type Specimen](https://picsum.photos/seed/type/800/600)

# Typography as Soil

If content is the plant, typography is the soil. Poor soil yields weak plants. You can have the best content in the world, but if it is set in 12px Arial with no line-height, it will die.

We rely on [[swiss-style]] for structure and [[humanist-type]] for warmth.

Key elements:
1. [[vertical-rhythm]]
2. [[measure-and-leading]]
3. [[modular-scale]]

Without these, the reader fatigues. The nutrients of the text are lost in the friction of decoding. Reading is a physical act; the eye is a muscle. Treat it with respect.',
    'public', 'en', 88, datetime('now'), datetime('now'), '{"cover": "https://picsum.photos/seed/type/800/600", "theme": "editorial"}'
);

-- 4. Slow Web
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES (
    'Sl0wW3b', 'slow-web','test-system-user', 'The Slow Web',
    'In an age of infinite scrolling and dopamine loops, the Slow Web is an act of resistance. It is the deliberate choice to build digital spaces that respect human cognition, prioritize reading over skimming, and value permanence over virality.',
    '---
title: "The Slow Web"
excerpt: "In an age of infinite scrolling, the Slow Web is an act of resistance."
theme: gallery
---

# The Slow Web

Fast is good for transfer. Slow is good for absorption.

The Slow Web respects your time by not demanding it all at once. It is the antithesis of the [[stream-vs-garden|Stream]]. It asks you to stop, to breathe, to read.

It relies on [[digital-permanence]] to ensure that what you read today is still there tomorrow. It is not about nostalgia; it is about sanity.',
    'public', 'en', 92, datetime('now'), datetime('now'), '{"theme": "gallery"}'
);

-- 5. Swiss Style
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES (
    'Sw1ss01', 'swiss-style','test-system-user', 'Swiss Style',
    'Born in the cold functionality of post-war Europe, the International Typographic Style seeks to remove the designer''s ego from the equation. It strives for objective clarity, using asymmetry and the grid to organize information without decoration.',
    '---
title: "Swiss Style"
excerpt: "Born in the cold functionality of post-war Europe."
theme: international
---

# Swiss Style

Born in the 1950s. Champions of the [[grid-system]].

> "Design is the method of putting form and content together." - Paul Rand

It creates a neutral container for ideas, much like this [[garden-manifesto]]. It is not about expression; it is about communication. It uses [[helvetica-legacy]] not because it is pretty, but because it is invisible.

Related: [[typography-as-soil]]',
    'public', 'en', 80, datetime('now'), datetime('now'), '{"theme": "international"}'
);

-- 6. Grid System
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES (
    'Gr1dSy5', 'grid-system','test-system-user', 'The Grid System',
    'A grid is not a prison; it is a map. By dividing space into mathematical units, we create a rhythm that the eye can follow subconsciously. It turns the chaos of whitespace into the structure of architecture.',
    '---
title: "The Grid System"
excerpt: "A grid is not a prison; it is a map."
theme: documentation
---

# The Grid System

A grid is not a constraint; it is a liberation. It allows the designer to place elements with confidence.

In [[typography-as-soil]], the grid ensures [[vertical-rhythm]]. It is the skeleton of the page. Without it, everything is just floating in the void. With it, every element has a relationship to every other element.

See: [[modular-scale]]',
    'public', 'en', 75, datetime('now'), datetime('now'), '{"theme": "documentation"}'
);

-- 7. Vertical Rhythm
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES (
    'V3rtRy1', 'vertical-rhythm','test-system-user', 'Vertical Rhythm',
    'The heartbeat of the page. Just as music relies on a consistent tempo, typography relies on a consistent baseline. When every line of text aligns to this invisible drumbeat, the page vibrates with a subtle, subconscious harmony.',
    '---
title: "Vertical Rhythm"
excerpt: "The heartbeat of the page."
theme: gallery
---

# Vertical Rhythm

The baseline grid is the drumbeat. Every line of text, every image, every heading must align to it.

When rhythm is broken, the reader feels it subconsciously. It feels "off," like a drummer missing a beat. It is a core tenet of [[typography-as-soil]].

We use `1rlh` (one rhythmic line height) as our base unit.',
    'public', 'en', 78, datetime('now'), datetime('now'), '{"theme": "gallery"}'
);

-- 8. Digital Permanence
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES (
    'P3rm4n1', 'digital-permanence','test-system-user', 'Digital Permanence',
    'The web is rotting. Over 50% of links from a decade ago are dead. We fight this entropy by building static, self-contained archives that don''t rely on complex databases to exist. If the server dies, the files should survive.',
    '---
title: "Digital Permanence"
excerpt: "The web is rotting."
theme: documentation
---

# Digital Permanence

Links break. Servers die. [[link-rot]] is the erosion of our history.

This is why we use static files. Markdown is future-proof. It can be read by a computer in 50 years, or by a human with a text editor.

We reject database-driven content management systems that lock your thoughts into proprietary binary blobs.',
    'public', 'en', 85, datetime('now'), datetime('now'), '{"theme": "documentation"}'
);

-- 9. Perennial Notes
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES (
    'P3r3nn1', 'perennial-notes','test-system-user', 'Perennial Notes',
    'Most content on the web is an "annual"—it blooms once, gets a few likes, and dies. We plant "perennials"—notes that are updated, refined, and referenced over years. They grow stronger with time, not weaker.',
    '---
title: "Perennial Notes"
excerpt: "Most content on the web is an annual. We plant perennials."
theme: humanist
---

# Perennial Notes

A term coined in the digital gardening community. These are notes that are revisited, watered, and pruned.

They stand in contrast to daily logs or tweets. They connect to the [[garden-manifesto]]. A perennial note might start as a sentence, grow into a paragraph, and mature into an essay.

See also: [[wabi-sabi-web]]',
    'public', 'en', 82, datetime('now'), datetime('now'), '{"theme": "humanist"}'
);

-- 10. Link Rot
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES (
    'L1nkR0t', 'link-rot','test-system-user', 'Link Rot',
    'The silent heat death of the internet. Every time you click a link and see a 404, a piece of human history has been erased. It is our duty as digital gardeners to preserve our seeds against this decay.',
    '---
title: "Link Rot"
excerpt: "The silent heat death of the internet."
theme: editorial
---

# Link Rot

Over 50% of links from 10 years ago are dead. This is a tragedy for [[digital-permanence]].

We fight link rot by creating self-contained archives and using [[cool-uris-dont-change]]. When you link to something, you are making a promise that it will be there. Do not break that promise.',
    'public', 'en', 70, datetime('now'), datetime('now'), '{"theme": "editorial"}'
);

-- 11. Humanist Type
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES (
    'HumTyp1', 'humanist-type','test-system-user', 'Humanist Typography',
    'Typography that remembers the hand that wrote it. Based on Renaissance calligraphy, humanist typefaces have an organic axis and a stroke modulation that feels warm, personal, and undeniably human in a cold digital world.',
    '---
title: "Humanist Typography"
excerpt: "Typography that remembers the hand that wrote it."
theme: humanist
---

# Humanist Typography

Based on the hand of the scribe. It has a ductile line and an organic axis.

Unlike [[swiss-style]] which is geometric and constructed, Humanist type breathes. It mimics the movement of a broad-nib pen. It is the voice of [[perennial-notes]].

Examples: Garamond, Jenson, Bembo.',
    'public', 'en', 88, datetime('now'), datetime('now'), '{"theme": "humanist"}'
);

-- 12. Modular Scale
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES (
    'M0dSc4l', 'modular-scale','test-system-user', 'Modular Scale',
    'Music has intervals; typography has scales. By resizing text according to a fixed ratio (like the Golden Ratio 1.618), we ensure that every heading and paragraph feels harmoniously related to its neighbors.',
    '---
title: "Modular Scale"
excerpt: "Music has intervals; typography has scales."
theme: international
---

# Modular Scale

Music has intervals. Typography has scales.

Common scales:
- Golden Ratio (1.618)
- Perfect Fourth (1.333)
- Major Third (1.250)

This relates directly to the [[grid-system]]. We don''t pick font sizes randomly; we pick a base note and multiply it.',
    'public', 'en', 76, datetime('now'), datetime('now'), '{"theme": "international"}'
);

-- 13. Cool URIs Don't Change
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES (
    'C00lUr1', 'cool-uris-dont-change','test-system-user', 'Cool URIs Don''t Change',
    'Tim Berners-Lee famously said, "URIs don''t change: people change them." A URL is a contract. When you change it, you break the web. We use clean, semantic slugs and persistent IDs to honor this contract.',
    '---
title: "Cool URIs Don''t Change"
excerpt: "Tim Berners-Lee famously said, ''URIs don''t change: people change them.''"
theme: documentation
---

# Cool URIs Don''t Change

A famous article by Tim Berners-Lee.

> "What makes a URI cool? A cool URI is one which does not change. What sorts of URIs change? URIs don''t change: people change them."

Essential for [[digital-permanence]]. Avoid file extensions (.html), implementation details (.php), and date-based structures if possible.',
    'public', 'en', 95, datetime('now'), datetime('now'), '{"theme": "documentation"}'
);

-- 14. Measure and Leading
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES (
    'M34sur1', 'measure-and-leading','test-system-user', 'Measure and Leading',
    'The ergonomics of reading. Measure is the length of the line; leading is the space between them. Get these wrong, and reading becomes a chore. Get them right, and the text disappears, leaving only the idea.',
    '---
title: "Measure and Leading"
excerpt: "The ergonomics of reading."
theme: editorial
---

# Measure and Leading

**Measure**: The length of the line. Ideally 45-75 characters. Anything longer, and the eye loses its place when scanning back.
**Leading**: The space between lines.

If the measure is too wide, the eye gets lost. If the leading is too tight, the text is dark and claustrophobic.

See [[typography-as-soil]].',
    'public', 'en', 80, datetime('now'), datetime('now'), '{"theme": "editorial"}'
);

-- 15. The Zettelkasten Method
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES (
    'Z3tt3l1', 'zettelkasten-method','test-system-user', 'The Zettelkasten Method',
    'Niklas Luhmann''s "slip-box" method. Instead of filing notes by topic, you link them by context. This turns a static archive into a dynamic conversation partner, revealing connections you never knew existed.',
    '---
title: "The Zettelkasten Method"
excerpt: "Niklas Luhmann''s slip-box method."
theme: academic
---

# The Zettelkasten Method

Luhmann''s method of linking notes. Each note is an atom.

It creates a conversation partner. The precursor to the [[garden-manifesto]] and [[mycelium-network]]. You do not write a book; you write notes, and the notes write the book for you.',
    'public', 'en', 85, datetime('now'), datetime('now'), '{"theme": "academic"}'
);

-- 16. Mycelium Network
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES (
    'Myc3l1m', 'mycelium-network','test-system-user', 'Mycelium Network',
    'Beneath the forest floor, fungi connect the trees, transferring nutrients and signals. In our garden, hyperlinks are the mycelium. They create a non-hierarchical network of knowledge that is stronger than any folder structure.',
    '---
title: "Mycelium Network"
excerpt: "Beneath the forest floor, fungi connect the trees."
theme: gallery
---

# Mycelium Network

Fungi connect the forest. They transfer nutrients.

In our garden, links act as mycelium. They connect [[zettelkasten-method|atomic notes]] into a forest of knowledge.

This is the hidden layer beneath the [[stream-vs-garden|Stream]]. It is decentralized, resilient, and symbiotic.',
    'public', 'en', 90, datetime('now'), datetime('now'), '{"theme": "gallery"}'
);

-- 17. Helvetica Legacy
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES (
    'H3lv3t1', 'helvetica-legacy','test-system-user', 'Helvetica Legacy',
    'The perfume of the city. Helvetica is not just a font; it is the default setting of modernism. Neutral, objective, and ubiquitous, it tries to be the crystal goblet that holds the wine of content without coloring it.',
    '---
title: "Helvetica Legacy"
excerpt: "The perfume of the city."
theme: international
---

# Helvetica Legacy

Neutral. Ubiquitous. The face of [[swiss-style]].

It says everything and nothing. It is the default for a reason. It is the typeface of airports, subways, and corporations. It solves the problem of "how to say something without shouting."',
    'public', 'en', 80, datetime('now'), datetime('now'), '{"theme": "international"}'
);

-- 18. Wabi-Sabi Web
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES (
    'W4b1S4b', 'wabi-sabi-web','test-system-user', 'Wabi-Sabi Web',
    'The Japanese aesthetic of finding beauty in imperfection and impermanence. A digital garden is never "finished." It is always in a state of becoming. We embrace the broken link, the draft, and the work-in-progress.',
    '---
title: "Wabi-Sabi Web"
excerpt: "The Japanese aesthetic of finding beauty in imperfection."
theme: humanist
---

# Wabi-Sabi Web

How does imperfection fit a digital garden? By accepting that notes are never finished. They are [[perennial-notes]] in constant flux.

### Bit Rot (A Meditation)

Servers hum in dark rooms,
Forgetful gods eating electricity.
The link you saved,
The thought you penned,
Returns to silicon dust.

Only the seed remains.

Contrast with [[swiss-style]].',
    'public', 'en', 88, datetime('now'), datetime('now'), '{"theme": "humanist"}'
);

-- 19. Atomic Design
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES (
    'At0m1cD', 'atomic-design','test-system-user', 'Atomic Design',
    'Brad Frost''s methodology for thinking of UIs not as pages, but as systems. Atoms combine to form molecules, which form organisms. It is the industrialization of design, ensuring consistency at scale.',
    '---
title: "Atomic Design"
excerpt: "Brad Frost''s methodology for thinking of UIs as systems."
theme: documentation
---

# Atomic Design

Atoms -> Molecules -> Organisms -> Templates -> Pages.

A UI methodology that mirrors the [[zettelkasten-method]]. Small parts make big wholes.
Relies on a strict [[grid-system]]. It prevents the "snowflake" problem where every page is a unique special case.',
    'public', 'en', 82, datetime('now'), datetime('now'), '{"theme": "documentation"}'
);

-- 20. The Future of Text
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES (
    'FutTxt1', 'future-of-text','test-system-user', 'The Future of Text',
    'In a world pivoting to video and voice, text remains the highest-bandwidth interface for complex thought. It is searchable, skimmable, and indexable. We are not moving away from text; we are moving toward better tools for thinking with it.',
    '---
title: "The Future of Text"
excerpt: "Text remains the highest-bandwidth interface for complex thought."
theme: editorial
---

# The Future of Text

Is text dead? No.

Video is passive. Text is active. The [[slow-web]] will be written, not watched.
We need better tools like this [[garden-manifesto]] to preserve it. VR and AR will still rely on text for density of information.',
    'public', 'en', 95, datetime('now'), datetime('now'), '{"theme": "editorial"}'
);

-- 21. The Grid's Prayer (POEM 1)
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES (
    'P0emGr1', 'the-grids-prayer','test-system-user', 'The Grid''s Prayer',
    'A poetic ode to structure. Twelve columns standing, shoulder to shoulder, invisible brothers holding up the sky.',
    '---
title: "The Grid''s Prayer"
excerpt: "A poetic ode to structure."
cover: "https://picsum.photos/seed/grid/800/800"
theme: gallery
---

![Structure](https://picsum.photos/seed/grid/800/800)

# The Grid''s Prayer

Twelve columns standing,
Shoulder to shoulder,
Invisible brothers
Holding up the sky.

One gutter to breathe,
One margin to rest,
Do not cross the line,
Unless you mean it.

Chaos is the enemy,
Entropy is the sea,
The Grid is the dike,
That keeps us free.

See: [[grid-system]], [[swiss-style]]',
    'public', 'en', 85, datetime('now'), datetime('now'), '{"cover": "https://picsum.photos/seed/grid/800/800", "theme": "gallery"}'
);

-- 22. Standard Sourdough (RECIPE)
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES (
    'R3c1p31', 'standard-sourdough','test-system-user', 'Standard Sourdough',
    'A recipe for patience in an instant world. Requires 3 days, flour, water, and faith. The ultimate analog to the perennial note—living, breathing, and fermenting.',
    '---
title: "Standard Sourdough"
excerpt: "A recipe for patience in an instant world."
cover: "https://picsum.photos/seed/bread/800/500"
theme: humanist
---

![Bread](https://picsum.photos/seed/bread/800/500)

# Standard Sourdough

In the spirit of the [[slow-web]], baking bread is the ultimate analog to [[perennial-notes]]. You cannot rush it. You must feed it.

## The Hydration (75%)

*   **500g** Strong White Flour
*   **375g** Water (Warm, 26°C)
*   **100g** Levain (Active Starter)
*   **10g** Salt

## The Protocol

1.  **Autolyse:** Mix flour and water. Let sit for 1 hour. This aligns the gluten structure, much like a [[grid-system]] aligns content.
2.  **Inoculate:** Add the Levain. Pinch it in.
3.  **The Rise:** Bulk ferment for 4-5 hours. Perform "Coil Folds" every 30 minutes. Be gentle. Do not deflate the ideas.
4.  **Shape:** Tension the dough on the bench. Create a skin.
5.  **Cold Retard:** Sleep the dough in the fridge overnight. This develops flavor (Context).
6.  **Bake:** Dutch oven, 250°C. 20 mins lid on, 20 mins lid off.

Eat with butter and silence.',
    'public', 'en', 88, datetime('now'), datetime('now'), '{"cover": "https://picsum.photos/seed/bread/800/500", "theme": "humanist"}'
);

-- 23. Technical Guide (The Mechanic's Note)
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES (
    'M3ch167', 'skidoo-carb-tuning','test-system-user', '1967 Ski-Doo Carburetor Tuning',
    'A practical guide to tuning the Tillotson HR carburetor on a 1967 Ski-Doo Olympique. Focuses on low-speed mixture and pop-off pressure. Written in the Standard Technical temperament for maximum clarity in the workshop.',
    '---
title: "1967 Ski-Doo Carburetor Tuning"
theme: documentation
excerpt: "A practical guide to tuning the Tillotson HR carburetor."
---

# 1967 Ski-Doo Olympique: Tillotson HR Tuning

**Machine:** 1967 Ski-Doo Olympique
**Carburetor:** Tillotson HR-7A
**Engine:** Rotax 299cc single

## 1. Initial Settings

Before starting the engine, set the adjustment needles to the factory baseline:

*   **Low Speed (L):** 1 turn open
*   **High Speed (H):** 3/4 turn open
*   **Idle Speed:** Screw in until it touches the throttle lever, then 1 turn more.

## 2. Pop-Off Pressure Test

**WARNING:** Incorrect pop-off pressure causes flooding or lean seizures.

1.  Connect a pressure gauge to the fuel inlet.
2.  Pump air into the inlet.
3.  Needle should hold pressure up to **10-12 psi**.
4.  It should "pop" off (release) at roughly **10 psi**.

If it holds less than 8 psi, replace the inlet needle and spring.
If it holds more than 15 psi, cut the spring (carefully) or replace it.

## 3. Tuning Procedure

1.  **Warm Up:** Run the engine for 5-10 minutes.
2.  **Low Speed:** Turn the L screw in (clockwise) until the engine starts to stumble (lean). Then turn it out (counter-clockwise) until it runs rich/bogs. Set it halfway between these points.
3.  **High Speed:** Run at wide open throttle (WOT). Turn H screw in until max RPM is reached, then back out 1/8 turn to ensure safety/lubrication.
4.  **Plug Chop:** Run at WOT, kill the engine. Check spark plug color. It should be **chocolate brown**.

> "A lean engine runs fast for a short time. A rich engine runs slow forever."

## Parts List

*   Diaphragm Kit: DG-5HL
*   Inlet Needle: 233-605
*   Flange Gasket: 290-890

[[grid-system]] [[swiss-style]]',
    'public', 'en', 0.85, datetime('now'), datetime('now'),
    '{"theme": "documentation"}'
);

-- 24. The Recipe (Humanist Theme)
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES (
    'R3c1p32', 'grandmas-pie-crust','test-system-user', 'Grandma''s Butter Pie Crust',
    'The secret is cold butter and vodka. Yes, vodka. It evaporates faster than water, leaving flaky layers without gluten development. A recipe told as a story.',
    '---
title: "Grandma''s Butter Pie Crust"
theme: humanist
excerpt: "The secret is cold butter and vodka."
---

# Grandma''s Butter Pie Crust

This isn''t just a recipe; it''s a memory of flour-dusted afternoons in a kitchen that smelled of nutmeg and woodsmoke. The secret, she whispered, was keeping everything *cold*.

## The Ingredients

| Item | Amount | Notes |
| :--- | :--- | :--- |
| Flour | 2 1/2 cups | All-purpose, unbleached |
| Salt | 1 tsp | Kosher |
| Sugar | 1 tbsp | Just a hint |
| Butter | 1 cup (2 sticks) | **Frozen**, cut into cubes |
| Vodka | 1/4 cup | Cold |
| Water | 1/4 cup | Ice cold |

## The Method

1.  **The Mix:** Whisk flour, salt, and sugar in a large bowl.
2.  **The Cut:** Add the frozen butter. Use a pastry cutter (or two knives) to cut the butter into the flour until it looks like coarse meal. *Do not overwork it.* You want pea-sized chunks of butter remaining.
3.  **The Liquid:** Drizzle the vodka and water over the mixture. Use a spatula to fold it in. Press the dough against the side of the bowl. If it holds together, stop.
4.  **The Rest:** Divide into two discs. Wrap in plastic. Chill for at least **1 hour**.

> "The dough should feel like a cold earlobe." — Grandma

## Why Vodka?

Gluten forms when flour meets water. Gluten makes crust tough. Alcohol doesn''t form gluten. By replacing half the water with vodka, you get a workable dough that bakes up impossibly tender and flaky. The alcohol bakes off completely, leaving no flavor.

[[slow-web]] [[perennial-notes]]',
    'public', 'en', 0.92, datetime('now'), datetime('now'),
    '{"theme": "humanist"}'
);

-- 25. The Poem (Gallery Theme)
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES (
    'P0em002', 'winter-solstice','test-system-user', 'Winter Solstice',
    'A short poem about the longest night and the return of the light. Set in the Gallery temperament, giving the words massive room to breathe.',
    '---
title: "Winter Solstice"
theme: gallery
excerpt: "The light returns."
---

# Winter Solstice

The sun hangs low,
a coin spent
on the horizon''s
pocket.

Shadows stretch,
long fingers
grasping at
the frost.

We wait
in the blue hour,
breath held
like a prayer.

And then,
the turn.
The promise.
The slow
climb
back.

[[garden-manifesto]]',
    'public', 'en', 0.88, datetime('now'), datetime('now'),
    '{"theme": "gallery"}'
);

-- 26. Developer Documentation (International/Swiss Theme)
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES (
    'D3vN0t1', 'astro-view-transitions','test-system-user', 'Astro View Transitions',
    'Implementing smooth client-side navigation in a static site using Astro''s View Transitions API. A technical deep-dive into the "SPA-feel" for Multi-Page Apps.',
    '---
title: "Astro View Transitions"
theme: international
excerpt: "Implementing smooth client-side navigation."
---

# Astro View Transitions

The **View Transitions API** provides a way to animate between different DOM states while updating the DOM content in a single step.

## Usage in Astro

Astro makes this incredibly simple. Just import the component in your layout:

\`\`\`astro
---
import { ViewTransitions } from ''astro:transitions'';
---

<head>
  <title>My App</title>
  <ViewTransitions />
</head>
\`\`\`

## Naming Transitions

To animate specific elements (like a persistent video player or a header image), assign a \`transition:name\`:

\`\`\`css
.header-image {
  view-transition-name: hero-image;
}
\`\`\`

## Lifecycle Events

You can hook into the navigation lifecycle:

\`\`\`javascript
document.addEventListener(''astro:page-load'', () => {
  console.log(''New page loaded!'');
});

document.addEventListener(''astro:before-preparation'', (ev) => {
  console.log(''Navigation starting to'', ev.to);
});
\`\`\`

This enables Single Page Application (SPA) feel with Multi Page Application (MPA) architecture.

[[grid-system]] [[swiss-style]]',
    'public', 'en', 0.90, datetime('now'), datetime('now'),
    '{"theme": "international"}'
);

-- 27. Research Note (Editorial Theme)
INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES (
    'R3s3rc1', 'history-of-inter','test-system-user', 'The History of Inter',
    'Rasmus Andersson''s masterpiece. A typeface designed specifically for computer screens, bridging the gap between grotesque and humanist. Why it became the default font for the modern web.',
    '---
title: "The History of Inter"
theme: editorial
excerpt: "A typeface designed for screens."
---

# The History of Inter

**Inter** is a variable font family carefully crafted & designed for computer screens.

## Origins

Designed by *Rasmus Andersson*, Inter features a tall x-height to aid in readability of mixed-case and lower-case text. Several OpenType features are provided as well, like contextual alternates, which adjusts punctuation depending on the shape of surrounding glyphs, slashed zero, for when you need to distinguish "0" from "O", tabular numbers, etc.

## The Problem with Helvetica

Helvetica was designed for print (specifically, for signage). On low-DPI screens, its tight apertures and uniform stroke widths can blur together.

> "I wanted something that felt like Helvetica but was actually readable at 11px." — Rasmus Andersson

## Technical Details

Inter is a variable font with the following axes:

*   **Weight:** 100-900
*   **Slant:** -10 to 0 degrees

It is available under the SIL Open Font License (OFL).

[[typography-as-soil]] [[swiss-style]]',
    'public', 'en', 0.82, datetime('now'), datetime('now'),
    '{"theme": "editorial"}'
);

-- ============================================================================
-- POPULATE EDGES
-- ============================================================================

INSERT OR IGNORE INTO edges (source_id, target_slug, target_owner_id, is_valid) VALUES
-- Existing Edges
('G4rd3n1', 'stream-vs-garden', 'test-system-user', 1),
('G4rd3n1', 'slow-web', 'test-system-user', 1),
('G4rd3n1', 'typography-as-soil', 'test-system-user', 1),
('G4rd3n1', 'digital-permanence', 'test-system-user', 1),
('G4rd3n1', 'wabi-sabi-web', 'test-system-user', 1),

('Str34m1', 'garden-manifesto', 'test-system-user', 1),
('Str34m1', 'perennial-notes', 'test-system-user', 1),
('Str34m1', 'slow-web', 'test-system-user', 1),

('Typ0001', 'swiss-style', 'test-system-user', 1),
('Typ0001', 'humanist-type', 'test-system-user', 1),
('Typ0001', 'vertical-rhythm', 'test-system-user', 1),
('Typ0001', 'measure-and-leading', 'test-system-user', 1),
('Typ0001', 'modular-scale', 'test-system-user', 1),

('Sl0wW3b', 'stream-vs-garden', 'test-system-user', 1),
('Sl0wW3b', 'digital-permanence', 'test-system-user', 1),

('Sw1ss01', 'grid-system', 'test-system-user', 1),
('Sw1ss01', 'garden-manifesto', 'test-system-user', 1),
('Sw1ss01', 'helvetica-legacy', 'test-system-user', 1),

('Gr1dSy5', 'typography-as-soil', 'test-system-user', 1),
('Gr1dSy5', 'vertical-rhythm', 'test-system-user', 1),
('Gr1dSy5', 'modular-scale', 'test-system-user', 1),

('V3rtRy1', 'typography-as-soil', 'test-system-user', 1),

('P3rm4n1', 'link-rot', 'test-system-user', 1),
('P3rm4n1', 'slow-web', 'test-system-user', 1),
('P3rm4n1', 'perennial-notes', 'test-system-user', 1),

('P3r3nn1', 'garden-manifesto', 'test-system-user', 1),
('P3r3nn1', 'wabi-sabi-web', 'test-system-user', 1),

('L1nkR0t', 'digital-permanence', 'test-system-user', 1),
('L1nkR0t', 'cool-uris-dont-change', 'test-system-user', 1),

('HumTyp1', 'swiss-style', 'test-system-user', 1),
('HumTyp1', 'perennial-notes', 'test-system-user', 1),

('M0dSc4l', 'grid-system', 'test-system-user', 1),

('C00lUr1', 'digital-permanence', 'test-system-user', 1),

('M34sur1', 'typography-as-soil', 'test-system-user', 1),

('Z3tt3l1', 'garden-manifesto', 'test-system-user', 1),
('Z3tt3l1', 'mycelium-network', 'test-system-user', 1),

('Myc3l1m', 'zettelkasten-method', 'test-system-user', 1),
('Myc3l1m', 'stream-vs-garden', 'test-system-user', 1),

('H3lv3t1', 'swiss-style', 'test-system-user', 1),

('W4b1S4b', 'perennial-notes', 'test-system-user', 1),
('W4b1S4b', 'swiss-style', 'test-system-user', 1),

('At0m1cD', 'zettelkasten-method', 'test-system-user', 1),
('At0m1cD', 'grid-system', 'test-system-user', 1),

('FutTxt1', 'slow-web', 'test-system-user', 1),
('FutTxt1', 'garden-manifesto', 'test-system-user', 1),

-- New Edges for Poems and Recipe
('P0emGr1', 'grid-system', 'test-system-user', 1),
('P0emGr1', 'swiss-style', 'test-system-user', 1),
('R3c1p31', 'slow-web', 'test-system-user', 1),
('R3c1p31', 'perennial-notes', 'test-system-user', 1),
('R3c1p31', 'grid-system', 'test-system-user', 1),

('M3ch167', 'grid-system', 'test-system-user', 1),
('M3ch167', 'swiss-style', 'test-system-user', 1),
('R3c1p32', 'slow-web', 'test-system-user', 1),
('R3c1p32', 'perennial-notes', 'test-system-user', 1),
('P0em002', 'garden-manifesto', 'test-system-user', 1),
('D3vN0t1', 'grid-system', 'test-system-user', 1),
('D3vN0t1', 'swiss-style', 'test-system-user', 1),
('R3s3rc1', 'typography-as-soil', 'test-system-user', 1),
('R3s3rc1', 'swiss-style', 'test-system-user', 1);


-- === SEED FROM 0009_seed_showcase.sql ===
-- Showcase Seed — 38 keeper notes covering every shipped theme (+3 custom-token demos)
-- Migration: 0009_seed_showcase.sql
-- Owner: test-system-user (@francis) — the founder's garden, content meant to stay.
-- Each note is written FOR its theme: the content demonstrates the temperament.
-- Date: 2026-06-12

-- ═══ THE SIX TEMPERAMENTS ═══════════════════════════════════════════════════

INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES
('sd00001', 'grid-as-a-promise', 'test-system-user', 'Grid as a Promise',
'A grid is not a constraint. It is a promise you make to the reader: nothing here is accidental.',
'---
title: "Grid as a Promise"
theme: international
---

# Grid as a Promise

A grid is not a constraint. It is a promise you make to the reader: **nothing here is accidental**.

Josef Müller-Brockmann called the grid an expression of a certain mental attitude. He meant that order on the page reflects order in the thinking. When the column falls where you expect it, when the caption sits exactly twelve points below the image, the reader stops noticing the page — and starts hearing the idea.

## What the Swiss understood

The International Style was never about minimalism. It was about *trust*. A timetable set in Akzidenz-Grotesk does not decorate the train schedule; it gets you on the train.

> Design is not what it looks like. Design is whether you caught the 8:14.

## The promise, kept

Every note in this garden inherits five hundred years of these decisions — the baseline, the measure, the scale. You write; the [[the-press-room|press]] keeps the promise.

*See also: [[muller-brockmann-three-posters]].*',
'public', 'en', 0.92, '2026-03-02 09:14:00', '2026-03-02 09:14:00', '{"theme":"international"}'),

('sd00002', 'rebuilding-a-1974-carburetor', 'test-system-user', 'Rebuilding a 1974 Snowmobile Carburetor',
'Mikuni VM34, frozen solid since 1989. Parts list, torque values, and the one gasket nobody tells you about.',
'---
title: "Rebuilding a 1974 Snowmobile Carburetor"
theme: documentation
---

# Rebuilding a 1974 Snowmobile Carburetor

Mikuni VM34, frozen solid since 1989. This is the record so the next person does not learn it the hard way.

## Parts

| Ref | Part | Qty | Note |
|---|---|---|---|
| VM34/26 | Float bowl gasket | 1 | The one nobody stocks |
| VM34/07 | Pilot jet #35 | 1 | Do NOT drill it out |
| — | Carb cleaner | 2 cans | One is never enough |

## Procedure

1. Photograph everything before touching anything.
2. Soak the body 24 h. The float pin drifts out with a 2 mm punch — **from the cast side only**.
3. Pilot jet torque: finger-tight plus one eighth. Brass forgives nothing.

> [!warning]
> The throttle slide is matched to the body. Mix two carbs and both sleds die.

## Result

Started on the third pull, idled at 1 800 rpm. The gasket from ref VM34/26 took three weeks to source — buy two and tape one inside the cowl for whoever comes after you.

*Filed next to: [[workshop-wiring-annotated]].*',
'public', 'en', 0.88, '2026-02-18 19:42:00', '2026-02-18 19:42:00', '{"theme":"documentation"}'),

('sd00003', 'my-mothers-bread-written-down', 'test-system-user', 'My Mother''s Bread, Written Down',
'She never measured anything. This recipe is a translation, made before the original goes quiet.',
'---
title: "My Mother''s Bread, Written Down"
theme: humanist
---

# My Mother''s Bread, Written Down

She never measured anything. *Until it feels like an earlobe*, she said about the dough, as if everyone knew what an earlobe felt like in flour. This page is a translation — from her hands to your kitchen — made now, before the original goes quiet.

---

**You need:** 500 g flour, 350 g warm water, 10 g salt, a teaspoon of honey, and yeast the size of a hazelnut.

**You also need:** an afternoon you are not in a hurry to spend.

1. Wake the yeast in the water with the honey. It is awake when it smells like a bakery remembering itself.
2. Add flour, then salt — never salt straight onto yeast; she was firm about this and never said why.
3. Knead until the earlobe. Ten minutes. Let your mind wander; the dough notices impatience.
4. Two rises. The second one in the cold oven with the light on, her trick.
5. Bake at 230° with a cup of water thrown on the oven floor. The crack of the crust is the doorbell of her whole house.

> Bread is the cheapest way to change the weather inside a home.

*For the one who asked: [[a-note-on-doing-less]].*',
'public', 'en', 0.95, '2026-04-06 15:30:00', '2026-04-06 15:30:00', '{"theme":"humanist"}'),

('sd00004', 'the-quiet-web-is-coming-back', 'test-system-user', 'The Quiet Web Is Coming Back',
'Engagement was a tax we mistook for a feature. The receipts are finally coming due.',
'---
title: "The Quiet Web Is Coming Back"
theme: editorial
---

# The Quiet Web Is Coming Back

There was a decade when every pixel of the web learned to shout. The feed taught text to beg; the metric taught writers to flinch. Engagement was a tax we mistook for a feature, and the receipts are finally coming due.

The signs are small but everywhere. RSS readers are growing again, quietly, the way moss grows. Personal sites bloom on weekends. People forward newsletters the way they once passed paperbacks — folded at the good part.

## The economics of attention have a floor

A reader can be strip-mined for about a decade before the seam runs dry. Platforms are discovering what newspapers learned twice a century: trust is the only renewable resource in publishing, and you cannot A/B test your way back into it.

## What replaces the feed

Not silence — *citation*. The old web linked because linking was the point. A page that points at another page is a sentence in a longer conversation. The new quiet web is building exactly that: slower, smaller, signed.

The garden you are reading is one bet on that future. No likes. No counters. Just [[the-mycelium-under-this-page|roots]].',
'public', 'en', 0.9, '2026-05-11 07:55:00', '2026-05-11 07:55:00', '{"theme":"editorial"}'),

('sd00005', 'on-the-legibility-of-justified-text', 'test-system-user', 'On the Legibility of Justified Text: A Short Review',
'Justification is typographically controversial. A brief survey of what the literature actually shows.',
'---
title: "On the Legibility of Justified Text: A Short Review"
theme: academic
---

# On the Legibility of Justified Text: A Short Review

> Justified setting is either the mark of care or the cause of rivers, depending on whom you ask. This note surveys what the literature actually measures, and where the folklore exceeds the data.

## The case against

Early studies on reading speed found that poorly justified text — fixed word spacing, no hyphenation — slows readers measurably, with the effect concentrated in narrow measures. The mechanism is uncontroversial: irregular spacing disturbs saccade planning.

## The case for

The same literature is quieter on *well-set* justification. With hyphenation enabled and a measure above roughly fifty characters, differences shrink toward noise. Aesthetic preference, however, consistently favours the even block for long-form reading, an effect that compounds with reader age.

## What this garden does

Hyphenation on, measure controlled, last line ragged. The compromise is centuries old because it works.

### Further reading

The footnotes of any Bringhurst edition will outlast this note. See also [[typography-that-welcomes-everyone]] on when justification should simply be turned off.',
'public', 'en', 0.86, '2026-03-27 13:08:00', '2026-03-27 13:08:00', '{"theme":"academic"}'),

('sd00006', 'fog-studies', 'test-system-user', 'Fog Studies',
'Eight photographs of the river disappearing. Captions are placards; the fog does the talking.',
'---
title: "Fog Studies"
theme: gallery
cover: "https://picsum.photos/id/1041/1200/800"
---

# Fog Studies

Eight mornings, one river, no horizon.

![Study I](https://picsum.photos/id/1041/1600/1000)

*Study I — The far bank, negotiating*

![Study II](https://picsum.photos/id/1015/1600/1000)

*Study II — A bridge, mostly rumour*

The fog does not hide the landscape. It edits it — one ruthless decision per minute, like a curator with a deadline.

![Study III](https://picsum.photos/id/1039/1600/1000)

*Study III — Conifers, unbothered*

---

What stays when detail goes: weight, distance, intention. Everything a photograph claims to need turns out to be optional.

![Study IV](https://picsum.photos/id/110/1600/1000)

*Study IV — The river, declining to comment*

*Companion series: [[night-studies]].*',
'public', 'en', 0.91, '2026-04-22 06:20:00', '2026-04-22 06:20:00', '{"theme":"gallery"}');

-- ═══ THE CURATED CATALOG (one vignette per theme) ═══════════════════════════

INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES
('sd00007', 'walk-log-sentier-des-caps', 'test-system-user', 'Walk Log: Sentier des Caps',
'Four hours, one moose print, zero bars of signal. The forest keeps better minutes than I do.',
'---
title: "Walk Log: Sentier des Caps"
theme: forest
---

# Walk Log: Sentier des Caps

Four hours, one moose print, zero bars of signal.

The trail climbs through spruce that have been practising patience since before confederation. At kilometre six the river shows up below like a sentence you forgot you started. I ate a sandwich on a rock that has hosted, conservatively, ten thousand sandwiches.

What I came to think about did not come. Something better did: nothing, for almost an hour.

> The forest keeps better minutes than I do. I just sign them.

*Next walk: [[identification-notes-trillium]] country.*',
'public', 'en', 0.78, '2026-05-24 18:05:00', '2026-05-24 18:05:00', '{"theme":"forest"}'),

('sd00008', 'why-i-still-draft-on-paper', 'test-system-user', 'Why I Still Draft on Paper',
'The screen autocompletes. Paper does not even autocorrect. That asymmetry is the whole argument.',
'---
title: "Why I Still Draft on Paper"
theme: paper
---

# Why I Still Draft on Paper

The screen autocompletes. Paper does not even autocorrect. That asymmetry is the whole argument.

A draft on paper has exactly one feature: friction. The hand lags the mind by a full clause, and in that lag the sentence gets a second interview before it is hired. Crossing a word out leaves a corpse on the page — you see the cost of your bad ideas, which is how you stop having them.

Then, yes: I type it here, where it can [[grid-as-a-promise|live properly]]. Paper for the argument, the garden for the archive.',
'public', 'en', 0.74, '2026-03-15 10:12:00', '2026-03-15 10:12:00', '{"theme":"paper"}'),

('sd00009', 'muller-brockmann-three-posters', 'test-system-user', 'Müller-Brockmann in Three Posters',
'Beethoven, 1955: the concert you can hear with your eyes. A close reading of three Swiss posters.',
'---
title: "Müller-Brockmann in Three Posters"
theme: swiss
---

# Müller-Brockmann in Three Posters

**Beethoven, 1955.** Concentric arcs, nothing else. The poster does not depict music; it behaves like it. Crescendo as geometry.

**Der Film, 1960.** Type overlapping type, projector-light white on black. The grid is there — you just cannot catch it standing still.

**Schützt das Kind!, 1953.** A motorcycle the size of fear itself bearing down on a child. Proof that the cool Swiss hand could also grab you by the collar.

Three posters, one lesson: restraint is not the absence of emotion. It is emotion, **aimed**.

*The longer argument: [[grid-as-a-promise]].*',
'public', 'en', 0.83, '2026-02-27 11:40:00', '2026-02-27 11:40:00', '{"theme":"swiss"}'),

('sd00010', 'marginalia-found-in-used-books', 'test-system-user', 'Marginalia: Notes Found in Used Books',
'Strangers annotate, then sell. A small museum of what they left behind in the margins.',
'---
title: "Marginalia: Notes Found in Used Books"
theme: book
---

# Marginalia: Notes Found in Used Books

A small museum of what strangers left behind.

In a 1968 *Walden*: **"He never did laundry"** — underlined twice, page 112. Fair.

In a paperback Rilke: a grocery list that reads like a poem by accident. *Milk, candles, stamps, ask about the dog.*

In a calculus textbook, beside the mean value theorem: **"This is also true of grief."** No name. Pencil. I have thought about it for six years.

Marginalia is the only literary genre written with no audience and no ego. Naturally, it is the most honest one we have.

*On keeping books alive: [[aldus-in-venice-1495]].*',
'public', 'en', 0.85, '2026-04-14 21:00:00', '2026-04-14 21:00:00', '{"theme":"book"}'),

('sd00011', 'dispatch-the-last-linotype', 'test-system-user', 'Dispatch: The Last Linotype Operator',
'SAGUENAY — The machine takes four minutes to warm up and ninety years to learn.',
'---
title: "Dispatch: The Last Linotype Operator"
theme: newspaper
---

# Dispatch: The Last Linotype Operator

**SAGUENAY** — The machine takes four minutes to warm up and ninety years to learn.

Gérard Tremblay, 81, sets the parish bulletin on a 1948 Linotype because, in his words, the computer makes it too easy to say nothing. Molten lead at 288 degrees; one slug per line; no undo.

His fastest line ever: eleven words in nine seconds, August 1972, a hot night, a fire at the marina. He remembers the line, the lead, and the smell. The story, he says, set itself.

Asked about retirement he gestured at the matrix magazine: **"It still has letters in it."**

*Related wire: [[the-quiet-web-is-coming-back]].*',
'public', 'en', 0.87, '2026-05-02 05:45:00', '2026-05-02 05:45:00', '{"theme":"newspaper"}'),

('sd00012', 'two-months-with-eink', 'test-system-user', 'Reading Outside: Two Months with E-ink',
'Sunlight stopped being the enemy. A field report on the slowest fast technology we have.',
'---
title: "Reading Outside: Two Months with E-ink"
theme: eink
---

# Reading Outside: Two Months with E-ink

Sunlight stopped being the enemy.

E-ink is the slowest fast technology we have: a screen that refreshes like a thought changing its mind, holds a page with zero power, and disappears completely behind whatever you are reading. Two months in, my notes are longer and my battery anxiety is gone.

The real feature is what it cannot do. No notifications. No video. No infinite anything. The hardware enforces the discipline the software industry sells back to us as a subscription.

This garden ships an e-ink mode for the same reason: the page should cost almost nothing — see [[default-settings-are-a-design]].',
'public', 'en', 0.76, '2026-06-01 12:30:00', '2026-06-01 12:30:00', '{"theme":"eink"}'),

('sd00013', 'everything-in-monospace', 'test-system-user', 'Everything in Monospace',
'One width to rule them all. What fixed-pitch type does to your thinking.',
'---
title: "Everything in Monospace"
theme: mono
---

# Everything in Monospace

One width to rule them all.

Monospace is honesty as a font format. Every character gets the same room regardless of merit — the i and the m, the comma and the @. Nothing kerns its way into your confidence.

Writing prose in it feels like drafting on graph paper: the text admits it is *material*, columns appear for free, and alignment becomes a form of punctuation.

    plan   -> draft -> cut
    cut    -> cut   -> cut
    publish

It is not pretty. It is **accountable**. Some days that is the same thing.

*The maximal version: [[rebuilding-a-1974-carburetor]].*',
'public', 'en', 0.72, '2026-03-09 23:17:00', '2026-03-09 23:17:00', '{"theme":"mono"}'),

('sd00014', 'workshop-wiring-annotated', 'test-system-user', 'Workshop Wiring Diagram, Annotated',
'Every line on this page is load-bearing. The shop, the subpanel, and the three rules that keep fingers attached.',
'---
title: "Workshop Wiring Diagram, Annotated"
theme: blueprint
---

# Workshop Wiring Diagram, Annotated

Every line on this page is load-bearing.

## The subpanel

60 A feed, 240 V, ten breakers, two of them lying about what they control (corrected below — the previous owner labelled by intuition).

1. **Bench outlets** — 20 A, GFCI first in chain.
2. **Dust collector** — its own circuit; a saw and a vacuum sharing a breaker is how projects end early.
3. **Lights** — never on a bench circuit. You want to *see* the breaker you just tripped.

> [!warning]
> Rule of the shop: the tester is right and you are not. Every time. Even that time.

Drawn after the incident of March 12. Ask me no questions.

*Parts sourcing pain: [[rebuilding-a-1974-carburetor]].*',
'public', 'en', 0.8, '2026-03-13 16:50:00', '2026-03-13 16:50:00', '{"theme":"blueprint"}'),

('sd00015', 'field-notes-from-the-kernel', 'test-system-user', 'Field Notes from the Kernel',
'The deepest layer of any system is a set of promises nobody reads until one breaks.',
'---
title: "Field Notes from the Kernel"
theme: kernel
---

# Field Notes from the Kernel

The deepest layer of any system is a set of promises nobody reads until one breaks.

A kernel — of an OS, of a vault, of a life — is just the list of things you refuse to renegotiate daily. Scheduler fairness. File permissions. Bedtime. The art is keeping that list **short enough to honour and long enough to matter**.

My current kernel, four lines: ship beauty by default, charge friction to the system not the human, let people keep their files, leave the place cheaper to run than you found it.

Everything else is userspace.

*Userspace, documented: [[how-to-write-a-readme-people-read]].*',
'public', 'en', 0.81, '2026-04-30 08:08:00', '2026-04-30 08:08:00', '{"theme":"kernel"}'),

('sd00016', 'debugging-at-2am', 'test-system-user', 'Debugging at 2 AM: A Field Guide',
'The bug is never where the error is. At 2 AM, the bug is occasionally in the chair.',
'---
title: "Debugging at 2 AM: A Field Guide"
theme: dev
---

# Debugging at 2 AM: A Field Guide

The bug is never where the error is. At 2 AM, the bug is occasionally in the chair.

**Stage one: denial.** The framework is broken. (The framework is not broken.)

**Stage two: archaeology.** `git log` reveals the suspect commit is yours, timestamped 23:47, message: `quick fix`.

**Stage three: the print statement.** All seniority converges on `console.log("HERE 3")`.

**Stage four: the shower.** The fix arrives during, never after.

```js
// 02:14 — the actual bug
if (user = admin) {   // one equals sign, three hours
```

**Stage five: write it down.** Which is what this note is. The garden remembers so the next 2 AM is twenty minutes shorter.

*Institutional memory: [[field-notes-from-the-kernel]].*',
'public', 'en', 0.79, '2026-02-21 02:41:00', '2026-02-21 02:41:00', '{"theme":"dev"}'),

('sd00017', 'default-settings-are-a-design', 'test-system-user', 'Default Settings Are a Design',
'Nobody changes the defaults. Whoever sets them is the real designer of the experience.',
'---
title: "Default Settings Are a Design"
theme: system
---

# Default Settings Are a Design

Nobody changes the defaults. Study after study, product after product: the out-of-box state is the product for ninety-something percent of humans.

Which means the defaults page is the most-used interface you ship, and the settings panel is mostly a museum of your indecision. Every toggle is a question you refused to answer on behalf of your user.

This garden takes the position seriously: beautiful is the default, private is the default for your vault, sustainable is the default for the planet. The settings you never open are the ones we sweated most.

*The bill for bad defaults: [[two-months-with-eink]].*',
'public', 'en', 0.77, '2026-05-19 14:25:00', '2026-05-19 14:25:00', '{"theme":"system"}'),

('sd00018', 'letters-to-a-machine-that-reads', 'test-system-user', 'Letters to a Machine That Reads',
'The AI in this garden writes nothing. What it does instead might be more interesting.',
'---
title: "Letters to a Machine That Reads"
theme: claude
---

# Letters to a Machine That Reads

The AI in this garden writes nothing. That is a load-bearing nothing.

What it does instead: it reads everything, and remembers what rhymes. Your note about slow design and a potter''s note about waiting for the kiln — it noticed. It put them in the same room and left without taking credit.

There is a version of this technology that floods the web with text nobody meant. And there is this version: a librarian with perfect recall and no opinions, working underground, introducing strangers'' ideas to each other at night.

We chose the librarian. The connections under each note are its handwriting — see [[the-mycelium-under-this-page]].',
'public', 'en', 0.84, '2026-06-05 17:33:00', '2026-06-05 17:33:00', '{"theme":"claude"}'),

('sd00019', 'an-ode-to-ornament', 'test-system-user', 'An Ode to Ornament',
'Minimalism won the century, but the fleuron is plotting a return. In praise of the unnecessary.',
'---
title: "An Ode to Ornament"
theme: baroque
---

# An Ode to Ornament

Minimalism won the century; the fleuron is plotting a return.

Consider everything the modern page deleted: the drop cap with vines in it, the printer''s flowers between chapters, the rule that curls at both ends because the engraver had ten spare minutes and a soul. None of it was necessary. Neither is dessert.

Ornament is generosity made visible — evidence that someone spent time they did not strictly owe you. A page can be correct and still be stingy.

So once in a while, in this garden: a flourish. Unnecessary. ⁂ Exactly as intended.

*The opposing counsel: [[an-empty-desk]].*',
'public', 'en', 0.75, '2026-04-01 20:11:00', '2026-04-01 20:11:00', '{"theme":"baroque"}'),

('sd00020', 'identification-notes-trillium', 'test-system-user', 'Identification Notes: Trillium',
'Three petals, three leaves, one rule: never pick it. Field notes on the patientest flower in the woods.',
'---
title: "Identification Notes: Trillium"
theme: botanist
---

# Identification Notes: Trillium

**Trillium grandiflorum.** Three petals, three sepals, three leaves — a plant committed to a theme.

**Habitat:** rich deciduous woods, often exactly where you stopped to catch your breath.

**Bloom:** white, ageing to pink, as if embarrassed by how well it turned out.

**The rule:** never pick it. The leaves are the lungs; take the flower and the rhizome may need seven years to forgive you. Seven. Some things keep score in decades.

**Field note, May 9:** forty-one in one hollow north of the [[walk-log-sentier-des-caps|Caps trail]]. Counted twice. Told no one the location. Telling you the count is already generous.',
'public', 'en', 0.82, '2026-05-09 16:02:00', '2026-05-09 16:02:00', '{"theme":"botanist"}'),

('sd00021', 'the-blackboard-proof', 'test-system-user', 'Lecture Notes: The Blackboard Proof',
'Chalk forces the pace of understanding. Notes from the best lecture I ever attended.',
'---
title: "Lecture Notes: The Blackboard Proof"
theme: chalky
---

# Lecture Notes: The Blackboard Proof

Chalk forces the pace of understanding.

The best lecture I ever attended contained no slides. Professor R. derived the whole result at a blackboard, and because her hand could only move so fast, our minds could follow. The medium throttled the bandwidth to **exactly human speed**.

When she erased the second board to make room, she said: *if you did not write it down, you have elected to understand it instead.*

Key steps, as copied:

1. State what you want to be true.
2. Find what it would cost.
3. Pay in lemmas.

Dust on the sleeve, theorem in the head. Fair trade.

*Same energy, different room: [[on-the-legibility-of-justified-text]].*',
'public', 'en', 0.78, '2026-03-21 10:55:00', '2026-03-21 10:55:00', '{"theme":"chalky"}');

INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES
('sd00022', 'the-symbol-set-of-old-printers', 'test-system-user', 'The Symbol Set of Old Printers',
'Pilcrow, obelus, manicule, asterism. The glyphs that survived four centuries by hiding in margins.',
'---
title: "The Symbol Set of Old Printers"
theme: occult
---

# The Symbol Set of Old Printers

Some glyphs survived four centuries by hiding in margins.

**¶** The pilcrow — older than the paragraph break it marks. Monks drew it in red while the text was still wet.

**†** The obelus — originally a critic''s dagger, planted in lines suspected of being corrupt. Editing as exorcism.

**☞** The manicule — a pointing hand readers drew themselves, the original highlight. Some have lace cuffs. Scholars had *style*.

**⁂** The asterism — three stars for a turn in thought, now nearly extinct except in this garden, where [[my-mothers-bread-written-down|certain letters]] keep it alive.

Typography remembers what we stop saying. The symbols wait.',
'public', 'en', 0.8, '2026-04-18 22:46:00', '2026-04-18 22:46:00', '{"theme":"occult"}'),

('sd00023', 'a-note-on-doing-less', 'test-system-user', 'A Note on Doing Less',
'The to-do list was full and the day still felt empty. So I tried the other direction.',
'---
title: "A Note on Doing Less"
theme: calm
---

# A Note on Doing Less

The to-do list was full and the day still felt empty. So I tried the other direction.

One task before noon, done completely. A walk without a podcast. Tea made the long way, loose leaves, the kettle allowed to finish its sentence.

Nothing measurable improved. Everything else did.

Doing less is not laziness with better branding. It is quality control for attention — the recognition that a day, like a page, needs margins to be readable.

> White space is not empty. It is where the reading happens.

*The same idea, set in type: [[an-empty-desk]].*',
'public', 'en', 0.83, '2026-05-28 09:00:00', '2026-05-28 09:00:00', '{"theme":"calm"}'),

('sd00024', 'typography-that-welcomes-everyone', 'test-system-user', 'Typography That Welcomes Everyone',
'For some readers the letters move. Typeface choice is an accessibility decision, not an aesthetic one.',
'---
title: "Typography That Welcomes Everyone"
theme: dyslexia
---

# Typography That Welcomes Everyone

For some readers, the letters move.

Roughly one person in ten reads with dyslexia. For them, tight spacing, mirrored letterforms and justified rivers are not style choices — they are walls. The fixes are well documented and almost free:

- Generous letter and word spacing
- Unambiguous letterforms — b and d should not be twins in a mirror
- Ragged-right setting, always
- Real line height, 1.5 or better

This theme applies all of it. The deeper point: **legibility is who gets to read; readability is who wants to.** A garden should fail at neither.

*The research trail: [[on-the-legibility-of-justified-text]].*',
'public', 'en', 0.88, '2026-04-10 11:11:00', '2026-04-10 11:11:00', '{"theme":"dyslexia"}'),

('sd00025', 'high-contrast-high-stakes', 'test-system-user', 'High Contrast, High Stakes',
'Black on white is not a default. For low-vision readers it is the difference between a page and a fog.',
'---
title: "High Contrast, High Stakes"
theme: contrast
---

# High Contrast, High Stakes

Black on white is not a default. It is a decision — and for low-vision readers it is the difference between a page and a fog.

The fashionable grays of modern interfaces (#666 on #f8f8f8, *tasteful*) quietly exclude millions. WCAG asks for 4.5 to 1. This theme runs far past it: true black, true white, edges like cut paper.

Subtlety is a luxury good. Some readers cannot afford it, and a public garden should not price them out.

**Maximum ink. Zero apology.**

*Sister manifesto: [[typography-that-welcomes-everyone]].*',
'public', 'en', 0.79, '2026-03-30 19:19:00', '2026-03-30 19:19:00', '{"theme":"contrast"}'),

('sd00026', 'race-notes-col-du-galibier', 'test-system-user', 'Race Notes: Col du Galibier',
'18 km at 6.9 percent. The mountain does not negotiate; it publishes its terms and waits.',
'---
title: "Race Notes: Col du Galibier"
theme: apex
---

# Race Notes: Col du Galibier

18 km at 6.9 percent. The mountain publishes its terms and waits.

**Km 0–8:** Conversation pace, false confidence. The valley lies to everyone equally.

**Km 8–14:** The hairpins. Heart rate at threshold, thoughts reduced to one syllable each. Watts are honest in a way feelings never are.

**Km 14–17:** The tunnel junction. Choose the old road, always — suffering deserves a view.

**Summit, 2 642 m:** Four minutes of being briefly, completely simple.

What you train is not the legs. It is the negotiation with the voice that suggests stopping. Today the vote was 51–49. A win is a win.

*Off-season: [[walk-log-sentier-des-caps]].*',
'public', 'en', 0.81, '2026-06-08 13:47:00', '2026-06-08 13:47:00', '{"theme":"apex"}'),

('sd00027', 'manifesto-for-an-unreadable-poster', 'test-system-user', 'Manifesto for an Unreadable Poster',
'Legibility is a contract; some posters are right to break it. In defence of type that fights back.',
'---
title: "Manifesto for an Unreadable Poster"
theme: avantgarde
---

# Manifesto for an Unreadable Poster

Legibility is a contract. Some posters are right to break it.

A concert poster you decode in four seconds has charged you four seconds of attention — and attention, once spent, becomes memory. The Weingart students knew it; the punk flyers knew it; every theatre poster that made you tilt your head knew it.

**Rules for breaking rules:**

1. Earn it — chaos with a grid underneath, or it is just noise.
2. One transgression at a time. Break the baseline OR the contrast. Both is a tantrum.
3. The information must survive. Barely. *Barely* is the art.

Type that fights back is type that gets remembered. The rest is signage.

*The grid we are breaking: [[muller-brockmann-three-posters]].*',
'public', 'en', 0.76, '2026-05-15 23:59:00', '2026-05-15 23:59:00', '{"theme":"avantgarde"}'),

('sd00028', 'le-manifeste-du-jardin-lent', 'test-system-user', 'Le manifeste du jardin lent',
'Nous refusons le fil. Nous plantons des notes. Un manifeste en sept lignes, sans excuses.',
'---
title: "Le manifeste du jardin lent"
theme: manifeste
---

# Le manifeste du jardin lent

Nous refusons le fil — le scroll est une faim que rien ne nourrit.

Nous plantons des notes. Certaines meurent en sept jours ; c''est le compost, pas un échec.

Nous mesurons la gravité, jamais l''engagement.

Nous laissons l''intelligence artificielle **lire** — jamais écrire.

Nous croyons que la beauté est un dû, pas une option payante.

Nous gardons nos fichiers. Les plateformes passent ; le markdown reste.

Et nous écrivons en français quand le cœur le demande, parce qu''un jardin pousse dans sa langue.

*La version longue, en anglais : [[the-quiet-web-is-coming-back]].*',
'public', 'fr', 0.89, '2026-06-10 08:30:00', '2026-06-10 08:30:00', '{"theme":"manifeste"}'),

('sd00029', 'toast-pour-m-et-a', 'test-system-user', 'Toast pour M. & A.',
'Trois minutes, deux verres levés, une seule phrase à retenir. Le discours du témoin, conservé ici.',
'---
title: "Toast pour M. & A."
theme: mariage
---

# Toast pour M. & A.

*Prononcé le 6 juin, conservé ici pour les anniversaires.*

On m''a donné trois minutes et un micro ; vous me connaissez, j''ai négocié pour quatre.

M., je t''ai vu réparer un moteur à moins vingt et pleurer devant un film d''animation la même semaine. A., tu es la seule personne qui l''ait jamais battu au cribbage et il t''a demandée en mariage quand même — c''est ça, l''amour : perdre avec joie.

Une seule phrase à retenir, et elle n''est pas de moi : *l''amour ne consiste pas à se regarder l''un l''autre, mais à regarder ensemble dans la même direction.*

À M. et A. — même direction, mêmes flocons, même motoneige.

Levez vos verres. ⁂',
'public', 'fr', 0.86, '2026-06-07 22:15:00', '2026-06-07 22:15:00', '{"theme":"mariage"}'),

('sd00030', 'reflexion-fins-de-journee', 'test-system-user', 'Réflexion : les fins de journée',
'Le soir ne conclut rien ; il dépose. Petite phénoménologie de dix-sept heures quarante.',
'---
title: "Réflexion : les fins de journée"
theme: reflexion
---

# Réflexion : les fins de journée

Le soir ne conclut rien ; il dépose.

Il y a une heure — dix-sept heures quarante, à peu près, selon la saison — où la lumière cesse d''éclairer les choses et se met à les *commenter*. Les objets du bureau deviennent des natures mortes. La tasse a une opinion. Le travail inachevé pèse moins lourd, soudain, parce qu''il a cessé d''être urgent et commencé d''être simplement vrai.

Je note ceci pour me souvenir : la productivité a des heures d''ouverture. La pensée, elle, fait surtout du temps supplémentaire au crépuscule.

*À relire les soirs de doute, avec [[a-note-on-doing-less]].*',
'public', 'fr', 0.84, '2026-04-26 17:40:00', '2026-04-26 17:40:00', '{"theme":"reflexion"}'),

('sd00031', 'how-to-write-a-readme-people-read', 'test-system-user', 'How to Write a README People Read',
'Your README has eight seconds. Spend them on what it does, not what it is.',
'---
title: "How to Write a README People Read"
theme: documentation
---

# How to Write a README People Read

Your README has eight seconds. Spend them well.

## The first line

What it **does**, not what it is. *"Turns any text into a beautiful page in ten seconds"* beats *"A modular publishing framework leveraging…"* every time, in every universe.

## The order

1. What it does — one sentence
2. Show it working — one block, copy-pasteable
3. Install — the real commands, tested today
4. The one gotcha everyone hits — be honest, save them the issue ticket

## The test

Hand it to someone tired. If they ask a question, the answer was missing. If they ask two, start over.

Documentation is hospitality. The reader is a guest who arrived hungry.

*House rules for guests: [[default-settings-are-a-design]].*',
'public', 'en', 0.85, '2026-05-06 14:03:00', '2026-05-06 14:03:00', '{"theme":"documentation"}'),

('sd00032', 'say-the-thing', 'test-system-user', 'Say the Thing',
'Drafts die of politeness. A short note on frankness as a writing technology.',
'---
title: "Say the Thing"
theme: frank
---

# Say the Thing

Drafts die of politeness.

You know the sentence. It is the one you wrote third paragraph down, wrapped in *perhaps* and *it could be argued*, wearing two hedges and a disclaimer like a child in three winter coats. It is the only sentence in the piece that matters.

Move it to the top. Take the coats off. Say the thing.

Frankness is not rudeness — it is respect for the reader''s time and your own spine. The polite version informs; the frank version *lands*.

**Test:** read the draft aloud. The sentence you lower your voice for? That one. First line. Go.

*Application of this principle: every word of [[le-manifeste-du-jardin-lent]].*',
'public', 'en', 0.82, '2026-03-05 07:20:00', '2026-03-05 07:20:00', '{"theme":"frank"}'),

('sd00033', 'an-empty-desk', 'test-system-user', 'An Empty Desk',
'Everything left the desk except the lamp, the keyboard and one pencil. Report from the other side.',
'---
title: "An Empty Desk"
theme: clean
---

# An Empty Desk

Everything left except the lamp, the keyboard, and one pencil.

Day one felt like an art installation. Day three, the desk stopped being a topic at all — which was the point. A clean surface is not a moral achievement; it is a *cache eviction*. The objects were open tabs.

What remains does more. The pencil gets used because it is the only pencil. The lamp feels deliberate at night, like a sentence with one verb.

Minimalism fails when it becomes a hobby of acquiring less. It works when it is just this: a quiet place for the next thought to land.

*The maximalist rebuttal: [[an-ode-to-ornament]].*',
'public', 'en', 0.8, '2026-02-25 21:34:00', '2026-02-25 21:34:00', '{"theme":"clean"}'),

('sd00034', 'aldus-in-venice-1495', 'test-system-user', 'Aldus in Venice, 1495',
'He invented the pocket book, the semicolon''s best years, and italic type — to make thinking portable.',
'---
title: "Aldus in Venice, 1495"
theme: venetian
---

# Aldus in Venice, 1495

He wanted the classics to fit in a saddlebag.

Aldus Manutius, printer of Venice, invented the *libelli portatiles* — pocket books — because scholarship chained to a lectern is scholarship rationed. To fit more thought per page he commissioned a slanted, narrow letter from Francesco Griffo: **italic type**, born as a compression algorithm, remembered as elegance.

His dolphin-and-anchor mark meant *festina lente* — hurry slowly. Five hundred years later it remains the only honest project management methodology.

Every paperback in your bag is his descendant. Every italic word in this garden tips its hat to Venice.

*What readers did with his margins: [[marginalia-found-in-used-books]].*',
'public', 'en', 0.87, '2026-04-03 12:12:00', '2026-04-03 12:12:00', '{"theme":"venetian"}'),

('sd00035', 'pour-adrien', 'test-system-user', 'Pour Adrien',
'Quelques lignes mises de côté, pour plus tard. Les pages les plus courtes sont souvent les plus lourdes.',
'---
title: "Pour Adrien"
theme: adrien
---

# Pour Adrien

Quelques lignes mises de côté, pour plus tard.

Un jour tu demanderas à quoi ressemblait le monde quand tu étais petit. Voici une preuve : on plantait des notes dans un jardin numérique en se demandant si quelqu''un les lirait. C''était une époque sincère.

Ce que je veux que tu saches tient en trois choses : pose des questions même quand tu connais la réponse, repère les gens qui réparent plutôt que ceux qui remplacent, et garde toujours un fichier que personne ne peut t''enlever.

Le reste, on le découvrira ensemble.

⁂',
'public', 'fr', 0.9, '2026-06-11 20:00:00', '2026-06-11 20:00:00', '{"theme":"adrien"}');

-- ═══ CUSTOM TOKENS — temperament base + personal palette (the promise kept) ══

INSERT OR IGNORE INTO notes (nano_id, slug, owner_id, title, excerpt, content, visibility, lang, content_score, created_at, updated_at, frontmatter) VALUES
('sd00036', 'a-lavender-letter', 'test-system-user', 'A Lavender Letter',
'The Humanist temperament wearing a borrowed palette — proof that a note can dress itself in frontmatter.',
'---
title: "A Lavender Letter"
theme: humanist
color-light-background: "#f6f3fa"
color-light-accent: "#7c5cba"
color-dark-background: "#241f2e"
color-dark-accent: "#b29ddd"
color-header: "#7c5cba"
---

# A Lavender Letter

This page dressed itself.

Look at the frontmatter of this note and you will find the whole wardrobe: a Humanist base, then five lines of colour. No stylesheet was harmed; no theme was forked. The note simply *asked*.

That is the quiet superpower of the garden — the [[grid-as-a-promise|temperaments]] carry the typography, and your frontmatter carries the mood. Lavender today. Anything tomorrow.

> A theme is a house. Tokens are how you hang your own paintings.

*The full wardrobe catalogue lives in the [[how-to-write-a-readme-people-read|docs]].*',
'public', 'en', 0.83, '2026-06-09 10:10:00', '2026-06-09 10:10:00', '{"theme":"humanist","color-light-background":"#f6f3fa","color-light-accent":"#7c5cba","color-dark-background":"#241f2e","color-dark-accent":"#b29ddd","color-header":"#7c5cba"}'),

('sd00037', 'construct-in-crimson', 'test-system-user', 'Construct in Crimson',
'The International temperament, one token swapped. Swiss discipline does not mind a red coat.',
'---
title: "Construct in Crimson"
theme: international
color-accent: "#c92a2a"
font-header: "Archivo"
font-header-weight: "900"
---

# Construct in Crimson

Swiss discipline does not mind a red coat.

One temperament, two tokens: the accent pushed to crimson, the headers handed to Archivo at maximum weight. The grid underneath never flinched — that is the point of a grid.

**Emphasis becomes a siren.** *Italics become a flag.* The page keeps its manners and changes its temperature.

Customisation in this garden is not a settings panel. It is five lines of YAML travelling inside the note itself, owner included, forever. Fork nothing. Carry everything.

*The unmodified original: [[grid-as-a-promise]].*',
'public', 'en', 0.8, '2026-06-09 10:40:00', '2026-06-09 10:40:00', '{"theme":"international","color-accent":"#c92a2a","font-header":"Archivo","font-header-weight":"900"}'),

('sd00038', 'night-studies', 'test-system-user', 'Night Studies',
'The Gallery temperament after dark — custom near-black walls for photographs that bring their own light.',
'---
title: "Night Studies"
theme: gallery
color-light-background: "#1a1a1d"
color-light-foreground: "#d8d5d0"
color-dark-background: "#121214"
cover: "https://picsum.photos/id/1062/1200/800"
---

# Night Studies

Some photographs bring their own light. The wall should get out of the way.

![Study V](https://picsum.photos/id/1062/1600/1000)

*Study V — Sodium lamps, negotiating with the dark*

![Study VI](https://picsum.photos/id/219/1600/1000)

*Study VI — The city, off duty*

This is the [[fog-studies|same gallery]] with the lights dimmed by frontmatter: three colour tokens turn the museum nocturnal. The curator did not repaint the building — just the room.

⁂',
'public', 'en', 0.85, '2026-06-10 23:30:00', '2026-06-10 23:30:00', '{"theme":"gallery","color-light-background":"#1a1a1d","color-light-foreground":"#d8d5d0","color-dark-background":"#121214"}');

-- Ensure all public seed notes have publish: true so they are live and reachable
UPDATE notes
SET frontmatter = json_set(COALESCE(frontmatter, '{}'), '$.publish', json('true'))
WHERE visibility IN ('public', 'unlisted')
  AND (json_extract(frontmatter, '$.publish') IS NULL OR json_extract(frontmatter, '$.publish') = '');


