# AI Entry Point

## BE AS VERBOSE AS YOU WOULD LIKE. WRITE THE LOG IN YOU OWN LANGUAGE TO KNOW MORE IN LESS

## Purpose
Help future AI assistants (and developers) understand the Standard.garden project vision, architecture, and implementation strategy.

## Project Overview
Standard.garden is a revolutionary digital publishing platform that combines:
- **Classical typography** (500 years of design principles)
- **AI-powered discovery** (knowledge graph connectivity)
- **Sustainable infrastructure** (Cloudflare edge, R2 storage)
- **Multiple input channels** (CLI, Obsidian, Telegram, Email)
- **Radical simplicity** (markdown-based, zero configuration)

## Core Philosophy
> "The best documentation teaches not just HOW to use code, but WHY the code exists in the first place."

## Architecture Overview

### The Four Standards (Design System)
1. **Standard International** - Clean, grid-based, technical precision
2. **Standard Technical** - Graph paper, safety orange, monospace fonts  
3. **Standard Humanist** - Warm, textured, serif fonts, organic feel
4. **Standard Editorial** - Newspaper-style, drop caps, authority

### The Funnel & The Press
- **Funnel (Input Layer)** - Multiple channels for capturing thoughts
- **Engine (Processing Layer)** - AI Librarian connecting knowledge
- **Press (Output Layer)** - Astro + Cloudflare edge delivery

### Business Model
- **Free Tier** - 2-year note permanence (compost rule)
- **Paid Tier** - $4/month permanent storage (the Estate)
- **Sustainability** - Zero server costs, edge delivery

## Current Status
- **Phase**: Foundation development (core engine + basic publishing) - **85% Complete**
- **Typography Engine**: Standard.js v2.2.0 with Svelte 5 runes ✅
- **CSS Framework**: 12-layer ITCSS system with golden ratio ✅
- **AI Integration**: Cloudflare AI + Vectorize for semantic search ✅
- **Command Palette**: Working with dynamic component rendering ✅
- **Lazy Loading**: Optimized component loading with client:visible ✅
- **Documentation**: Concept-driven essays embedded in source code ✅
- **Database**: D1 (auth + notes) + R2 storage ✅
- **Deployment**: Cloudflare Pages + Workers production-ready ✅

## Implementation Strategy
1. **Phase 1**: Complete core engine and publishing pipeline ✅ **85% Complete**
   - Core publishing ✅
   - AI integration ✅
   - Performance optimization ✅
   - Production deployment ✅
2. **Phase 2**: Build multi-input channel system (CLI, Obsidian, Telegram, Email)
3. **Phase 3**: Implement AI Librarian for knowledge discovery (backlinks, mycelium)
4. **Phase 4**: Launch sustainable business model ($4/month tier)
5. **Phase 5**: Scale to universal access platform

## Key Technical Decisions
- **Svelte 5 Runes** - Modern reactive system for components
- **Astro + Cloudflare** - Static generation with edge delivery
- **Cloudflare AI + Vectorize** - Native AI for embeddings (replaced OpenAI)
- **Concept-Driven Documentation** - Essays live in source code
- **Minimal Dependencies** - Zero runtime footprint
- **Lazy Loading** - client:visible for performance optimization
- **Mathematical Precision** - Golden ratio, baseline grid, Swiss typography

## Development Guidelines
- **Classical Design Principles** - Honor 500 years of typography evolution
- **Swiss International Style** - Grid systems, objective clarity, mathematical precision
- **Sustainability First** - Efficient architecture, minimal waste
- **Documentation as Code** - Knowledge embedded in implementation
- **AI as Librarian** - Connect, don't generate human thought

## Common Patterns
- **Registry Pattern** - Dynamic command/view registration system
- **Component Detection** - Explicit types vs auto-detection
- **Store Subscription** - Reactive state management with Svelte 5
- **Build Pipeline** - SCSS → CSS → 11ty → HTML → Cloudflare

## Debugging Information
- **Command Palette Issues** - Fixed Svelte 5 compatibility, ClientRouter conflicts ✅
- **AI Integration** - Migrated from OpenAI to Cloudflare AI, Vectorize index recreated ✅
- **Lazy Loading** - Implemented client:visible for StandardGate/StandardWriter ✅
- **Font Loading** - Fixed variable font filename issues with brackets ✅
- **Typography Engine** - Batch processing, locale-aware rules
- **Documentation Generation** - JSDoc parsing with caching
- **Performance** - MutationObserver debouncing, element caching, lazy loading

## File Structure Key
```
src/
├── components/          # Svelte components (command palette, views)
├── lib/               # Core utilities (registry, helpers)
├── styles/             # CSS framework (12-layer ITCSS)
├── workers/            # Cloudflare functions (API endpoints)
└── layouts/            # Astro templates (base, article)

content/                 # Generated documentation
├── concepts/           # Auto-generated from source docs
└── garden/             # User notes (markdown files)
```

## To know
Dont write custom css be as semantic as possible
Astro static mode with `export const prerender = false` at the top of API route files for server-side execution
API_URL is correct... it is actually made that way and it works so dont modify it.

## Next Steps for AI
1. **Code Cleanup** - Remove unused test pages and backup files
2. **Multi-Input Channels** - Implement CLI tool, Obsidian plugin, Telegram bot
3. **Mycelium System** - Build automatic backlinks and knowledge graph
4. **Performance Monitoring** - Add analytics and error tracking
5. **Business Logic** - Implement subscription tiers and payment processing
6. **Follow Patterns** - Use established conventions (Svelte 5, ITCSS, JSDoc)
7. **Maintain Philosophy** - Preserve classical design principles
8. **Document Decisions** - Explain WHY, not just HOW
9. **Test Thoroughly** - Verify typography, rendering, performance
10. **Think Sustainably** - Consider efficiency and environmental impact

## Code Cleanup Plan (Ready for Execution)
### Files Identified for Removal:
- **Test Pages**: `src/pages/test*.astro`, `src/pages/debug.astro` (6 files)
- **Backup Files**: `src/components/DeconstructEditor.svelte.bak`, `src/styles/_*backup.scss`, `src/styles/_manidesto.backgrop.scss`
- **Unused Components**: `src/components/views/TestView.svelte` (verify usage first)

### Impact: ~15-20KB bundle reduction, cleaner codebase
### Verification: Check command palette for "::test" and "::debug" commands before removal

## Contact Points
- **Project Vision**: Francis Fontaine (creator)
- **Technical Architecture**: See CLAUDE.md for comprehensive details
- **Current Status**: Foundation phase, core systems operational (85% complete)
- **Strategic Questions**: Refer to roadmap phases for prioritization

---

**Last Updated**: December 13, 2025 - Configuration Clarification & Documentation Update
**AI Comprehension**: Corrected architecture documentation - static mode with prerender control for API routes. Ready for Phase 2 development (multi-input channels).
**Purpose**: AI onboarding and knowledge transfer
**Philosophy**: "Build once, document forever, connect infinitely"


# Standard Garden - Agent Guidelines

## Development Commands
- `npm run dev` - Start development server on port 8088
- `npm run build` - Build for production (runs astro build)
- `npm run check` - Build and run standard-check validation
- `npm run test` - Run all Playwright tests
- `npm run test:ui` - Run tests with Playwright UI
- `npm run test:debug` - Debug tests with Playwright
- `npm run test:headed` - Run tests in headed mode
- `npm run test -- --grep "test-name"` - Run single test by name

## Architecture
- **Astro Static (Server mode)**: Static generation with server-side API routes via prerender control
- **Cloudflare Pages**: Main hosting with Pages Functions for SSR/API routes
- **Cloudflare Workers**: External handlers (email, cron, webhooks) - in src/workers/
- **D1 Database**: Two databases - auth and notes metadata (configured in wrangler.toml)
- **R2 Storage**: File uploads and content storage (configured in wrangler.toml)

### Recent Issues (Resolved)
- ✅ **AI Migration**: Migrated from OpenAI to Cloudflare AI for embeddings
  - Solution: Replaced OpenAI API calls with `env.AI.run("@cf/baai/bge-base-en-v1.5")`
  - Recreated Vectorize index with 768 dimensions for Cloudflare's BGE model
- ✅ **Lazy Loading**: Implemented client:visible for StandardGate and StandardWriter
  - Solution: Changed from `client:load` to `client:visible` for better performance
- ✅ **Font Loading**: Fixed Cloudflare adapter build failure with variable font filenames
  - Solution: Renamed font files to remove `[` `]` characters (e.g., `Font[var].woff2` → `Font-var.woff2`)
  - See SOLUTION.md for complete details

## Code Style
- Use TypeScript with strict config (extends astro/tsconfigs/strict)
- Svelte 5 components with runes for state management
- Astro components for page layouts and content rendering
- Import order: 1) Node modules, 2) Astro imports, 3) Local imports
- Use `.astro` for layouts/pages, `.svelte` for interactive components
- Error handling: Try-catch with user-friendly toast notifications
- Naming: PascalCase for components, camelCase for functions/variables

## Key Files
- `astro.config.mjs` - Static mode configuration with prerender control (output: "static")
- `wrangler.toml` - Cloudflare Workers and D1 database bindings
- `src/workers/` - Standalone Worker scripts for external events
- `src/pages/api/` - Pages Functions for API routes (with export const prerender = false)
- `src/lib/` - Shared utilities and helpers

## Testing
- Playwright for E2E tests
- Use `--grep` to run specific tests: `npm run test -- --grep "login"`
- Tests in headed mode for debugging: `npm run test:headed`
