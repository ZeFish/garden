---
title: "Respect for the World"
aliases: []
created: 2026-06-20 14:03
modified: 2026-09-14 18:41
mode: read
permalink: "why/respect-for-world"
publish: true
tags: []
theme: 
type: note
visibility: public
order: 50
---

# Respect for the World

**Build sustainably. Efficiency is ethics.**

---

## The Problem

The modern web is wasteful:

- Megabytes of JavaScript for simple pages
- Servers spinning up and down wastefully
- Data centers consuming massive energy
- Unnecessary API calls and database queries
- Bloated frameworks that ship 90% unused code

**Every wasted byte is energy burned. Every inefficiency is ecological harm.**

Standard Garden refuses this waste.

---

## Our Promise

Efficient code running on the edge isn’t just good engineering—it’s **ecological stewardship**.

Our target is not financial extraction, but **ecological balance**. We aim to host thousands of interconnected thoughts while leaving no trace on the earth.

This isn’t about being cheap. It’s about being **responsible to the soil that feeds us**.

---

## What This Means in Practice

### 1. Edge Computing (No Servers)

We run on **Cloudflare’s edge network**:

- Zero cold starts (no servers to spin up)
- Minimal energy waste (code runs where users are)
- Infinite scale (network handles traffic naturally)
- <50ms latency globally (fast = efficient)

Traditional serverless:

```yml
User in Tokyo → US-East server → 200ms latency
Server spins up → 500ms cold start
Database query → 100ms round trip
Total: ~800ms + energy waste
```

Standard Garden (edge):

```yml
User in Tokyo → Tokyo edge node → 20ms latency
Already running → 0ms cold start
D1 query at edge → 30ms
Total: ~50ms + minimal energy
```

**16x faster. Fraction of the energy.**

### 2. Static-First Architecture

We pre-render everything possible:

- Pages built once, served millions of times
- No server-side rendering per request
- Minimal compute per user
- HTML cached at the edge

**One build = infinite reads**. That’s efficiency.

### 3. Minimal Payloads

Every byte is scrutinized:

```yml
Typical React app:
- React: 130kb
- Router: 30kb
- UI library: 200kb
- State management: 50kb
- Utilities: 100kb
Total: ~510kb just to start

Standard Garden:
- Astro (static): 0kb
- Svelte 5 islands: 15kb
- Utilities: 10kb
- CSS: 30kb
Total: ~55kb

9x smaller payload.
```

**Smaller payloads = less bandwidth = less energy.**

### 4. Database Efficiency

Cloudflare D1 (SQLite at the edge):

- **FTS5 full-text search**: Fast, indexed, efficient
- **Prepared statements**: Query plan cached
- **Smart indexes**: Only what’s needed
- **Self-healing search**: Triggers maintain indexes automatically

No full table scans. No N+1 queries. No waste.

### 5. Storage Efficiency

Cloudflare R2 (object storage):

- Zero egress fees (no penalty for serving content)
- Efficient compression (gzip/brotli)
- Lazy loading (only fetch what’s needed)
- Content-addressed (deduplication)

---

## The Ecology of Sustainability

We do not build sprawling data centers that require rivers to cool. By resting on the Edge, we use only the exact amount of sunlight and water needed for the seed to grow. 

**This isn’t luck—it’s natural architecture.**

Edge computing is inherently more sustainable than burning forests to power traditional servers. We exist as a light mist over the canopy, rather than a heavy footprint on the ground.

---

## What This Enables

### 1. Free Tier Forever

Because hosting is cheap, we can offer a **generous free tier**:

- 10 permanent notes
- Full typography engine
- Command palette
- Search and discovery
- No time limit

**Free doesn’t mean “temporarily free until we need to monetize.”**

It means *“actually free because we’re efficient.”*

### 2. The Perennial Patch

For those who wish to establish deep roots, the Perennial membership ($80/year) is the water that sustains the patch. 

Because we do not waste energy, this small contribution is enough to tend the soil forever. We do not need to extract value from your attention. 

Traditional platforms demand your time to pay their server bills. We ask only for a gentle rain to keep the garden green.

### 3. No Artificial Growth

We do not force the harvest. There are no venture capital algorithms forcing us to grow faster than the seasons allow:

- No growth-at-all-costs mentality
- No pivot to advertisements when the drought comes

**A sustainable ecosystem = a sustainable planet.**

---

## The Technical Implementation

### Code Efficiency Standards

Every feature must justify its weight:

```javascript
// ❌ Bad: Import entire library
import _ from "lodash"; // 70kb

// ✅ Good: Import specific function
import debounce from "lodash-es/debounce"; // 3kb

// ✅ Better: Write it yourself if simple
function debounce(fn, ms) {
  /* 10 lines */
} // 0.1kb
```

### Performance Budget

Hard limits enforced by CI:

- **JavaScript bundle**: <100kb total
- **CSS bundle**: <30kb
- **First Paint**: <1s
- **Time to Interactive**: <2s
- **Lighthouse Score**: >95

If you exceed these, CI fails. **No exceptions.**

### Build Optimization

Every build is optimized:

- Tree-shaking (remove unused code)
- Minification (remove whitespace)
- Compression (gzip/brotli)
- Code splitting (load what’s needed)
- Image optimization (WebP, proper sizing)

**We ship the minimum viable bytes.**

---

## Database Best Practices

### Efficient Queries

```javascript
// ❌ Bad: N+1 query problem
for (const user of users) {
  const notes = await db
    .prepare("SELECT * FROM notes WHERE owner_id = ?")
    .bind(user.id)
    .all();
}

// ✅ Good: Single query with JOIN
const placeholders = userIds.map(() => "?").join(", ");
const notes = await db
  .prepare(
    `
    SELECT users.*, notes.*
    FROM users
    LEFT JOIN notes ON notes.owner_id = users.id
    WHERE users.id IN (${placeholders})
  `,
  )
  .bind(...userIds)
  .all();
```

### Smart Indexing

Only index what’s queried:

```sql
-- ❌ Bad: Index everything
CREATE INDEX idx_all ON notes(owner_id, slug, visibility, created_at, updated_at);

-- ✅ Good: Index what's actually used
CREATE INDEX idx_owner_slug ON notes(owner_id, slug);
CREATE INDEX idx_visibility ON notes(visibility) WHERE visibility = 'public';
```

### FTS5 Search

Full-text search without external services:

```sql
-- SQLite FTS5 is incredibly efficient
CREATE VIRTUAL TABLE notes_fts USING fts5(
  title, content,
  content='notes',
  content_rowid='id'
);

-- Automatic trigger keeps it in sync
-- (self-healing search index)
```

---

## Monitoring Efficiency

We track our environmental impact:

### Metrics We Watch

1. **Total monthly costs** (target: <$200 for 10k users)
2. **Average request size** (target: <100kb)
3. **Edge cache hit rate** (target: >90%)
4. **Database query time** (target: <50ms p95)
5. **Total bandwidth** (target: <1GB per user per month)

### Tools We Use

- Cloudflare Analytics (built-in, free)
- Lighthouse CI (performance enforcement)
- Bundle size checks (GitHub Actions)
- Database query profiling (EXPLAIN QUERY PLAN)

**What gets measured gets optimized.**

---

## Examples

### Inefficient (Typical SaaS)

```yml
User creates note:
1. Hit AWS Lambda (cold start: 500ms)
2. Parse request (50ms)
3. Validate (20ms)
4. Query Postgres (100ms)
5. Upload to S3 (200ms)
6. Update Elasticsearch (150ms)
7. Invalidate Redis cache (30ms)
8. Return response (50ms)

Total: ~1100ms
Cost per request: ~$0.001
Energy: High
```

### Efficient (Standard Garden)

```yml
User creates note:
1. Hit edge function (0ms cold start)
2. Validate (5ms)
3. Insert to D1 (20ms)
4. Save to R2 (30ms)
5. Update FTS5 (automatic trigger)
6. Return response (10ms)

Total: ~65ms
Cost per request: ~$0.00001
Energy: Minimal
```

**17x faster. 100x cheaper. Fraction of the energy.**

---

## The Litmus Test

Before adding any feature, ask:

**“Does this waste resources?”**

- If it adds unnecessary API calls → reject
- If it bloats the bundle → reject
- If it requires heavy computation → rethink
- If it can be pre-rendered → do that instead

**Waste is a moral failure, not just an engineering one.**

---

## For Developers

When writing code:

1. **Measure everything**: Bundle size, query time, API calls
2. **Profile first, optimize second**: Don’t guess where waste is
3. **Use the platform**: Native APIs are often smaller and faster
4. **Cache aggressively**: Compute once, serve many times
5. **Lazy load everything**: Don’t load what you don’t need

### Code Review Checklist

- [ ] Does this add to the bundle? (Run `npm run build` and check size)
- [ ] Does this make unnecessary API calls?
- [ ] Can this be pre-rendered or cached?
- [ ] Are database queries indexed?
- [ ] Is this feature worth its weight?

**If you can’t justify the waste, don’t merge it.**

---

## The Long View

Standard Garden is built to last **decades**, not quarters.

Efficiency isn’t about cost-cutting. It’s about:

- **Ecological responsibility**: Less energy, less waste
- **Financial sustainability**: Can run forever without VC funding
- **User respect**: Fast experiences for everyone, everywhere
- **Developer sanity**: Simple architecture that doesn’t break

**Slow, inefficient systems die. Fast, efficient ones endure.**

---

## Further Reading

- [Respect for the Author](/guide/why/respect-for-author) - The first pillar
- [Respect for the Reader](/guide/why/respect-for-reader) - The second pillar
- [The Three Pillars](/guide/why/three-respects) - Overview of all pillars

---

*Efficiency is kindness to the world. We practice it without compromise.*
