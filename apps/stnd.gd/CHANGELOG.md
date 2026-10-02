# Changelog

All notable changes to the Garden site (standard.garden).
The site deploys on every push, so versions here are monthly milestones, backfilled from git history. New entries are written by `scripts/release-app.mjs`.

## 0.9.0 — 2026-10-01

### Added

- Restructure the guide into six chapters, vanilla layout, no legacy slugs
- Field Guide becomes a map; welcome screen follows the owner
- Every site names its neighbours — one shared list, a signature component, Reveal's sidebar

### Changed

- Remove the unused JWT/session API, drop std_session fallback
- Remove h4 title

### Fixed

- Disable the workerd inspector in CI builds to stop the 9229 race
- Repair Hyphe ask and site search (invalid SQL columns)

## 0.8.0 — 2026-09-30

### Added

- Add vault-articles RSS feed, centralize publish-date liveness
- Add Apple Photos source and shared UI shells
- Modernize standard.garden/guide and fix broken links
- V1 launch readiness with homepage, quotas, moderation, and legal pages
- Guide overhaul, Pro page, Hyphe standardization, and PDF ingest fix
- Migrate /pricing to /pro completely
- Update Standard Pro pricing to /year
- Unifier le rendu des cartes de notes, corriger T49/T50 et épurer les liaisons mycéliennes
- Clore T52 (désactiver zoom mobile) et T46 (frontmatter garden-launcher: false)
- Bulk publish résilient — cache, throttle adaptatif, réconciliation exacte
- Jauge des quotas de stockage et nombre de notes dans le menu avatar
- Syntaxe power-user screen-break et navigation clavier espace vers prochains medias
- Audit architectural des 24 modules, standardisation des manifestes et documentation
- Refonte des parametres en style Apple System Settings avec commandes :: et tuile utilisateur en bas a gauche
- Deplacer l'avatar utilisateur et le bouton reglages en bas a gauche de l'ecran
- Add procedural avatar engine
- Harmonisation globale des paddings des vues, affinement du footer et masquage en mode vue
- Enhance Pro subscription tab with conditional subscribe pitch and locked settings preview
- Improve search relevance, enhance Hyphe skills & standardize buttons
- Support Mycelium intent detection and proactive suggestions in Hyphe
- Implement Resonances with Hyphe inquiries, citations, and related notes
- Highlight official Obsidian plugin, refine homepage features, add contact email
- Add 6 classical temperaments and visual essays sections to homepage
- Support photo folder drop, curate 6 classical themes in web editor, document live Obsidian display mirror
- Add welcome conversion banner for anonymous notes and support claim flow
- Introduce progressive growth path (sprout, root, atelier, sanctuary)
- Announce Reveal photo editor on stnd.build and standard.garden
- Display authentic styles and typography for classical temperaments cards
- Add official Obsidian SVG logo and integrate in standard.garden
- Notify user with toast when custom domain is pending DNS verification
- Skip unchanged notes on sync, surface notes to download

### Changed

- Restructure plugins and status publish flow
- Extract mycelium and pro pages out of core (T40)
- Use framework token var(--space) for launcher-pad and view spacing
- Use ph icons and enforce foreground color throughout settings view
- Sync profile defaults and refresh shadows
- Refine launcher UI and garden metadata
- Render markdown in launcher titles and activity
- Streamline web writer theme select to classical and companion themes
- Refresh surface styling across stnd.gd
- Refine Garden UI and embed Obsidian icons
- Adjust page containment and combobox styles
- Index page done
- Prose added in the user page
- Frank theme link

### Fixed

- Make "ask AI" and "Login" opt-in instead of hardcoded
- Fix stnd.gd CI-safe check command
- Fix feed query and manual theme styling
- Guard locals.runtime access against Astro v6 throwing getter
- Guard the actual throwing getters (.env/.ctx), not locals.runtime
- Resolve AI theme endpoint's api key through the shared helper
- Restrict note-dependent commands (export, raw, cite, share) to note context
- Tone down horizon grass height and opacity
- Allow anonymous/published notes in public feed and audit sort modes
- Support per-app api_keys in /api/ai/ask for Obsidian Hyphe
- Make theme token JSON parsing resilient and rename button to Let's Hyphe design this
- Register /api/ai/inquire route and sanitize HTML errors
- Refine first-time visitor experience across home, profile, mycelium and footer
- Add pagination, on-page TOC, real-time search filter and clean titles
- Correct D1 schema column names in deleteAccount cascade
- Block internal system backups in CDN, complete cascading cleanup in Note destroy/compost, and add claimNote action
- Support index in isRootNote and auto-verify admin custom domain

## 0.7.0 — 2026-08-23

### Added

- Let the root note title name the site
- Cache une note à publish: futur des listings publics
- Let a gardener wear their own brand and favicon
- Scope app chrome to standard.garden, keep publications clean

### Changed

- Remove feed title and excerpt styles
- Use H2 for feed titles and handle future dates
- Adjust feed item vertical spacing classes
- Declare imageService passthrough instead of compile
- Derive structural profile keys from one list, drop dead Press shims

### Fixed

- Declare jszip so the production build resolves it
- Repair image rendering end to end
- Right-size srcset and clean up short links
- Déclare @stnd/account comme dépendance directe
- Strip the content-image treatment from a custom brand mark
- Paint the brand mark in the theme foreground, drop the image plate
- Stop treating the shell as prose, name the padding contract
- Unlisted notes no longer collapse to the private badge
- Refine personal-domain chrome scoping
- Use gap-half spacing on note visibility badge

## 0.6.0 — 2026-07-28

### Added

- Intégration de Hyphe (RAG) dans le Launcher et sécurisation sémantique
- Integration de la recherche publique avec Hyphe sur la page mycelium
- Add per-app API keys and improve vault cleanup
- Add docs, Obsidian atelier, connect flow, API keys
- Launcher views, mycelium updates, build config
- Migrate obsidian-standard-garden to monorepo and add sync workflow
- Update reveal UI components, story composer, rapid engine, and stnd.gd gallery module
- Add theme generator and expand Reveal controls

### Changed

- Consolidate docs and standardize stnd.build
- Removed hard line break

### Fixed

- Restoration des accesseurs Node.prototype pour corriger les plantages d'hydratation de Svelte 5 dans Obsidian
- Fix stnd.gd build issues and guide routing

## 0.5.0 — 2026-06-29

### Added

- Add billing, compost worker and rate limiting
- Support root-note slugs and profile cache
- Add graft-cite action and consolidated seed data
- Add Prism, dynamic feeds, style & script tweaks
- Add Obsidian config, tasks plugin, and docs
- Ajout de la vue des paramètres de compte (AccountSettingsView) avec support domaine personnalisé et facturation
- Add Garden publish to Reveal; bump deps
- Add DailyNav; overhaul theme tokens & sync tools

### Changed

- Sync vault content and add Base64 fold feature
- Centralize AI docs; update Raycast & add skills
- Consolidate image pipeline; one vault owner; unify wikilink parsing
- Adopt @stnd/server/cors as the single CORS owner
- Purge rotated secrets from tracked configs; gitignore .dev.vars
- Profile note: cascade + @user renders the root note
- Profile note: writer honors frontmatter permalink + visibility; home margin
- Renamed Inter Variable -> Inter
- Inject per-user CSS and set canonical URLs
- Migrate launcher commands to hooks
- Refactor Garden URLs, permissions and UI
- Default note visibility to private + UX/styles fixes
- Replace div with Fragment for set:html
- Garden: bulk sync, UI groups, API endpoints
- Ops: mise à jour de la configuration de production standard.garden et stripe
- Garden: add auto-sync, 1/2-way sync & status checks

### Fixed

- Fix a big one, very happy

## 0.4.0 — 2026-05-23

### Added

- Add strip-attachment-paths command

## 0.3.0 — 2026-03-25

### Added

- Add Tauri deep-link Google OAuth and backend
- Add CF image utilities and CfImage component
- Add design-labs app and bump Astro deps
- Add art/theme playgrounds, manual move & UI tweaks
- Add My Space & account settings; Obsidian plugin
- Add portfolio app and assets; update ade modules
- Add portfolio layouts, note model & utilities
- Add Cloudflare adapter and theme support
- Add token support, panel and settings refactor
- Add Obsidian Notion Sync plugin

### Changed

- Hash API keys and add attachment publishing
- Integrate generative art and polish UI
- Format and polish codebase, update i18n and analytics
- Use pnpm for depcruise and deploy scripts
- Launcher content hook, auth filters, UI tweaks
- Debug: add detailed logging to image upload for troubleshooting
- ``` Refactor core modules and add theme utilities
- Update CORS headers and fix minor layout issues
- Rename --font-weight-header to --font-header-weight
- Record attachments on upload and cleanup R2 on delete
- Rename header font token and update token pipeline
- Enable observability and refresh Obsidian panel
- Refine launcher actions and reset logic
- Refactor portfolio vault routing and page layouts

### Fixed

- Resolve merge conflicts: standardize on `variant` prop
- Update image upload to use Astro actions properly
- Import astro:actions at module level for client-side access
- Remove duplicate uploadImage action from editor module
- Pass FormData directly to Astro action for proper form handling
- Use arrayBuffer instead of stream for Cloudflare Workers compatibility
- Use FormData in GlobalDropZone image uploads for cross-page consistency

## 0.2.0 — 2026-02-28

### Added

- Add unified hooks, loader fixes, and exports
- Introduce folio variants and restructure plugins
- Add Svelte-based Standard Lab and integrate
- Add EasingLab, example & confetti; update styles
- Add Manual layout, heading anchors, and config merge
- Add Press features, HEIC conversion, UI tweaks
- Add page context propagation to launcher
- Add Chisel Obsidian plugin and note APIs
- Add Obsidian adapter, UI primitives & docs
- Add conte module, pagination, workflows
- Add Maurice story; fix canvas & writer sync
- Add boutique module and core auth/user integration
- Add mono theme and tweak UI spacing/styles
- Introduce activity-lab theme & prefs persistence
- Add ade-app initial import
- Add design system Playground, examples and 404
- File-based SVG system for Cloudflare bundle optimization

### Changed

- Rename Compass to Launcher and reorganize plugins
- Refactor imports, aliases, and plugin exports
- Normalize imports: drop file extensions
- Replace @stnd/md with @stnd/press and refactor UI
- Migrate ADE core: layout, auth, and launcher
- Address code review comments for ThemeResolver LRU implementation
- Remove portfolio & stnd.build; reorganize plugins
- Adjust header safe-area, theme metas, and styles
- Replace permalink with slug across site
- Rename spine to base and design/compo to styles/ui
- Rename plugin system to folio system
- Clean up Meta.astro: self-contained, zero-config head component
- Rename 'folio' to 'module' across repo
- Bump deps, add Svelte, improve types, clean tests
- Enhance dev toolbar, themes, and layout components
- Enable vite, update wrangler flags, add noExternal
- Move components to ui/ and update imports
- Rename foundation module 'root' to 'core'
- Cloudflare dev: prebundle SSR deps & env fixes
- Replace center with text-center and update spacing
- Migrate CSS tokens to --space & --font-weight-header
- Update fonts, layout tweaks, and build config
- Rename launcher to @stnd/ui/launcher and update imports
- Use Astro Icon/Scroller, standardize classes & styles
- Restructure core module, routes, and UI files
- Refactor launcher, header, styles and lab UI
- Rename launcher package to @stnd/launcher
- Writer: add theme selector and style refinements
- Remove ADE content, update modules and deps
- Refactor press features, notion loader, and styles
- Reorganize UI examples, update apps and clean archives
- Normalize em → rem and tidy CSS/SCSS formatting
- Map webhook paths to workflows
- Rename 'folio' to 'module' and update core refs
- Refactor core/user, add original theme & prefs
- Rename visitor → user; update icon & p5 usage
- Switch to isAuthenticated and update icons
- Remove global CodeMirror CSS from Writer.astro
- Refactor writer UI sync, dynamic icon loading
- Explicit Iconify imports and small UI/style fixes
- Rename surface CSS vars and format code

### Fixed

- Fix ESM imports and package exports
- Fix short domain and tidy URL helpers

### Performance

- Optimize Note.calculateContentScore by extracting regex constants
- Optimize regex compilation in link extraction
- Implement LRU cache in ThemeResolver

## 0.1.0 — 2026-01-28

### Added

- Add simple journal CLI to append/view/edit daily logs
- Add journal usage note
- Add logs folder placeholder (.gitkeep)
- Add journal CLI (retry)
- Add (or update) journal usage note and mention repo-root logs path

### Changed

- Rename artenseigner to apps/ade and drop api
- Use index.plugin.js as plugin entry
- Rename virtual UI to components and tidy plugins
- Rename Compass to Launcher and migrate imports
- Move client URL helpers to src/client and update imports
