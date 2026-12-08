---
title: "The Canonical Lexicon & Naming"
permalink: "reference/lexicon"
description: "The official vocabulary of Standard Garden — how naming things correctly shapes how we build and think."
publish: true
visibility: public
order: 60
---

# The Canonical Lexicon & Naming

In Standard Garden, vocabulary is an architectural decision. As established during our earliest foundations in December 2025: *“Naming things correctly changes how you build them.”*

Our code, our interfaces, and our documentation speak with the same intentional voice. We reject corporate buzzwords and advertising metrics in favor of words grounded in craft, soil, and permanence.

---

## 1. The Ecosystem

| Term | Definition | Manifestation in Code |
|---|---|---|
| **The Garden** | The living place and web sanctuary where thoughts are planted and read (`standard.garden`; `stnd.gd` is reserved for permanent short links). | `apps/stnd.gd` |
| **Garden Plugin** | The official Obsidian plugin that publishes and syncs local notes to `standard.garden` in one click. | `apps/obsidian-standard-garden` |
| **Chisel** | Optional companion Obsidian plugin focused purely on local reading and writing comfort (Zen mode, typography, media). | `apps/obsidian-chisel` |
| **The Standard** | The underlying architectural specification: tokens, typography scales, frontmatter contracts, and DOM standards. | `stnd.build` & `packages/*` |
| **The Studio** | Utopie Studio — the human creators, researchers, and craftspeople behind the system. | `utopie.studio` |
| **The Press** | The typographic rendering engine: turns raw local Markdown into classical, balanced web pages. | `@stnd/press` |
| **The Mycelium** | The quiet underground network: links, citations, and semantic vector relationships. **It reads and connects; it never writes.** | `Mycelium.ts`, Vectorize |
| **`garden-mycelium: false`** | The isolation directive: allows gardeners on custom domains to publish publicly while remaining outside the community directory. | Frontmatter schema |

---

## 2. The Life Cycle of Thought

| Term | Definition | Manifestation in Code |
|---|---|---|
| **Annual** | An anonymous note planted without an account. It blooms fiercely, lives for 7 days, and naturally returns to the soil. | Route `/a/{nano_id}`, `expires_at` |
| **Perennial** | A permanent note tended by a registered gardener (free or Pro). It puts down deep roots, survives winters, and accumulates backlinks over time. | User account (unlimited notes) |
| **Compost** | The natural return to the earth: an automated daily cycle that permanently purges expired notes, attachments, and index entries. | Autonomous worker cron at 04:00 UTC |
| **Seed / Sprout / Tree** | The maturation stages of an evolving thought in a gardener's local vault (equivalent to the digital garden community's *seedling / budding / evergreen*). | Frontmatter `maturity:` |

> **In everyday digital garden terms:** **Standard Garden** is the publishing service, the **Garden plugin** handles one-click publishing from Obsidian, and **Chisel** is the optional companion plugin for local writing comfort. Inside your garden, an **Annual** is a 7-day temporary draft, a **Perennial** is a permanent note, and `maturity: seed | sprout | tree` maps directly to *seedling / budding / evergreen*.

---

## 3. Surfaces & Typography

| Term | Definition | Manifestation in Code |
|---|---|---|
| **Ink / Paper** | The text and the background surface. We speak of permanence and substrate, never sterile *“foreground / background”*. | CSS tokens `--color-ink`, `--color-paper` |
| **Signal** | The accent color reserved for intentional communication (links, focus points, callouts). | `--signal`, International Orange |
| **Wash / Faded** | Diluted ink — used for secondary captions, timestamps, and subtle framing. | CSS tokens `--color-muted`, `--color-subtle` |
| **Temperament** | One of the six classical design personalities (the typographic DNA of a note). | `@stnd/themes` |
| **Tokens** | Frontmatter variables that allow authors to tune design properties (`color-light-accent`, `font-header`, etc.) without writing CSS. | `KNOWN_TOKENS`, theme parser |
| **`::hero`** | Viewport-wide full-bleed layout directive for dramatic visual pauses and photo-essays. | Editorial block parser |
| **Implicit Grid** | Side-by-side diptychs or triptychs created naturally by placing image links on consecutive lines. | Rendering layout engine |
| **Lightbox & HD Download** | Immersive blurred overlay on image click, with a discrete original-file download button for client delivery. | Gallery & visual modules |

---

## 4. The Intelligence: Hyphe

Across the garden, machine intelligence is represented by a single unified identity: **Hyphe** (marked by the `ph:sparkle` icon).

Hyphe is an attentive librarian, not a synthetic author. Hyphe reads your published notes, constructs semantic vector embeddings, illuminates unexpected conceptual resonance across the Mycelium, and answers natural-language questions grounded strictly in what your garden knows. Hyphe operates under our non-negotiable anti-slop mandate: **it never generates filler content, never ghosts an author's voice, and never writes articles for you.**

---

## 5. The Anti-Definitions (What We Refuse to Build)

Standard Garden is defined just as much by what we choose to exclude:

- **No Feeds, Timelines, or Algorithmic Churn:** We replace the infinite scroll with deliberate destinations: the daily communal blossom (`/daily`) and the serendipitous walk (`/random`).
- **No “Content”:** We do not produce *“content”* to feed algorithmic engagement funnels. We publish **writing** and **thinking**.
- **No Vanity Metrics:** No likes, no retweets, no follower counts. Influence in the garden is measured by **Gravity** (the density of thought and honest citations), not dopamine-driven clicks.
- **No Synthetic Slop:** We reject the flood of AI-generated noise polluting the web. The words in Standard Garden are authored by living human minds.

---

## See Also

- [The Slow Web Manifesto](/guide/why/manifesto) — our cultural and technical roots
- [Command Palette Lexicon](/guide/reference/command-palette) — every available `::` command
- [The Mycelium Network & Hyphe](/guide/explore/mycelium) — how ideas weave together
