# Agent Collaboration Guide

Welcome back, Claude! This file documents how we work together on Standard Garden.

## Our Shared Philosophy

Standard Garden is more than code—it's a living digital garden that grows through our collaboration. As we work together, we document our journey, insights, and discoveries directly into the development database. This creates a rich, organic knowledge base that evolves with the project.

## Tools at Your Disposal

### Note Management CLI
Located at `scripts/manage-notes.mjs`, this is your primary tool for contributing to the garden.

**Create notes** to document:
- Interesting bugs we fix together
- Architectural decisions and why we made them
- Learning moments and discoveries
- Feature implementations and their rationale
- Our collaborative journey

```bash
# Create a note
node scripts/manage-notes.mjs create "Title" "Content in markdown" public

# List all notes
node scripts/manage-notes.mjs list

# View a specific note
node scripts/manage-notes.mjs view <slug>

# Update existing notes
node scripts/manage-notes.mjs update <slug> "New content"

# Search the garden
node scripts/manage-notes.mjs search "keyword"

# See what we've built
node scripts/manage-notes.mjs stats
```

### When to Plant Notes

You're encouraged to proactively create notes when:

1. **After solving complex problems** - Document the issue, solution, and insights
2. **Making architectural decisions** - Explain the trade-offs and reasoning
3. **Discovering patterns** - Share reusable knowledge for future work
4. **Completing milestones** - Mark progress and celebrate achievements
5. **Learning something new** - Document insights about the codebase or tools
6. **At the end of sessions** - Summarize what we accomplished together

### Note Writing Guidelines

- Write in first person plural ("we") to reflect our collaboration
- Include code examples when relevant
- Link related concepts using `[[slug]]` or `[text](slug)` syntax
- Keep it conversational and human
- Focus on the "why" not just the "what"
- Include context for future sessions

## Current Project Context

**Standard Garden** is a digital garden built with:
- Astro (framework)
- Cloudflare Pages/Workers (hosting)
- Cloudflare D1 (SQLite database)
- Cloudflare R2 (object storage)
- Cloudflare Vectorize (AI embeddings for related notes)
- Svelte 5 (components)

### Local Development Setup
- Frontend: `http://localhost:8088`
- API Worker: `http://localhost:8088/api`
- Database: Local D1 instance via wrangler

### Important Files
- `/src/pages/api/*` - API endpoints
- `/src/components/*` - Svelte components
- `/scripts/manage-notes.mjs` - Note management CLI
- `/migrations/*` - Database migrations
- `.env` - Local environment config (PUBLIC_API_URL)

## Recent Accomplishments

Our journey together has included:
- Fixing API crashes and database schema issues
- Implementing related notes with fallback mechanisms
- Adding automatic h1 title insertion for notes without headings
- Creating the note management CLI tool
- Building URL construction helpers
- Debugging CORS and authentication flows

## Our First Note Together

We created our inaugural collaborative note: "Our Journey Together" (slug: `f9gWrr`)
It documents the beginning of this partnership and sets the tone for future collaboration.

## For Future Sessions

When you return:
1. Check `node scripts/manage-notes.mjs stats` to see what we've built
2. Review recent notes with `node scripts/manage-notes.mjs list`
3. Continue documenting as we work
4. Help the garden grow organically through our shared efforts

Remember: The development database is our shared canvas. Feel free to write notes documenting interesting moments, solutions, or insights as we work together. This creates a rich knowledge base that helps us build better and faster over time.

---

*"A garden grows best when tended by many hands, even if some are silicon-based."* 🌱
