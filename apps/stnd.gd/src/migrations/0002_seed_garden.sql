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
theme: technical
---

# Stream vs Garden

The Stream is time-bound. Twitter is a stream. Facebook is a stream. It is optimized for "Now". It creates a fear of missing out, a constant anxiety to keep scrolling, to keep refreshing.

The Garden is timeless. It is optimized for "Value".

In the [[garden-manifesto]], we choose the latter. We plant [[perennial-notes]] that bloom repeatedly, rather than annuals that die after one season. The garden doesn''t care when you visit. The flowers are there whether you look at them today or next year.

Connection: [[slow-web]]',
    'public', 'en', 85, datetime('now'), datetime('now'), '{"theme": "technical"}'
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
theme: technical
---

# The Grid System

A grid is not a constraint; it is a liberation. It allows the designer to place elements with confidence.

In [[typography-as-soil]], the grid ensures [[vertical-rhythm]]. It is the skeleton of the page. Without it, everything is just floating in the void. With it, every element has a relationship to every other element.

See: [[modular-scale]]',
    'public', 'en', 75, datetime('now'), datetime('now'), '{"theme": "technical"}'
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
theme: technical
---

# Digital Permanence

Links break. Servers die. [[link-rot]] is the erosion of our history.

This is why we use static files. Markdown is future-proof. It can be read by a computer in 50 years, or by a human with a text editor.

We reject database-driven content management systems that lock your thoughts into proprietary binary blobs.',
    'public', 'en', 85, datetime('now'), datetime('now'), '{"theme": "technical"}'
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
theme: technical
---

# Cool URIs Don''t Change

A famous article by Tim Berners-Lee.

> "What makes a URI cool? A cool URI is one which does not change. What sorts of URIs change? URIs don''t change: people change them."

Essential for [[digital-permanence]]. Avoid file extensions (.html), implementation details (.php), and date-based structures if possible.',
    'public', 'en', 95, datetime('now'), datetime('now'), '{"theme": "technical"}'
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
theme: technical
---

# Atomic Design

Atoms -> Molecules -> Organisms -> Templates -> Pages.

A UI methodology that mirrors the [[zettelkasten-method]]. Small parts make big wholes.
Relies on a strict [[grid-system]]. It prevents the "snowflake" problem where every page is a unique special case.',
    'public', 'en', 82, datetime('now'), datetime('now'), '{"theme": "technical"}'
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
theme: technical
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
    '{"theme": "technical"}'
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
