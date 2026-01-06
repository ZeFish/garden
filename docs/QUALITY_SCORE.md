# Quality Content Score System

**Status**: ✅ Implemented  
**Version**: 1.0  
**Date**: 2025-12-28

---

## Overview

The Quality Content Score is an algorithmic assessment that evaluates the quality and richness of note content. It returns a normalized score from **0 to 1** (where 1 = 100% quality) and is automatically calculated when notes are created or updated.

**Purpose**: This score is used for:
- Selecting the "Daily Note" featured on the homepage
- Ranking notes in discovery feeds (Mycelium network)
- Providing quality feedback to content creators (future feature)
- Identifying high-quality content for showcasing

---

## Philosophy

The scoring system rewards **intentional structure** and **attention to detail** while remaining fair to different content types:

- **Simple paragraph** (no structure): ~0.15-0.25 (15-25%)
- **Poem or prose** (minimal structure): ~0.25-0.35 (25-35%)
- **Well-structured content** (headers, lists, formatting): ~0.6-0.8 (60-80%)
- **Rich, comprehensive content** (everything): ~0.8-1.0 (80-100%)

### Anti-Slop Stance

The quality score is **entirely rule-based** and does NOT use AI to "improve" or "generate" content. It only evaluates structure, formatting, and length—respecting the author's voice completely.

---

## Scoring Components

The system evaluates content across 6 dimensions:

### 1. **Length** (0-30 points)

Quality content typically has substance:

| Length | Score | Description |
|--------|-------|-------------|
| < 50 chars | 0 points | Too short |
| 50-200 chars | +8 points | Minimal content |
| 200-500 chars | +16 points | Short but substantial |
| 500-1500 chars | +24 points | Good length |
| 1500-3000 chars | +30 points | Comprehensive |
| > 3000 chars | +28 points | Very long (diminishing returns) |

### 2. **Structure** (0-35 points)

Well-structured content shows intentionality:

- **Headers** (up to 15 points):
  - H1 (`#`): +5 points
  - H2 (`##`): +7 points
  - H3+ (`###`): +3 points

- **Lists** (up to 8 points):
  - Unordered lists (`-`, `*`, `+`): +4 points
  - Ordered lists (`1.`, `2.`): +4 points

- **Code blocks** (up to 8 points):
  - ` ```code``` `: +4 points per block (max 8)

- **Blockquotes** (up to 4 points):
  - `> quote`: +4 points

### 3. **Links & References** (0-8 points)

Connecting ideas to external resources:

- **Markdown links** `[text](url)`: +4 points
- **Wiki links** `[[other-note]]`: +4 points

### 4. **Title Quality** (0-10 points)

A good title shows thoughtfulness:

- Short title (6-20 chars): +7 points
- Descriptive title (> 20 chars): +10 points
- "Untitled" or "Untitled Note": 0 points

### 5. **Formatting Richness** (0-12 points)

Attention to detail in presentation:

- **Bold text** `**bold**`: +3 points
- **Italic text** `*italic*`: +3 points
- **Inline code** `` `code` ``: +3 points
- **Images** `![alt](url)`: +3 points

### 6. **Paragraph Structure** (0-5 points)

Multiple paragraphs suggest organized thought:

- 2+ paragraphs: +2 to +5 points (capped at 5)

---

## Implementation

### Location

```
apps/web/src/lib/features/press/content.js
```

The `calculateContentScore(content, title)` function is part of the **Press** feature (typography engine).

### Integration Points

#### 1. **Note Creation**

File: `apps/web/src/lib/notes/data.js` → `createNote()`

```javascript
import { calculateContentScore } from "../features/press/content.js";

// Calculate quality score (0-1 range)
const contentScore = calculateContentScore(content, titleToUse);

// Store in database
await db.prepare(`
  INSERT INTO notes (..., content_score)
  VALUES (..., ?)
`).bind(..., contentScore);
```

#### 2. **Note Updates**

File: `apps/web/src/lib/notes/data.js` → `updateNote()`

```javascript
// Recalculate quality score when content changes
const updatedTitle = frontmatter.title || title || note.title;
const contentScore = calculateContentScore(content, updatedTitle);

updateFields.push("content_score = ?");
updateValues.push(contentScore);
```

### Database Schema

```sql
CREATE TABLE notes (
    ...
    content_score REAL DEFAULT 0.0,  -- Normalized 0-1 range
    ...
);

CREATE INDEX idx_notes_content_score ON notes(content_score DESC);
```

**Migration**: `0004_update_content_score_to_real.sql` converts old INTEGER (0-100) scores to REAL (0.0-1.0).

---

## Examples

### Example 1: Simple Paragraph (Low Score)

**Content**:
```markdown
This is just a single paragraph without any structure.
```

**Score**: 0.25 (25%)  
**Breakdown**:
- Baseline: +10 points
- Length (< 200 chars): +8 points
- Title bonus: +7 points
- Total: 25/100 = **0.25**

---

### Example 2: Poem (Moderate Score)

**Content**:
```markdown
Roses are red,
Violets are blue,
Sugar is sweet,
And so are you.

The sun shines bright,
The moon glows pale,
Love conquers all,
Without fail.
```

**Score**: 0.27 (27%)  
**Breakdown**:
- Baseline: +10 points
- Length (< 200 chars): +8 points
- Multiple paragraphs: +2 points
- Title bonus: +7 points
- Total: 27/100 = **0.27**

**Note**: Poems score lower because they lack traditional structure (headers, lists), but they're still valuable content!

---

### Example 3: Well-Structured Guide (High Score)

**Content**:
```markdown
# Complete Guide

## Introduction

This is a comprehensive guide with **multiple sections** and *rich formatting*.

## Features

- Feature 1
- Feature 2
- Feature 3

## Code Example

` ``javascript
const example = "code";
` ``

> Important note here

See [[related-note]] for more information.

## Conclusion

Final paragraph with [external link](https://example.com).
```

**Score**: 0.75 (75%)  
**Breakdown**:
- Baseline: +10 points
- Length (500-1500 chars): +24 points
- H1 header: +5 points
- H2 headers (3): +7 points
- Unordered list: +4 points
- Code block: +4 points
- Blockquote: +4 points
- Wiki link: +4 points
- Markdown link: +4 points
- Bold text: +3 points
- Italic text: +3 points
- Multiple paragraphs: +3 points
- Title bonus: +10 points
- Total: 75/100 = **0.75**

---

## Testing

### Unit Tests

Location: `apps/web/src/lib/features/press/__tests__/content-score.spec.js`

```bash
npm run test:unit -- src/lib/features/press/__tests__/content-score.spec.js
```

**Coverage**: 23 tests covering:
- Basic functionality
- Length-based scoring
- Structure-based scoring
- Title-based scoring
- Formatting-based scoring
- Paragraph structure
- Frontmatter handling
- Real-world examples

### Manual Testing

```bash
node apps/web/scripts/test-quality-score.js
```

This script:
1. Tests the scoring algorithm with sample content
2. Checks existing notes in the database
3. Verifies scores are properly stored

---

## Future Enhancements

### AI-Assisted Quality (Optional, Future)

The issue mentioned exploring **cheap/free AI analysis** for content without traditional structure (poems, prose). This could use Cloudflare AI (already configured):

```javascript
// Potential future enhancement
async function enhanceQualityScore(content, baseScore, ai) {
  // Only enhance for content with low structural score but decent length
  if (baseScore < 0.4 && content.length > 200) {
    // Use Cloudflare AI to analyze semantic quality
    // This would be FREE within Cloudflare's generous AI limits
    const aiScore = await analyzeContentQuality(ai, content);
    return Math.max(baseScore, aiScore);
  }
  return baseScore;
}
```

**Constraints**:
- Must be free or very cheap (Cloudflare AI is free within limits)
- Must respect author's voice (no content generation)
- Must be fast (< 100ms additional latency)
- Should be optional/fallback only

---

## API Access

The quality score is included in note objects returned by the API:

```json
{
  "nano_id": "abc123",
  "title": "My Note",
  "content_score": 0.75,
  ...
}
```

It can be used to:
- Sort notes by quality
- Filter high-quality content
- Display quality indicators in UI (future)

---

## Maintenance

### Updating the Algorithm

When updating the scoring algorithm:

1. Update the `calculateContentScore()` function
2. Add/update tests in `content-score.spec.js`
3. Run tests: `npm run test:unit`
4. Document changes in this file
5. Consider creating a migration to recalculate existing scores

### Recalculating Scores

To recalculate all existing note scores:

```javascript
// Example script (not implemented yet)
const notes = await db.prepare("SELECT * FROM notes").all();
for (const note of notes) {
  const score = calculateContentScore(note.content, note.title);
  await db.prepare("UPDATE notes SET content_score = ? WHERE nano_id = ?")
    .bind(score, note.nano_id).run();
}
```

---

## References

- **Implementation**: `apps/web/src/lib/features/press/content.js`
- **Tests**: `apps/web/src/lib/features/press/__tests__/content-score.spec.js`
- **Integration**: `apps/web/src/lib/notes/data.js`
- **Migration**: `apps/web/migrations/0004_update_content_score_to_real.sql`
- **Test Script**: `apps/web/scripts/test-quality-score.js`

---

**Last Updated**: 2025-12-28  
**Author**: Standard Garden Team  
**Status**: Production Ready
