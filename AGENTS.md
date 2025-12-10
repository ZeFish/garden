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
- **Phase**: Foundation development (core engine + basic publishing)
- **Typography Engine**: Standard.js v2.2.0 with Svelte 5 runes
- **CSS Framework**: 12-layer ITCSS system with golden ratio
- **11ty Plugin**: Auto-documenting system with concept-driven docs
- **Command Palette**: Working with dynamic component rendering
- **Documentation**: Concept-driven essays embedded in source code

## Implementation Strategy
1. **Phase 1**: Complete core engine and publishing pipeline
2. **Phase 2**: Build multi-input channel system
3. **Phase 3**: Implement AI Librarian for knowledge discovery
4. **Phase 4**: Launch sustainable business model
5. **Phase 5**: Scale to universal access platform

## Key Technical Decisions
- **Svelte 5 Runes** - Modern reactive system for components
- **Astro + Cloudflare** - Static generation with edge delivery
- **Concept-Driven Documentation** - Essays live in source code
- **Minimal Dependencies** - Zero runtime footprint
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
- **Command Palette Issues** - Fixed Svelte 5 compatibility, ClientRouter conflicts
- **Typography Engine** - Batch processing, locale-aware rules
- **Documentation Generation** - JSDoc parsing with caching
- **Performance** - MutationObserver debouncing, element caching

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

## Next Steps for AI
1. **Understand Context** - Review existing codebase and documentation
2. **Follow Patterns** - Use established conventions (Svelte 5, ITCSS, JSDoc)
3. **Maintain Philosophy** - Preserve classical design principles
4. **Document Decisions** - Explain WHY, not just HOW
5. **Test Thoroughly** - Verify typography, rendering, performance
6. **Think Sustainably** - Consider efficiency and environmental impact

## Contact Points
- **Project Vision**: Francis Fontaine (creator)
- **Technical Architecture**: See CLAUDE.md for comprehensive details
- **Current Status**: Foundation phase, core systems operational
- **Strategic Questions**: Refer to roadmap phases for prioritization

---

**Last Updated**: Current build cycle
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
- **Astro Hybrid (Server mode)**: SSR for dynamic content, static prerendering for pages
- **Cloudflare Pages**: Main hosting with Pages Functions for SSR/API routes
- **Cloudflare Workers**: External handlers (email, cron, webhooks) - in src/workers/
- **D1 Database**: Two databases - auth and notes metadata (configured in wrangler.toml)
- **R2 Storage**: File uploads and content storage (configured in wrangler.toml)

### Recent Issues (Resolved)
- ✅ Fixed Cloudflare adapter build failure caused by variable font filenames with brackets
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
- `astro.config.mjs` - Hybrid mode configuration (output: "hybrid")
- `wrangler.toml` - Cloudflare Workers and D1 database bindings
- `src/workers/` - Standalone Worker scripts for external events
- `src/pages/api/` - Pages Functions for API routes
- `src/lib/` - Shared utilities and helpers

## Testing
- Playwright for E2E tests
- Use `--grep` to run specific tests: `npm run test -- --grep "login"`
- Tests in headed mode for debugging: `npm run test:headed`
